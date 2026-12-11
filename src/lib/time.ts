/** Parses the free-text birth time field. Blank means unknown and is never replaced with a default. */
export type TimeParse = { ok: true; value: string | null } | { ok: false; error: string };
const HELP = 'Use a time like 14:30 or 2:30 PM, or leave it blank.';

export function parseBirthTime(raw: string): TimeParse {
  const s = raw.trim().toLowerCase().replace(/\./g, '');
  if (s === '') return { ok: true, value: null };
  const m = /^(\d{1,2})(?:[:：](\d{2}))?\s*(am|pm)?$/.exec(s);
  if (!m) return { ok: false, error: HELP };
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (min > 59) return { ok: false, error: HELP };
  if (m[3]) {
    if (h < 1 || h > 12) return { ok: false, error: HELP };
    h = (h % 12) + (m[3] === 'pm' ? 12 : 0);
  } else if (h > 23) return { ok: false, error: HELP };
  return { ok: true, value: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` };
}
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export function validateBirthDate(date: string): string | null {
  if (!date) return 'Add a birth date to continue. An estimate is fine.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Use a full date, year first.';
  if (date > todayIso()) return 'That date is in the future. Pick a date up to today.';
  if (date < '1900-01-01') return 'Hachi can read dates from 1900 onward.';
  return null;
}
