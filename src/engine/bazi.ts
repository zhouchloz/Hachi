/**
 * Hachi BaZi engine: Four Pillars (排盘) only.
 *
 * Calendar and pillar logic adapted from scripts/pai_pan.py in
 * https://github.com/jinchenma94/bazi-skill (MIT License, Copyright (c) 2025 jinchenma94).
 * See vendor/bazi-skill/LICENSE and THIRD_PARTY_NOTICES.md. Ported to TypeScript and changed as follows:
 *   - kept: ΔT, apparent solar longitude (Meeus ch. 25 low-accuracy series), solar-term search,
 *     Julian day number, sexagenary day index, year/month/day/hour pillar rules.
 *   - removed: lunar calendar, ten gods, hidden stems, 神煞, 大运, 流年, report text, sex input.
 *   - added: birthplace UTC offset / IANA time zone (historical DST through the runtime's tz data);
 *     with no birthplace, no zone is assumed and boundary-sensitive pillars are reported as uncertain,
 *     explicit handling of unknown birth time (no invented hour, uncertainty reported),
 *     a selectable Zi-hour day boundary.
 *
 * No personality, fortune, health, career or relationship analysis lives here.
 */

export const GAN = '甲乙丙丁戊己庚辛壬癸';
export const ZHI = '子丑寅卯辰巳午未申酉戌亥';
export type Element = 'Wood' | 'Fire' | 'Earth' | 'Metal' | 'Water';
const GAN_ELEMENT: Element[] = ['Wood', 'Wood', 'Fire', 'Fire', 'Earth', 'Earth', 'Metal', 'Metal', 'Water', 'Water'];
const ZHI_ELEMENT: Element[] = ['Water', 'Earth', 'Wood', 'Wood', 'Earth', 'Fire', 'Fire', 'Earth', 'Metal', 'Metal', 'Earth', 'Water'];
export const ZODIAC = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig'];

/** The twelve 节 that open each month: [solar longitude, name, month branch index]. */
export const JIE: [number, string, number][] = [
  [315, '立春', 2], [345, '惊蛰', 3], [15, '清明', 4], [45, '立夏', 5], [75, '芒种', 6], [105, '小暑', 7],
  [135, '立秋', 8], [165, '白露', 9], [195, '寒露', 10], [225, '立冬', 11], [255, '大雪', 0], [285, '小寒', 1],
];
/** 年上起月: stem of the 寅 month for each year stem. */
const YIN_MONTH_STEM = [2, 4, 6, 8, 0, 2, 4, 6, 8, 0];
/** 五鼠遁: stem of the 子 hour for each day stem. */
const ZI_HOUR_STEM = [0, 2, 4, 6, 8, 0, 2, 4, 6, 8];

const J2000 = 2451545.0;
const UNIX_JD = 2440587.5;
const DAY_MS = 86400000;
export const SUPPORTED_YEARS: [number, number] = [1900, 2100];
export const BEIJING_OFFSET_MIN = 480;

// ---------------------------------------------------------------- astronomy

/** TT − UTC in seconds (Espenak/Meeus piecewise polynomials, as in pai_pan.py). */
export function deltaTSeconds(year: number): number {
  const y = year;
  const t = y - 2000;
  if (y < 1920) { const a = y - 1900; return -2.79 + 1.494119 * a - 0.0598939 * a ** 2 + 0.0061966 * a ** 3 - 0.000197 * a ** 4; }
  if (y < 1941) { const a = y - 1920; return 21.2 + 0.84493 * a - 0.0761 * a ** 2 + 0.0020936 * a ** 3; }
  if (y < 1961) { const a = y - 1950; return 29.07 + 0.407 * a - a ** 2 / 233 + a ** 3 / 2547; }
  if (y < 1986) { const a = y - 1975; return 45.45 + 1.067 * a - a ** 2 / 260 - a ** 3 / 718; }
  if (y < 2005) { return 63.86 + 0.3345 * t - 0.060374 * t ** 2 + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5; }
  if (y < 2050) return 62.92 + 0.32217 * t + 0.005589 * t * t;
  return -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y);
}

