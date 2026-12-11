/**
 * Artifact preview only: runs the real API handler inside the page with an in-memory store, because an artifact has no server. This puts the libraries in the preview's
 * own bundle, which is exactly what production must not do; the production build never imports this
 * file (see scripts/check-bundle.mjs).
 */
import { handleApi, type Env } from '../../server/lib/app';
import { MemoryStore } from '../../server/lib/store';

const env: Env = { store: new MemoryStore() };
export async function inPage(method: string, path: string, headers: Record<string, string>, body?: string) {
  const [p, q] = path.split('?');
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  const out = await handleApi({ method, path: p, query: Object.fromEntries(new URLSearchParams(q ?? '')), headers: lower, rawBody: body ?? '', origin: 'https://preview.invalid', ip: 'preview' }, env);
  return { status: out.status, data: out.body ?? null, location: out.headers?.Location };
}
