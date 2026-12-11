/**
 * Joins a calculated chart to the four interpretation libraries.
 * Each pillar reads only from its own library: year -> year.json, month -> month.json,
 * day -> day.json, hour -> hour.json. No text is generated here.
 */
import type { Chart, PillarResult } from '../../src/engine/bazi';
import { portraitFor, type Species } from '../../src/breeds/manifest';

export type PillarKey = 'year' | 'month' | 'day' | 'hour';
export interface Library { library: PillarKey; entries: Record<string, any> }
export type Libraries = Record<PillarKey, Library>;

export interface PillarReading {
  pillar: PillarKey;
  status: PillarResult['status'];
  ganzhi: string | null;
  entry: any | null;
  /** For an uncertain pillar: one reading per candidate, never merged. */
  candidates?: { ganzhi: string; entry: any }[];
  note?: string;
}
function lookup(libs: Libraries, key: PillarKey, ganzhi: string) {
  const lib = libs[key];
  if (lib.library !== key) throw new Error(`Library mismatch: expected ${key}, got ${lib.library}`);
  const entry = lib.entries[ganzhi];
  if (!entry) throw new Error(`No ${key} reading for ${ganzhi}`);
  return entry;
}
export function readingsFor(chart: Chart, libs: Libraries): Record<PillarKey, PillarReading> {
  const out = {} as Record<PillarKey, PillarReading>;
  for (const key of ['year', 'month', 'day', 'hour'] as PillarKey[]) {
    const r = chart.pillars[key];
    if (r.status === 'unavailable') { out[key] = { pillar: key, status: r.status, ganzhi: null, entry: null, note: r.note }; continue; }
    if (r.status === 'uncertain') {
      out[key] = { pillar: key, status: r.status, ganzhi: null, entry: null, note: r.note, candidates: (r.candidates ?? []).map((c) => ({ ganzhi: c.ganzhi, entry: lookup(libs, key, c.ganzhi) })) };
      continue;
    }
    out[key] = { pillar: key, status: 'ok', ganzhi: r.pillar!.ganzhi, entry: lookup(libs, key, r.pillar!.ganzhi), note: r.note };
  }
  return out;
}
/** Summary card data: the Day Pillar's own Summary field and ratings. A standalone archetype, not a whole-chart reading. */
export function summaryFor(chart: Chart, libs: Libraries, species: 'dog' | 'cat' | 'other') {
  const d = chart.pillars.day.pillar;
  if (!d) return null;
  const e = lookup(libs, 'day', d.ganzhi);
  const match = species === 'dog' ? e.dogMatch : species === 'cat' ? e.catMatch : null;
  return {
    ganzhi: d.ganzhi, summary: e.summary as string, mischief: e.mischief as number, attachment: e.attachment as number,
    personalityMatch: match as string | null,
    portrait: match && species !== 'other' ? portraitFor(species as Species, match) : null,
  };
}
