// @ts-nocheck -- ported from the validated node:test suite; assertions are the contract here
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { computeChart, solarTermUtcMs, dayIndex, pillarFromIndex, hourBranchIndex, zoneOffsetForWallTime, JIE, ZHI } from '../../src/engine/bazi';
const require = createRequire(import.meta.url);
const { Solar } = require('lunar-javascript');
const here = new URL('../', import.meta.url);
const bj = (i: any) => computeChart({ utcOffsetMinutes: 480, ...i });
const gz = (c: any) => ['year', 'month', 'day', 'hour'].map((k) => c.pillars[k].pillar ? c.pillars[k].pillar.ganzhi : null);
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

// ---- the original repository's pillar regression tests (test_pai_pan.py), ported
test('original: 1990-05-15 午时 = 庚午 辛巳 庚辰 壬午', () => assert.deepEqual(gz(bj({ date: '1990-05-15', time: '12:00' })), ['庚午', '辛巳', '庚辰', '壬午']));
test('original: 1990-02-03 10:00 is before 立春, year 己巳', () => assert.equal(gz(bj({ date: '1990-02-03', time: '10:00' }))[0], '己巳'));
test('original: 23:30 late Zi uses the next day pillar 辛巳, hour branch 子', () => { const c = bj({ date: '1990-05-15', time: '23:30' }); assert.equal(c.pillars.day.pillar.ganzhi, '辛巳'); assert.equal(c.pillars.hour.pillar.branch, '子'); });
test('original: 00:30 early Zi keeps the day pillar 庚辰, hour branch 子', () => { const c = bj({ date: '1990-05-15', time: '00:30' }); assert.equal(c.pillars.day.pillar.ganzhi, '庚辰'); assert.equal(c.pillars.hour.pillar.branch, '子'); });
test('original: 1991-06-15 year 辛未', () => assert.equal(gz(bj({ date: '1991-06-15', time: '12:00' }))[0], '辛未'));
test('original: unknown hour keeps year, month, day; hour unknown', () => { const c = bj({ date: '1990-05-15' }); assert.deepEqual(gz(c).slice(0, 3), ['庚午', '辛巳', '庚辰']); assert.equal(c.pillars.hour.status, 'unavailable'); assert.equal(c.pillars.hour.pillar, null); });

// ---- faithful-port check against the unmodified Python script
test('port matches the original Python script on 3,000 random Beijing-time charts', () => {
  const rows = JSON.parse(readFileSync(new URL('fixtures/original-python-oracle.json', here), 'utf8'));
  let n = 0;
  for (const [y, m, d, h, mi, yp, mp, dp, hp] of rows) {
    const c = bj({ date: iso(y, m, d), time: h == null ? null : `${pad(h)}:${pad(mi)}` });
    if (h == null) {
      // the original silently uses 12:00 for the year/month boundary; we report uncertainty instead
      assert.equal(c.pillars.hour.pillar, null);
      assert.equal(c.pillars.day.pillar.ganzhi, dp);
      if (c.pillars.year.status === 'ok') assert.equal(c.pillars.year.pillar.ganzhi, yp);
      else assert.ok(c.pillars.year.candidates.some((p) => p.ganzhi === yp));
      if (c.pillars.month.status === 'ok') assert.equal(c.pillars.month.pillar.ganzhi, mp);
      else assert.ok(c.pillars.month.candidates.some((p) => p.ganzhi === mp));
    } else assert.deepEqual(gz(c), [yp, mp, dp, hp], iso(y, m, d) + ' ' + h + ':' + mi);
    n++;
  }
  assert.equal(n, 3000);
});