const rad = (d: number) => (d * Math.PI) / 180;
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Apparent solar longitude in degrees for a TT Julian day. */
export function sunApparentLongitude(jdTT: number): number {
  const T = (jdTT - J2000) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = rad(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const omega = 125.04 - 1934.136 * T;
  return mod(L0 + C - 0.00569 - 0.00478 * Math.sin(rad(omega)), 360);
}

const termCache = new Map<string, number>();
/** UTC epoch milliseconds at which the sun reaches `longitude` during Gregorian `year`. */
export function solarTermUtcMs(year: number, longitude: number): number {
  const key = year + ':' + longitude;
  const hit = termCache.get(key);
  if (hit !== undefined) return hit;
  const lon = mod(longitude, 360);
  const jd0 = J2000 + (year - 2000) * 365.242189 + mod(lon - 280.46646, 360) / 0.98564736;
  let lo = jd0 - 8;
  let hi = jd0 + 8;
  for (let i = 0; i < 52; i++) {
    const mid = (lo + hi) / 2;
    const delta = mod(sunApparentLongitude(mid) - lon + 180, 360) - 180;
    if (delta < 0) lo = mid; else hi = mid;
  }
  const jdTT = (lo + hi) / 2;
  const yearFrac = 2000 + (jdTT - J2000) / 365.242189;
  const jdUtc = jdTT - deltaTSeconds(yearFrac) / 86400;
  const ms = (jdUtc - UNIX_JD) * DAY_MS;
  termCache.set(key, ms);
  return ms;
}

/** Gregorian Julian day number (integer, at noon). */
export function jdn(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}
/** Sexagenary index (0 = 甲子) of a Gregorian civil date. Anchor: 1990-05-15 = 庚辰 (16). */
export const dayIndex = (y: number, m: number, d: number) => mod(jdn(y, m, d) + 49, 60);
/** Sexagenary index of the year that starts at 立春 of Gregorian `year`. 1984 = 甲子. */
export const yearIndex = (year: number) => mod(year - 4, 60);
/** Hour branch index for a wall-clock time. 子 = 23:00–00:59, then two hours per branch. */
export function hourBranchIndex(hour: number, minute: number): number {
  const total = hour * 60 + minute;
  if (total >= 23 * 60 || total < 60) return 0;
  return Math.floor((hour + 1) / 2) % 12;
}

// ---------------------------------------------------------------- time zones

/** UTC offset in minutes of an IANA zone at a given UTC instant, from the runtime's tz database. */
export function zoneOffsetAtUtc(timeZone: string, utcMs: number): number {
  const f = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const p: Record<string, number> = {};
  for (const part of f.formatToParts(new Date(utcMs))) if (part.type !== 'literal') p[part.type] = Number(part.value);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60000);
}
/**
 * UTC offset for a wall-clock time in an IANA zone. Historical daylight saving time is applied.
 * `ambiguous` is true when the wall time occurs twice (clocks set back); the earlier instant is used.
 * `skipped` is true when the wall time does not exist (clocks set forward).
 */
export function zoneOffsetForWallTime(timeZone: string, y: number, m: number, d: number, h: number, mi: number) {
  const wall = Date.UTC(y, m - 1, d, h, mi);
  const candidates = new Set<number>();
  for (const probe of [wall - 14 * 3600000, wall, wall + 14 * 3600000]) candidates.add(zoneOffsetAtUtc(timeZone, probe));
  const valid = [...candidates].filter((off) => zoneOffsetAtUtc(timeZone, wall - off * 60000) === off).sort((a, b) => b - a);
  if (valid.length === 0) return { offsetMinutes: zoneOffsetAtUtc(timeZone, wall - zoneOffsetAtUtc(timeZone, wall) * 60000), ambiguous: false, skipped: true };
  return { offsetMinutes: valid[0], ambiguous: valid.length > 1, skipped: false };
}

