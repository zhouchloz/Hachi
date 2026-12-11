/**
 * Hachi API. One framework-free handler used by the Vercel function (api/index.ts) and by the
 * local Vite middleware (server/vite-plugin.ts).
 *
 * The whole reading is free: there are no payments, locks or recovery codes. The interpretation libraries still live on
 * the server and are sent one entry at a time, so they are not shipped in the public JavaScript bundle.
 * The server receives calculated pillars and display names. It never receives birth dates, times or places.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { analyze, type ChartPillars } from '../../src/compatibility/analysis';
import { selectArchetype, SELECTION_VERSION as METHOD_VERSION } from '../../src/compatibility/archetypes';
import { portraitFor } from '../../src/breeds/manifest';
import yearLib from '../content/libraries/year.json';
import monthLib from '../content/libraries/month.json';
import dayLib from '../content/libraries/day.json';
import hourLib from '../content/libraries/hour.json';
import compatLib from '../content/compatibility.json';
import dayTitles from '../content/day-titles.json';
import type { ChartIn, PillarIn, ReadingRow, Store } from './store';

export interface ApiRequest { method: string; path: string; query: Record<string, string>; headers: Record<string, string | undefined>; rawBody: string; ip?: string; origin: string }
export interface ApiResponse { status: number; headers?: Record<string, string>; body?: unknown; html?: string }
export interface Env { store: Store; now?: () => Date }

export const LIBRARY_VERSION = `pillars-1.0.0+compat-${compatLib.version}+titles-${dayTitles.version}`;
const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
const SIXTY = new Set(Array.from({ length: 60 }, (_, i) => GAN[i % 10] + ZHI[i % 12]));
const KEYS = ['year', 'month', 'day', 'hour'] as const;
type Key = (typeof KEYS)[number];
const LIBS: Record<Key, { entries: Record<string, any>; documentTitle: string }> = { year: yearLib as any, month: monthLib as any, day: dayLib as any, hour: hourLib as any };
/** Shown for every pillar, locked or not. Written for the interface; not library text. */
const PILLAR_INFO: Record<Key, { title: string; reveals: string }> = {
  year: { title: 'Childhood and family roots', reveals: 'Early temperament, first attachments and what made your pet feel secure as a baby.' },
  month: { title: 'Talents & Social Role', reveals: 'The role your pet takes on at home, what it is naturally good at and how it learns.' },
  day: { title: 'Core self and close relationships', reveals: 'Core personality and how your pet bonds with the people closest to it.' },
  hour: { title: 'Later life and inner self', reveals: 'Private wishes, hidden strengths and what matters more with age.' },
};

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const json = (status: number, body: unknown): ApiResponse => ({ status, body });
const err = (status: number, code: string, message: string) => json(status, { error: { code, message } });
const cleanName = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>{}]/g, '').trim().slice(0, 40) : '');

function validChart(c: any, requireDay = true): c is ChartIn {
  if (!c || typeof c !== 'object') return false;
  for (const k of KEYS) {
    const p: PillarIn = c[k];
    if (!p || typeof p !== 'object') return false;
    if (p.status === 'ok') { if (!SIXTY.has(p.ganzhi ?? '')) return false; }
    else if (p.status === 'uncertain') { if (k === 'day' || !Array.isArray(p.candidates) || p.candidates.length !== 2 || !p.candidates.every((g) => SIXTY.has(g))) return false; }
    else if (p.status === 'unavailable') { if (k !== 'hour') return false; }
    else return false;
  }
  return !requireDay || c.day.status === 'ok';
}
const slim = (c: ChartIn): ChartIn => Object.fromEntries(KEYS.map((k) => [k, c[k].status === 'ok' ? { status: 'ok', ganzhi: c[k].ganzhi } : c[k].status === 'uncertain' ? { status: 'uncertain', candidates: c[k].candidates } : { status: 'unavailable' }])) as ChartIn;
const sameChart = (a: ChartIn | null, b: ChartIn) => !!a && JSON.stringify(slim(a)) === JSON.stringify(slim(b));
/** Only settled pillars take part in the compatibility analysis. */
const pillarsOf = (c: ChartIn): ChartPillars => ({ year: c.year.status === 'ok' ? c.year.ganzhi : null, month: c.month.status === 'ok' ? c.month.ganzhi : null, day: c.day.ganzhi!, hour: c.hour.status === 'ok' ? c.hour.ganzhi : null });

function entryView(key: Key, ganzhi: string) {
  const e = LIBS[key].entries[ganzhi];
  if (key === 'day') return { ganzhi, summary: e.summary, interpretation: e.interpretation, catMatch: e.catMatch, dogMatch: e.dogMatch, mischief: e.mischief, attachment: e.attachment };
  if (key === 'month') return { ganzhi, archetypeTitle: e.archetypeTitle, text: e.text };
  return { ganzhi, text: e.text };
}