// ---- independent cross-check against lunar-javascript (different author, different solar-term method)
function lunarJs(y, m, d, h, mi) { const e = Solar.fromYmdHms(y, m, d, h, mi, 0).getLunar().getEightChar(); e.setSect(1); return [e.getYear(), e.getMonth(), e.getDay(), e.getTime()]; }
test('solar-term instants agree with lunar-javascript within 20 minutes, 1900–2100', () => {
  let max = 0, worst = '';
  for (let y = 1900; y <= 2100; y++) {
    const table = Solar.fromYmd(y, 6, 1).getLunar().getJieQiTable();
    for (const [lon, name] of JIE) {
      const s = table[name];
      assert.equal(s.getYear(), y, name + ' ' + y);
      const ref = Date.UTC(s.getYear(), s.getMonth() - 1, s.getDay(), s.getHour(), s.getMinute(), s.getSecond()) - 8 * 3600000;
      const diff = Math.abs(solarTermUtcMs(y, lon) - ref) / 60000;
      if (diff > max) { max = diff; worst = `${name} ${y}`; }
    }
  }
  console.log(`      max solar-term difference vs lunar-javascript: ${max.toFixed(1)} min (${worst})`);
  assert.ok(max < 20, `max ${max}`);
});
test('four pillars agree with lunar-javascript on 20,000 random charts, except within 20 min of a solar term', () => {
  let seed = 987654321; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  let diffs = 0, nearTerm = 0;
  for (let i = 0; i < 20000; i++) {
    const y = 1901 + Math.floor(rnd() * 199), m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28), h = Math.floor(rnd() * 24), mi = Math.floor(rnd() * 60);
    const c = bj({ date: iso(y, m, d), time: `${pad(h)}:${pad(mi)}` });
    const a = gz(c), b = lunarJs(y, m, d, h, mi);
    if (a.join() !== b.join()) {
      diffs++;
      assert.ok(c.warnings.some((w) => w.includes('solar-term boundary')), `unexplained difference ${iso(y, m, d)} ${h}:${mi} ${a} vs ${b}`);
      assert.equal(a[2], b[2]); assert.equal(a[3], b[3]);
      nearTerm++;
    }
  }
  console.log(`      differences: ${diffs} of 20000, all within 20 min of a solar term: ${nearTerm === diffs}`);
});
test('solar-term boundary sweep: every 立春 and month 节 1950–2050, 30 min either side, matches lunar-javascript', () => {
  let n = 0;
  for (let y = 1950; y <= 2050; y++) for (const [lon] of JIE) {
    const t = solarTermUtcMs(y, lon) + 8 * 3600000;
    for (const off of [-30, 30]) {
      const w = new Date(t + off * 60000);
      const args = [w.getUTCFullYear(), w.getUTCMonth() + 1, w.getUTCDate(), w.getUTCHours(), w.getUTCMinutes()];
      const c = bj({ date: iso(args[0], args[1], args[2]), time: `${pad(args[3])}:${pad(args[4])}` });
      assert.deepEqual(gz(c), lunarJs(...args), `${y} lon ${lon} ${off}`); n++;
    }
  }
  assert.equal(n, 101 * 12 * 2);
});