// ---------------------------------------------------------------- chart

export type ZiConvention = 'late-zi-next-day' | 'midnight';
export interface ChartInput {
  /** Gregorian birth date, YYYY-MM-DD, as written on the birthplace's calendar. */
  date: string;
  /** Birthplace wall-clock time HH:MM (24h). Omit or null when unknown. */
  time?: string | null;
  /** IANA zone of the birthplace, e.g. "Asia/Shanghai". Historical DST is applied. */
  timeZone?: string | null;
  /** Fixed UTC offset in minutes. Wins over timeZone. */
  utcOffsetMinutes?: number | null;
  /**
   * 'late-zi-next-day' (default, as in pai_pan.py): the day pillar changes at 23:00.
   * 'midnight': the day pillar changes at 00:00; a 23:00–23:59 birth keeps its date's day pillar
   * and takes its hour stem from the following day.
   */
  ziConvention?: ZiConvention;
}
export interface Pillar {
  ganzhi: string; stem: string; branch: string; stemElement: Element; branchElement: Element;
}
export interface PillarResult {
  status: 'ok' | 'uncertain' | 'unavailable';
  pillar: Pillar | null;
  /** For 'uncertain': the possible pillars, earliest first. */
  candidates?: Pillar[];
  note?: string;
}
export interface Chart {
  input: { date: string; time: string | null; timeKnown: boolean };
  pillars: { year: PillarResult; month: PillarResult; day: PillarResult; hour: PillarResult };
  dayMaster: { stem: string; element: Element } | null;
  zodiac: string | null;
  conventions: {
    calendar: 'Gregorian';
    timeBasis: 'birthplace-zone' | 'fixed-offset' | 'unknown-zone';
    /** null when no birthplace was given. */
    utcOffsetMinutes: number | null;
    trueSolarTime: false;
    ziConvention: ZiConvention;
    yearBoundary: '立春 (solar longitude 315°), exact instant';
    monthBoundary: 'twelve 节, exact instant';
  };
  warnings: string[];
}

export function pillarFromIndex(idx: number): Pillar {
  const i = mod(idx, 60);
  return pillarOf(i % 10, i % 12);
}
function pillarOf(stemI: number, branchI: number): Pillar {
  return { ganzhi: GAN[stemI] + ZHI[branchI], stem: GAN[stemI], branch: ZHI[branchI], stemElement: GAN_ELEMENT[stemI], branchElement: ZHI_ELEMENT[branchI] };
}
/** Pillar details (elements included) for a 干支 string such as "丁卯". */
export function pillarOfGanzhi(ganzhi: string): Pillar {
  const s = GAN.indexOf(ganzhi[0]), b = ZHI.indexOf(ganzhi[1]);
  if (s < 0 || b < 0 || s % 2 !== b % 2) throw new Error('Not a valid stem-branch pair: ' + ganzhi);
  return pillarOf(s, b);
}
const same = (a: Pillar, b: Pillar) => a.ganzhi === b.ganzhi;
const pad = (n: number) => String(n).padStart(2, '0');

function parseDate(s: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) throw new Error('Birth date must be YYYY-MM-DD.');
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) throw new Error('Birth date is not a real calendar date.');
  if (y < SUPPORTED_YEARS[0] || y > SUPPORTED_YEARS[1]) throw new Error(`Birth year must be between ${SUPPORTED_YEARS[0]} and ${SUPPORTED_YEARS[1]}.`);
  return [y, mo, d];
}
function parseTime(s: string): [number, number] {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) throw new Error('Birth time must be HH:MM in 24-hour form.');
  return [Number(m[1]), Number(m[2])];
}