/** Builds what the client sees: every pillar and, once the owner's chart is in, the whole compatibility reading. */
function readingView(r: ReadingRow) {
  const chart = r.pet_chart;
  const view: any = { species: r.species, petName: r.pet_name, ownerName: r.owner_name, libraryVersion: LIBRARY_VERSION, chart, pillars: null, summary: null, compatibility: null };
  if (!chart) return view;
  const dayGz = chart.day.ganzhi!;
  const day = LIBS.day.entries[dayGz];
  const match = r.species === 'dog' ? day.dogMatch : r.species === 'cat' ? day.catMatch : null;
  view.summary = { ganzhi: dayGz, archetypeTitle: (dayTitles.titles as Record<string, string>)[dayGz], summary: day.summary, personalityMatch: match, portrait: match ? portraitFor(r.species as 'dog' | 'cat', match) : null };
  view.pillars = {};
  for (const k of KEYS) {
    const p = chart[k];
    const base: any = { ...PILLAR_INFO[k], status: p.status };
    if (p.status === 'ok') base.entry = entryView(k, p.ganzhi!);
    if (p.status === 'uncertain') base.candidates = p.candidates!.map((g) => entryView(k, g));
    view.pillars[k] = base;
  }
  const e = r.owner_chart && r.compat_archetype ? compatLib.archetypes.find((x) => x.id === r.compat_archetype) : null;
  if (e) {
    // the percentage is Hachi's symbolic index (analysis.ts); selection_guidance and the archetype points never leave the server
    view.compatibility = { percent: r.compat_score, archetypeTitle: e.title, tagline: e.tagline, placeholderToken: compatLib.placeholderToken,
      sections: { howPetSeesYou: e.how_pet_sees_you, whereYouMayClash: e.where_you_may_clash, relationshipAdvice: e.relationship_advice } };
  }
  return view;
}

async function auth(req: ApiRequest, env: Env) {
  const m = /^Bearer ([A-Za-z0-9_-]{20,})$/.exec(req.headers.authorization ?? '');
  if (!m) return null;
  const session = await env.store.getSession(sha(m[1]));
  if (!session) return null;
  const reading = await env.store.getReading(session.reading_id);
  if (!reading) return null;
  return { reading };
}
async function newSession(env: Env, readingId: string, now: string) {
  const token = randomBytes(32).toString('base64url');
  await env.store.putSession({ token_hash: sha(token), reading_id: readingId, created_at: now });
  return token;
}

export async function handleApi(req: ApiRequest, env: Env): Promise<ApiResponse> {
  const now = env.now?.() ?? new Date();
  const iso = now.toISOString();
  const body = () => { try { return req.rawBody ? JSON.parse(req.rawBody) : {}; } catch { return null; } };
  const route = `${req.method} ${req.path}`;

  if (route === 'GET /api/health') {
    // A real round trip to the database, so a wrong address or key shows up here and not only when someone asks for a reading.
    let database = true;
    try { await env.store.getSession('health-check'); } catch { database = false; }
    return json(database ? 200 : 503, { ok: database, store: env.store.kind, database, libraryVersion: LIBRARY_VERSION, methodVersion: METHOD_VERSION });
  }

  if (route === 'POST /api/session') {
    const reading: ReadingRow = { id: randomUUID(), species: 'dog', pet_name: '', owner_name: '', pet_chart: null, owner_chart: null, compat_archetype: null, compat_score: null, method_version: null, library_version: null, pet_corrections: 0, owner_corrections: 0, created_at: iso, updated_at: iso };
    await env.store.putReading(reading);
    return json(201, { token: await newSession(env, reading.id, iso) });
  }

  // ---- everything below needs an anonymous session
  const s = await auth(req, env);
  if (!s) return err(401, 'no_session', 'Start a reading first.');
  const { reading } = s;

  if (route === 'GET /api/reading') return json(200, readingView(reading));

  if (route === 'PUT /api/reading') {
    const b = body();
    if (!b || !validChart(b.chart) || !['dog', 'cat', 'other'].includes(b.species)) return err(400, 'bad_request', 'That chart could not be read.');
    const chart = slim(b.chart);
    const changed = !sameChart(reading.pet_chart, chart);
    reading.species = b.species; reading.pet_name = cleanName(b.petName); reading.pet_chart = chart; reading.updated_at = iso; reading.library_version = LIBRARY_VERSION;
    if (changed && reading.owner_chart) { const a = analyze(pillarsOf(reading.owner_chart), pillarsOf(chart)); reading.compat_archetype = selectArchetype(a).id; reading.compat_score = a.score; reading.method_version = METHOD_VERSION; }
    await env.store.putReading(reading);
    return json(200, readingView(reading));
  }

  if (route === 'PUT /api/compatibility') {
    const b = body();
    if (!reading.pet_chart) return err(409, 'no_reading', 'Create the pet reading first.');
    if (!b || !validChart(b.ownerChart)) return err(400, 'bad_request', 'That chart could not be read.');
    const chart = slim(b.ownerChart);
    const a = analyze(pillarsOf(chart), pillarsOf(reading.pet_chart));
    Object.assign(reading, { owner_chart: chart, owner_name: cleanName(b.ownerName), compat_archetype: selectArchetype(a).id, compat_score: a.score, method_version: METHOD_VERSION, library_version: LIBRARY_VERSION, updated_at: iso });
    await env.store.putReading(reading);
    return json(200, readingView(reading));
  }


  return err(404, 'not_found', 'Not found.');
}