// ---- day pillar
test('day pillar anchors', () => {
  assert.equal(pillarFromIndex(dayIndex(2000, 1, 1)).ganzhi, '戊午');
  assert.equal(pillarFromIndex(dayIndex(1990, 5, 15)).ganzhi, '庚辰');
  assert.equal(pillarFromIndex(dayIndex(1949, 10, 1)).ganzhi, '甲子');
  assert.equal(pillarFromIndex(dayIndex(1900, 1, 31)).ganzhi, '甲辰');
});
test('day pillar advances one step per day across month ends, year ends, 1900 (no leap day) and leap days', () => {
  let prev = dayIndex(1899, 12, 31);
  for (let t = Date.UTC(1900, 0, 1); t <= Date.UTC(2100, 11, 31); t += 86400000) {
    const dt = new Date(t); const i = dayIndex(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    assert.equal(i, (prev + 1) % 60); prev = i;
  }
});

// ---- hours and the Zi rollover
test('two-hour periods and their edges', () => {
  const b = (h, m) => ZHI[hourBranchIndex(h, m)];
  assert.deepEqual([b(23, 0), b(0, 0), b(0, 59), b(1, 0), b(2, 59), b(3, 0), b(11, 0), b(12, 59), b(13, 0), b(21, 0), b(22, 59)], ['子', '子', '子', '丑', '丑', '寅', '午', '午', '未', '亥', '亥']);
});
test('hour stems follow 五鼠遁 for every day stem', () => {
  // 甲己→甲子, 乙庚→丙子, 丙辛→戊子, 丁壬→庚子, 戊癸→壬子 at 00:30; 2000-01-01 is 戊午
  const expect = { '甲': '甲', '己': '甲', '乙': '丙', '庚': '丙', '丙': '戊', '辛': '戊', '丁': '庚', '壬': '庚', '戊': '壬', '癸': '壬' };
  for (let k = 0; k < 10; k++) { const c = bj({ date: iso(2000, 1, 1 + k), time: '00:30' }); assert.equal(c.pillars.hour.pillar.stem, expect[c.pillars.day.pillar.stem]); }
});
test('22:59 vs 23:00: default convention moves day and hour stem to the next day', () => {
  const a = bj({ date: '2000-01-01', time: '22:59' }), b = bj({ date: '2000-01-01', time: '23:00' }), n = bj({ date: '2000-01-02', time: '00:30' });
  assert.equal(a.pillars.day.pillar.ganzhi, '戊午'); assert.equal(a.pillars.hour.pillar.ganzhi, '癸亥');
  assert.equal(b.pillars.day.pillar.ganzhi, '己未'); assert.equal(b.pillars.hour.pillar.ganzhi, n.pillars.hour.pillar.ganzhi);
  assert.equal(b.pillars.hour.pillar.ganzhi, '甲子');
});
test('midnight convention: 23:30 keeps the calendar day pillar, hour stem still from the next day', () => {
  const c = bj({ date: '2000-01-01', time: '23:30', ziConvention: 'midnight' });
  assert.equal(c.pillars.day.pillar.ganzhi, '戊午'); assert.equal(c.pillars.hour.pillar.ganzhi, '甲子');
  const e = Solar.fromYmdHms(2000, 1, 1, 23, 30, 0).getLunar().getEightChar(); e.setSect(2);
  assert.deepEqual([c.pillars.day.pillar.ganzhi, c.pillars.hour.pillar.ganzhi], [e.getDay(), e.getTime()]);
});
test('late Zi on Dec 31 and Feb 28/29 rolls the date correctly', () => {
  assert.equal(bj({ date: '1999-12-31', time: '23:10' }).pillars.day.pillar.ganzhi, '戊午');
  assert.equal(bj({ date: '2024-02-28', time: '23:10' }).pillars.day.pillar.ganzhi, pillarFromIndex(dayIndex(2024, 2, 29)).ganzhi);
  assert.equal(bj({ date: '2023-02-28', time: '23:10' }).pillars.day.pillar.ganzhi, pillarFromIndex(dayIndex(2023, 3, 1)).ganzhi);
});

// ---- year and month boundaries
test('year changes at the 立春 instant, not on Jan 1 or Lunar New Year', () => {
  assert.equal(gz(bj({ date: '2024-01-15', time: '12:00' }))[0], '癸卯');
  assert.equal(gz(bj({ date: '2024-02-04', time: '15:30' }))[0], '癸卯');
  assert.equal(gz(bj({ date: '2024-02-04', time: '17:30' }))[0], '甲辰');
  assert.equal(gz(bj({ date: '2024-02-09', time: '12:00' }))[0], '甲辰'); // day before Lunar New Year 2024
  assert.equal(gz(bj({ date: '2023-01-25', time: '12:00' }))[0], '壬寅'); // after Lunar New Year 2023, before 立春
});
test('month changes at the 节, not on the 1st of the Gregorian month', () => {
  assert.equal(gz(bj({ date: '2024-03-01', time: '12:00' }))[1], '丙寅');
  assert.equal(gz(bj({ date: '2024-03-04', time: '12:00' }))[1], '丙寅');
  assert.equal(gz(bj({ date: '2024-03-06', time: '12:00' }))[1], '丁卯');
  assert.equal(gz(bj({ date: '2024-01-05', time: '12:00' }))[1], '甲子'); // before 小寒: still 子 month of 癸卯 year
  assert.equal(gz(bj({ date: '2024-01-07', time: '12:00' }))[1], '乙丑');
});
test('a birth within 20 minutes of a solar term carries a warning', () => {
  const t = new Date(solarTermUtcMs(2024, 345) + 8 * 3600000 + 5 * 60000);
  const c = bj({ date: iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()), time: `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}` });
  assert.ok(c.warnings.some((w) => w.includes('solar-term boundary')));
});

