import { test, expect } from 'vitest';
import { parseBirthTime, validateBirthDate } from '../../src/lib/time';
import { chartFor, toChartIn } from '../../src/state/session';
import { resolvePlace, searchPlaces } from '../../src/places/places';
import { fillName } from '../../src/share/text';
import { solarTermUtcMs } from '../../src/engine/bazi';

test('blank time is unknown, never a default', () => { for (const s of ['', '   ']) expect(parseBirthTime(s)).toEqual({ ok: true, value: null }); });
test('accepted time formats', () => {
  const ok = (s: string) => { const r = parseBirthTime(s); return r.ok ? r.value : 'ERR'; };
  expect([ok('14'), ok('2:00 PM'), ok('2pm'), ok('02:05'), ok('12am'), ok('12:30 pm'), ok('0:15'), ok('23:59'), ok('9 a.m.')]).toEqual(['14:00', '14:00', '14:00', '02:05', '00:00', '12:30', '00:15', '23:59', '09:00']);
});
test('rejected time formats', () => { for (const s of ['25', '13pm', '0am', '12:60', 'noon', '2:3', 'abc']) expect(parseBirthTime(s).ok, s).toBe(false); });
test('date validation', () => {
  expect(validateBirthDate('')).toMatch(/Add a birth date/); expect(validateBirthDate('2999-01-01')).toMatch(/future/);
  expect(validateBirthDate('1850-01-01')).toMatch(/1900/); expect(validateBirthDate('2022-03-15')).toBeNull();
});

test('birthplace lookup: China, United States and elsewhere resolve to IANA zones', async () => {
  const z = async (t: string) => (await resolvePlace(t))?.timeZone;
  expect(await z('Chengdu, China')).toBe('Asia/Chongqing');
  expect(await z('Beijing')).toBe('Asia/Shanghai');
  expect(await z('San Francisco, USA')).toBe('America/Los_Angeles');
  expect(await z('New York, United States')).toBe('America/New_York');
  expect(await z('Chicago')).toBe('America/Chicago');
  expect(await z('London, UK')).toBe('Europe/London');
  expect(await z('Sydney, Australia')).toBe('Australia/Sydney');
  expect(await z('São Paulo')).toBe('America/Sao_Paulo');
  expect(await z('Atlantis')).toBeUndefined();
});
test('an ambiguous city name is not guessed', async () => {
  expect(await resolvePlace('Springfield')).toBeNull(); // several, in different zones
  expect((await resolvePlace('Springfield, Illinois'))?.timeZone).toBe('America/Chicago');
});
test('suggestions: prefix first, narrowed by country', async () => {
  const s = await searchPlaces('cheng');
  expect(s.length).toBeGreaterThan(0); expect(s.every((p) => p.city.toLowerCase().includes('cheng'))).toBe(true);
  expect((await searchPlaces('paris, france'))[0].timeZone).toBe('Europe/Paris');
  expect(await searchPlaces('x')).toEqual([]);
});
test('every bundled zone is usable by the engine', async () => {
  const rows = (await import('../../src/places/places.json')).default as unknown as string[][];
  expect(rows.length).toBeGreaterThan(7000);
  for (const tz of new Set(rows.map((r) => r[3]))) expect(() => new Intl.DateTimeFormat('en-US', { timeZone: tz })).not.toThrow();
});

const place = (timeZone: string) => ({ label: 'x', city: 'x', region: '', country: '', timeZone });
test('the same clock time in different cities can give different charts', () => {
  // 立春 2024 is 08:27 UTC on Feb 4. 12:00 that day is before it in Los Angeles? No: 12:00 PST is 20:00 UTC, after. 12:00 in Auckland is Feb 3 23:00 UTC, before.
  const g = (tz: string) => toChartIn(chartFor({ date: '2024-02-04', time: '12:00', place: place(tz) })).year.ganzhi;
  expect(g('Pacific/Auckland')).toBe('癸卯');
  expect(g('Asia/Shanghai')).toBe('癸卯');   // 04:00 UTC, before
  expect(g('Europe/London')).toBe('甲辰');   // 12:00 UTC, after
  expect(g('America/Los_Angeles')).toBe('甲辰');
});
test('United States daylight saving time shifts the instant by an hour', () => {
  // 立秋 2023, taken from the engine. Chicago was on daylight time (UTC-5), not standard time (UTC-6).
  const term = solarTermUtcMs(2023, 135);
  const wall = (offsetMin: number, deltaMin: number) => { const d = new Date(term + (offsetMin + deltaMin) * 60000); return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) }; };
  const branch = (w: { date: string; time: string }) => toChartIn(chartFor({ ...w, place: place('America/Chicago') })).month.ganzhi![1];
  expect(branch(wall(-300, -25))).toBe('未'); expect(branch(wall(-300, 25))).toBe('申');
  // the clock reading that would be 25 minutes before the term on standard time is 35 minutes after it on daylight time
  expect(branch(wall(-360, -25))).toBe('未'); expect(branch(wall(-360, 85))).toBe('申'); expect(branch(wall(-360, 35))).toBe('未');
});
test('China 1988 daylight saving time is applied for Chinese birthplaces', () => {
  const c = chartFor({ date: '1988-07-15', time: '12:00', place: place('Asia/Shanghai') });
  expect(c.conventions.utcOffsetMinutes).toBe(540); expect(c.conventions.timeBasis).toBe('birthplace-zone');
});
test('no birthplace: no zone is assumed, and the chart says so', () => {
  const c = chartFor({ date: '2022-03-15', time: '2:00 PM', place: null });
  expect(c.conventions.timeBasis).toBe('unknown-zone');
  expect(toChartIn(c)).toEqual({ year: { status: 'ok', ganzhi: '壬寅' }, month: { status: 'ok', ganzhi: '癸卯' }, day: { status: 'ok', ganzhi: '丁卯' }, hour: { status: 'ok', ganzhi: '丁未' } });
  const u = toChartIn(chartFor({ date: '2024-02-04', time: '12:00', place: null }));
  expect(u.year).toEqual({ status: 'uncertain', candidates: ['癸卯', '甲辰'] });
});
test('no time: 12:00 noon is used, so a blank time and an explicit 12:00 give the same chart', () => {
  expect(toChartIn(chartFor({ date: '2022-03-15', time: '', place: null })).hour).toEqual({ status: 'ok', ganzhi: '丙午' });
  expect(toChartIn(chartFor({ date: '2022-03-15', time: '  ', place: null }))).toEqual(toChartIn(chartFor({ date: '2022-03-15', time: '12:00', place: null })));
  expect(() => chartFor({ date: '2022-03-15', time: 'teatime', place: null })).toThrow();
  expect(() => chartFor({ date: '1700-01-01', time: '', place: null })).toThrow();
});

test('name substitution is literal and safe', () => {
  expect(fillName('How {pet} Sees You', 'Luna')).toBe('How Luna Sees You');
  expect(fillName('{pet} and {pet}', 'Mr. Whiskers III')).toBe('Mr. Whiskers III and Mr. Whiskers III');
  expect(fillName('Hi {pet}', '<img src=x onerror=1>')).toBe('Hi img src=x onerror=1');
  expect(fillName('Hi {pet}', '{pet}{pet}')).toBe('Hi petpet');
  expect(fillName('Hi {pet}', '   ')).toBe('Hi your pet');
  expect(fillName('Hi {pet}', '小白 🐾')).toBe('Hi 小白 🐾');
  expect(fillName('Hi {pet}', 'x'.repeat(200)).length).toBe(43);
});
