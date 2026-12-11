// Builds src/places/places.json from the city-timezones dataset (MIT): one row per city,
// [city, region, country, IANA zone], with zones validated against this runtime's tz database.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { cityMapping } = require('city-timezones');
const ok = new Map();
const valid = (tz) => { if (!ok.has(tz)) { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); ok.set(tz, true); } catch { ok.set(tz, false); } } return ok.get(tz); };
const seen = new Set();
const rows = [];
for (const c of [...cityMapping].sort((a, b) => (b.pop || 0) - (a.pop || 0))) {
  if (!c.timezone || !valid(c.timezone) || !c.city_ascii) continue;
  const region = c.province && c.province !== c.city_ascii ? c.province : '';
  const key = [c.city_ascii, region, c.country].join('|').toLowerCase();
  if (seen.has(key)) continue;
  seen.add(key);
  rows.push([c.city_ascii, region, c.country, c.timezone]);
}
writeFileSync(new URL('../src/places/places.json', import.meta.url), JSON.stringify(rows));
console.log(`places: ${rows.length} cities, ${new Set(rows.map((r) => r[3])).size} zones`);