// ---- unknown time and unknown place
test('unknown time: hour is unavailable, never defaulted to noon', () => {
  for (const time of [undefined, null, '', '  ']) { const c = bj({ date: '2022-03-15', time }); assert.equal(c.pillars.hour.status, 'unavailable'); assert.equal(c.pillars.hour.pillar, null); assert.equal(c.input.timeKnown, false); }
});
test('unknown time on a 立春 date: year and month are reported as uncertain with both candidates', () => {
  const c = bj({ date: '2024-02-04' });
  assert.equal(c.pillars.year.status, 'uncertain'); assert.deepEqual(c.pillars.year.candidates.map((p) => p.ganzhi), ['癸卯', '甲辰']);
  assert.equal(c.pillars.month.status, 'uncertain'); assert.deepEqual(c.pillars.month.candidates.map((p) => p.ganzhi), ['乙丑', '丙寅']);
  assert.equal(c.zodiac, null);
});
test('unknown time on an ordinary date: year, month, day are certain; late-Zi alternative is disclosed', () => {
  const c = bj({ date: '2022-03-15' });
  assert.deepEqual(gz(c).slice(0, 3), ['壬寅', '癸卯', '丁卯']);
  assert.deepEqual(c.pillars.day.candidates.map((p) => p.ganzhi), ['丁卯', '戊辰']);
});
test('unknown time: a month 节 date is flagged, days either side are not (whole year 2023)', () => {
  let flagged = 0;
  for (let t = Date.UTC(2023, 0, 1); t <= Date.UTC(2023, 11, 31); t += 86400000) { const d = new Date(t); if (bj({ date: iso(2023, d.getUTCMonth() + 1, d.getUTCDate()) }).pillars.month.status === 'uncertain') flagged++; }
  assert.equal(flagged, 12);
});
test('no birthplace: nothing is assumed; ordinary dates are certain, dates near a solar term are not', () => {
  const c = computeChart({ date: '2022-03-15', time: '14:00' });
  assert.equal(c.conventions.timeBasis, 'unknown-zone'); assert.equal(c.conventions.utcOffsetMinutes, null); assert.equal(c.conventions.trueSolarTime, false);
  assert.deepEqual(gz(c), ['壬寅', '癸卯', '丁卯', '丁未']);
  assert.ok(!c.warnings.some((w) => w.includes('Beijing')));
  // 立春 2024 is 08:27 UTC on Feb 4: a 12:00 birth that day is before it in Auckland-side zones and after it in the Americas
  const u = computeChart({ date: '2024-02-04', time: '12:00' });
  assert.equal(u.pillars.year.status, 'uncertain'); assert.deepEqual(u.pillars.year.candidates.map((p) => p.ganzhi), ['癸卯', '甲辰']);
  assert.equal(u.pillars.day.status, 'ok'); assert.equal(u.pillars.hour.pillar.branch, '午');
  // two days later every zone agrees
  assert.equal(computeChart({ date: '2024-02-06', time: '12:00' }).pillars.year.pillar.ganzhi, '甲辰');
  assert.equal(computeChart({ date: '2024-02-02', time: '12:00' }).pillars.year.pillar.ganzhi, '癸卯');
});
test('no birthplace and no time: the bracket covers every zone', () => {
  // 立春 2024 is 08:27 UTC on Feb 4. Feb 3 at UTC-12 runs to 11:59 UTC on Feb 4; Feb 5 at UTC+14 starts 10:00 UTC on Feb 4.
  for (const date of ['2024-02-03', '2024-02-04']) assert.equal(computeChart({ date }).pillars.year.status, 'uncertain', date);
  for (const date of ['2024-02-02', '2024-02-05']) assert.equal(computeChart({ date }).pillars.year.status, 'ok', date);
});
test('a known zone never yields more uncertainty than an unknown one (2023, every day at 12:00)', () => {
  let unknown = 0;
  for (let t = Date.UTC(2023, 0, 1); t <= Date.UTC(2023, 11, 31); t += 86400000) {
    const d = new Date(t); const date = iso(2023, d.getUTCMonth() + 1, d.getUTCDate());
    assert.equal(computeChart({ date, time: '12:00', timeZone: 'America/Chicago' }).pillars.month.status, 'ok');
    if (computeChart({ date, time: '12:00' }).pillars.month.status === 'uncertain') unknown++;
  }
  assert.ok(unknown >= 12 && unknown <= 24, String(unknown));
});

