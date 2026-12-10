/**
 * Birthplace lookup. The dataset (about 7,000 cities, each with its IANA time zone) ships with the app
 * and loads on demand, so no place name is ever sent to a geocoding service.
 * Rows are ordered by population, so the larger city wins when names collide.
 */
export interface Place { label: string; city: string; region: string; country: string; timeZone: string }
type Row = [string, string, string, string];
let cache: Promise<Row[]> | null = null;
const load = () => (cache ??= import('./places.json').then((m) => m.default as unknown as Row[]));
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const toPlace = ([city, region, country, timeZone]: Row): Place => ({ city, region, country, timeZone, label: [city, region, country].filter(Boolean).join(', ') });
const ALIASES: Record<string, string> = { usa: 'united states of america', us: 'united states of america', 'united states': 'united states of america', uk: 'united kingdom', prc: 'china', uae: 'united arab emirates' };

/** Up to `limit` suggestions for what the user has typed so far. */
export async function searchPlaces(query: string, limit = 6): Promise<Place[]> {
  const parts = query.split(',').map(norm).filter(Boolean);
  if (!parts.length || parts[0].length < 2) return [];
  const rows = await load();
  const [city, ...rest] = parts;
  const tail = rest.map((r) => ALIASES[r] ?? r);
  const out: Place[] = [];
  for (const pass of [0, 1]) {
    for (const r of rows) {
      const c = norm(r[0]);
      if (pass === 0 ? !c.startsWith(city) : c.startsWith(city) || !c.includes(city)) continue;
      const hay = norm(r[1]) + ' | ' + norm(r[2]);
      if (!tail.every((t) => hay.includes(t))) continue;
      out.push(toPlace(r));
      if (out.length >= limit) return out;
    }
  }
  return out;
}
/** Resolves typed text only when it names exactly one sensible place: "Chengdu", "Chengdu, China", "Paris, France". */
export async function resolvePlace(text: string): Promise<Place | null> {
  const parts = text.split(',').map(norm).filter(Boolean);
  if (!parts.length) return null;
  const rows = await load();
  const tail = parts.slice(1).map((r) => ALIASES[r] ?? r);
  const hits = rows.filter((r) => norm(r[0]) === parts[0] && tail.every((t) => (norm(r[1]) + ' | ' + norm(r[2])).includes(t)));
  if (!hits.length) return null;
  // several cities share the name and nothing narrows it: accept only if one is at least ten times... we cannot know; ask the user to pick
  if (hits.length > 1 && !tail.length) { const zones = new Set(hits.map((h) => h[3])); if (zones.size > 1) return null; }
  return toPlace(hits[0]);
}
