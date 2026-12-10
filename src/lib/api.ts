/**
 * Client for the Hachi API. The anonymous session token is the only credential; it is random,
 * unguessable and kept in localStorage. It grants access to one reading, never to premium text by
 * itself: the server checks the purchase before returning any.
 */
const TOKEN_KEY = 'hachi.token.v1';
/** True only in the self-contained artifact preview build. Replaced at build time, so the branch is removed from production. */
export const PREVIEW: boolean = __PREVIEW__;
export interface PillarIn { status: 'ok' | 'uncertain' | 'unavailable'; ganzhi?: string; candidates?: string[] }
export type ChartIn = Record<'year' | 'month' | 'day' | 'hour', PillarIn>;
export type PillarKey = 'year' | 'month' | 'day' | 'hour';
export interface EntryView { ganzhi: string; text?: string; archetypeTitle?: string; summary?: string; interpretation?: string; catMatch?: string; dogMatch?: string; mischief?: number; attachment?: number }
export interface PillarView { title: string; reveals: string; status: PillarIn['status']; premiumOnly: boolean; locked: boolean; entry?: EntryView; candidates?: EntryView[] }
export interface CompatibilityView { percent: number | null; archetypeTitle: string; tagline: string; locked: boolean; placeholderToken: string; sections: { howPetSeesYou: string; whereYouMayClash: string; relationshipAdvice: string } | null }
export interface ReadingView {
  species: 'dog' | 'cat' | 'other'; petName: string; ownerName: string; premium: boolean; product: { name: string; price: string; currency: string };
  chart: ChartIn | null; pillars: Record<PillarKey, PillarView> | null;
  summary: { ganzhi: string; archetypeTitle: string; summary: string; personalityMatch: string | null; portrait: { assetId: string | null; path: string | null } | null } | null;
  compatibility: CompatibilityView | null; recoveryCode?: string; correctionsLeft?: { pet: number; owner: number };
}
export class ApiError extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }

const read = () => { if (PREVIEW) return null; try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
let memoryToken: string | null = null;
export const getToken = () => memoryToken ?? read();
export function setToken(t: string | null) { memoryToken = t; if (PREVIEW) return; try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* memory only */ } }

async function call<T>(method: string, path: string, body?: unknown, withAuth = true): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (withAuth) { const t = getToken(); if (t) headers.Authorization = `Bearer ${t}`; }
  const payload = body === undefined ? undefined : JSON.stringify(body);
  if (__PREVIEW__) { // artifact preview: no server exists, so the same handler runs in the page (never in the production build)
    const { inPage } = await import('../preview/inpage-server');
    const r = await inPage(method, path, headers, payload);
    if (r.status >= 400) throw new ApiError(r.status, (r.data as any)?.error?.code ?? 'error', (r.data as any)?.error?.message ?? 'Something went wrong.');
    return r.data as T;
  }
  const res = await fetch(path, { method, headers, body: payload });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? 'error', data?.error?.message ?? 'Something went wrong.');
  return data as T;
}
async function ensureSession() {
  if (getToken()) return;
  const { token } = await call<{ token: string }>('POST', '/api/session', undefined, false);
  setToken(token);
}
/** Retries once with a fresh session if the stored token is unknown to the server. */
async function authed<T>(method: string, path: string, body?: unknown): Promise<T> {
  await ensureSession();
  try { return await call<T>(method, path, body); }
  catch (e) { if (e instanceof ApiError && e.code === 'no_session') { setToken(null); await ensureSession(); return call<T>(method, path, body); } throw e; }
}
export const api = {
  hasSession: () => !!getToken(),
  getReading: () => authed<ReadingView>('GET', '/api/reading'),
  saveReading: (b: { species: string; petName: string; chart: ChartIn }) => authed<ReadingView>('PUT', '/api/reading', b),
  saveCompatibility: (b: { ownerName: string; ownerChart: ChartIn }) => authed<ReadingView>('PUT', '/api/compatibility', b),
  checkout: (returnPath: string) => authed<{ url: string; provider: string }>('POST', '/api/checkout', { returnPath }),
  restore: async (code: string) => { const { token } = await call<{ token: string }>('POST', '/api/restore', { code }, false); setToken(token); return call<ReadingView>('GET', '/api/reading'); },
  forget: () => setToken(null),
};