// ---- birthplace time zones and daylight saving
test('time zone decides which side of 立春 a birth falls on', () => {
  // 立春 2024 is about 08:20–08:27 UTC on Feb 4. 02:00 in New York is 07:00 UTC (before); 02:00 in Chengdu was Feb 3 18:00 UTC (before); 17:00 in London is after.
  assert.equal(gz(computeChart({ date: '2024-02-04', time: '02:00', timeZone: 'America/New_York' }))[0], '癸卯');
  assert.equal(gz(computeChart({ date: '2024-02-04', time: '04:00', timeZone: 'America/New_York' }))[0], '甲辰');
  assert.equal(gz(bj({ date: '2024-02-04', time: '04:00' }))[0], '癸卯'); // same clock reading in Beijing
  assert.equal(gz(computeChart({ date: '2024-02-04', time: '00:30', timeZone: 'America/Los_Angeles' }))[0], '甲辰');
});
test('day and hour pillars follow the birthplace wall clock, whatever the zone', () => {
  const a = computeChart({ date: '2022-03-15', time: '14:00', timeZone: 'America/Los_Angeles' }), b = bj({ date: '2022-03-15', time: '14:00' });
  assert.equal(a.pillars.day.pillar.ganzhi, b.pillars.day.pillar.ganzhi); assert.equal(a.pillars.hour.pillar.ganzhi, b.pillars.hour.pillar.ganzhi);
});
test('historical daylight saving time is applied from the tz database', () => {
  assert.equal(zoneOffsetForWallTime('Asia/Shanghai', 1988, 7, 15, 12, 0).offsetMinutes, 540); // China observed DST 1986–1991
  assert.equal(zoneOffsetForWallTime('Asia/Shanghai', 1988, 1, 15, 12, 0).offsetMinutes, 480);
  assert.equal(zoneOffsetForWallTime('Asia/Shanghai', 2022, 7, 15, 12, 0).offsetMinutes, 480);
  assert.equal(zoneOffsetForWallTime('America/Los_Angeles', 2022, 7, 15, 12, 0).offsetMinutes, -420);
  assert.equal(zoneOffsetForWallTime('America/Los_Angeles', 2022, 1, 15, 12, 0).offsetMinutes, -480);
  assert.equal(zoneOffsetForWallTime('Europe/London', 1970, 1, 15, 12, 0).offsetMinutes, 60); // British Standard Time experiment
});
test('DST can move a birth across a solar-term boundary (China, 立秋 1988)', () => {
  const t = solarTermUtcMs(1988, 135); // instant of 立秋
  const wall = new Date(t + 9 * 3600000 - 30 * 60000); // 30 min before, on the DST clock (UTC+9)
  const args = { date: iso(wall.getUTCFullYear(), wall.getUTCMonth() + 1, wall.getUTCDate()), time: `${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}` };
  assert.equal(computeChart({ ...args, timeZone: 'Asia/Shanghai' }).pillars.month.pillar.branch, '未');
  assert.equal(bj({ ...args }).pillars.month.pillar.branch, '申'); // read as plain UTC+8, the same clock time lands after the term
});
test('ambiguous and skipped clock times are reported', () => {
  assert.ok(zoneOffsetForWallTime('America/Los_Angeles', 2022, 11, 6, 1, 30).ambiguous);
  assert.ok(zoneOffsetForWallTime('America/Los_Angeles', 2022, 3, 13, 2, 30).skipped);
  assert.ok(computeChart({ date: '2022-11-06', time: '01:30', timeZone: 'America/Los_Angeles' }).warnings.some((w) => w.includes('twice')));
});
test('fixed offset wins over zone', () => assert.equal(computeChart({ date: '2024-02-04', time: '04:00', timeZone: 'Asia/Shanghai', utcOffsetMinutes: -300 }).conventions.timeBasis, 'fixed-offset'));

// ---- input validation
test('bad input is rejected with a clear message', () => {
  for (const date of ['2023-02-29', '2023-13-01', '15/03/2022', '', '1899-12-31', '2101-01-01']) assert.throws(() => computeChart({ date }));
  for (const time of ['24:00', '12:60', 'noon', '2pm']) assert.throws(() => computeChart({ date: '2022-03-15', time }));
});
test('no sex input exists', () => assert.ok(!('sex' in computeChart({ date: '2022-03-15' }).input)));