/** Year and month pillars for an absolute instant. `calYear` is the wall-calendar year of birth. */
function yearMonthAt(utcMs: number, calYear: number) {
  const lichun = solarTermUtcMs(calYear, 315);
  const yNum = utcMs >= lichun ? calYear : calYear - 1;
  const yIdx = yearIndex(yNum);
  let best: { ms: number; name: string; zhi: number } | null = null;
  let next: { ms: number; name: string } | null = null;
  for (const yr of [calYear - 1, calYear, calYear + 1]) {
    for (const [lon, name, zhi] of JIE) {
      const ms = solarTermUtcMs(yr, lon);
      if (ms <= utcMs) { if (!best || ms > best.ms) best = { ms, name, zhi }; }
      else if (!next || ms < next.ms) next = { ms, name };
    }
  }
  if (!best) throw new Error('No solar term found before the birth instant.');
  const monthStem = (YIN_MONTH_STEM[yIdx % 10] + mod(best.zhi - 2, 12)) % 10;
  return { year: pillarFromIndex(yIdx), month: pillarOf(monthStem, best.zhi), prevJie: best, nextJie: next };
}

export function computeChart(input: ChartInput): Chart {
  const [y, mo, d] = parseDate(input.date);
  const timeKnown = input.time != null && String(input.time).trim() !== '';
  const zi: ZiConvention = input.ziConvention ?? 'late-zi-next-day';
  const warnings: string[] = [];

  const offsetFor = (h: number, mi: number): number => {
    if (input.utcOffsetMinutes != null) return input.utcOffsetMinutes;
    if (input.timeZone) {
      const r = zoneOffsetForWallTime(input.timeZone, y, mo, d, h, mi);
      if (timeKnown && r.ambiguous) warnings.push('This clock time occurred twice that day (daylight saving ended). The earlier occurrence was used.');
      if (timeKnown && r.skipped) warnings.push('This clock time did not exist that day (daylight saving began). The nearest valid offset was used.');
      return r.offsetMinutes;
    }
    return BEIJING_OFFSET_MIN;
  };
  const zoneKnown = input.utcOffsetMinutes != null || !!input.timeZone;
  const timeBasis = input.utcOffsetMinutes != null ? 'fixed-offset' : input.timeZone ? 'birthplace-zone' : 'unknown-zone';
  // With no birthplace nothing is assumed. The instant is bracketed between the earliest (UTC+14) and
  // latest (UTC-12) places on Earth that could have shown this date and clock time.
  const EARLIEST = 840, LATEST = -720;

  let year: PillarResult, month: PillarResult, day: PillarResult, hour: PillarResult;
  let offsetUsed: number | null;

  if (timeKnown) {
    const [h, mi] = parseTime(String(input.time).trim());
    if (!zoneKnown) {
      offsetUsed = null;
      const wall = Date.UTC(y, mo - 1, d, h, mi);
      const a = yearMonthAt(wall - EARLIEST * 60000, y), b = yearMonthAt(wall - LATEST * 60000, y);
      const note = (p: string) => `${b.prevJie.name} falls within a day of this birth. Without a birthplace the ${p} pillar is one of two.`;
      year = same(a.year, b.year) ? { status: 'ok', pillar: a.year } : { status: 'uncertain', pillar: null, candidates: [a.year, b.year], note: note('year') };
      month = same(a.month, b.month) ? { status: 'ok', pillar: a.month } : { status: 'uncertain', pillar: null, candidates: [a.month, b.month], note: note('month') };
      if (year.status === 'uncertain' || month.status === 'uncertain') warnings.push('No birthplace was given, and this birth is close to a solar-term boundary. Add a birthplace to settle the affected pillar.');
    } else {
    offsetUsed = offsetFor(h, mi);
    const utcMs = Date.UTC(y, mo - 1, d, h, mi) - offsetUsed * 60000;
    const ym = yearMonthAt(utcMs, y);
    year = { status: 'ok', pillar: ym.year };
    month = { status: 'ok', pillar: ym.month };
    const nearest = Math.min(Math.abs(utcMs - ym.prevJie.ms), ym.nextJie ? Math.abs(ym.nextJie.ms - utcMs) : Infinity);
    if (nearest <= 20 * 60000) warnings.push('Birth falls within 20 minutes of a solar-term boundary. The month pillar (and the year pillar at 立春) could differ; solar-term times here are accurate to about a quarter of an hour.');
    }

    const civil = dayIndex(y, mo, d);
    const late = h >= 23;
    const dayIdx = late && zi === 'late-zi-next-day' ? civil + 1 : civil;
    const dayP = pillarFromIndex(dayIdx);
    day = { status: 'ok', pillar: dayP };
    if (late) day.note = zi === 'late-zi-next-day' ? 'Born in the late Zi hour (23:00–23:59): the next day\'s pillar is used.' : 'Born in the late Zi hour (23:00–23:59): the day pillar stays with the calendar date.';
    const branch = hourBranchIndex(h, mi);
    const stemSource = late ? civil + 1 : dayIdx; // late Zi always takes the next day's stem for the hour
    const hourStem = (ZI_HOUR_STEM[mod(stemSource, 60) % 10] + branch) % 10;
    hour = { status: 'ok', pillar: pillarOf(hourStem, branch) };
    const total = h * 60 + mi;
    const edge = [60, 180, 300, 420, 540, 660, 780, 900, 1020, 1140, 1260, 1380].some((b) => Math.abs(total - b) <= 15);
    if (edge) warnings.push('Birth time is within 15 minutes of a two-hour period boundary. Clock time is used without a true-solar-time correction, so the hour pillar could differ.');
  } else {
    // Unknown time: no hour is invented. Test both ends of the calendar day for the instant-based pillars.
    const o0 = zoneKnown ? offsetFor(0, 0) : EARLIEST;
    const o1 = zoneKnown ? offsetFor(23, 59) : LATEST;
    offsetUsed = zoneKnown ? o0 : null;
    const start = yearMonthAt(Date.UTC(y, mo - 1, d, 0, 0) - o0 * 60000, y);
    const end = yearMonthAt(Date.UTC(y, mo - 1, d, 23, 59, 59) - o1 * 60000, y);
    const boundaryNote = (p: 'year' | 'month') => {
      const ms = end.prevJie.ms;
      const local = new Date(ms + o1 * 60000);
      if (!zoneKnown) return `${end.prevJie.name} falls on or next to this date. Without a birth time and birthplace the ${p} pillar is one of two.`;
      return `${end.prevJie.name} falls at ${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())} on this date. Without a birth time the ${p} pillar is one of two.`;
    };
    year = same(start.year, end.year) ? { status: 'ok', pillar: start.year } : { status: 'uncertain', pillar: null, candidates: [start.year, end.year], note: boundaryNote('year') };
    month = same(start.month, end.month) ? { status: 'ok', pillar: start.month } : { status: 'uncertain', pillar: null, candidates: [start.month, end.month], note: boundaryNote('month') };
    const civil = dayIndex(y, mo, d);
    day = { status: 'ok', pillar: pillarFromIndex(civil) };
    if (zi === 'late-zi-next-day') {
      day.candidates = [pillarFromIndex(civil), pillarFromIndex(civil + 1)];
      day.note = 'Birth time unknown. If the birth was between 23:00 and midnight, the day pillar would be the second candidate.';
    }
    hour = { status: 'unavailable', pillar: null, note: 'Birth time was not provided, so the Hour Pillar cannot be calculated.' };
    warnings.push('Birth time unknown: the Hour Pillar is unavailable.');
  }

  const dm = day.pillar ? { stem: day.pillar.stem, element: day.pillar.stemElement } : null;
  return {
    input: { date: input.date, time: timeKnown ? String(input.time).trim() : null, timeKnown },
    pillars: { year, month, day, hour },
    dayMaster: dm,
    zodiac: year.pillar ? ZODIAC[ZHI.indexOf(year.pillar.branch)] : null,
    conventions: {
      calendar: 'Gregorian', timeBasis, utcOffsetMinutes: offsetUsed, trueSolarTime: false, ziConvention: zi,
      yearBoundary: '立春 (solar longitude 315°), exact instant', monthBoundary: 'twelve 节, exact instant',
    },
    warnings,
  };
}
