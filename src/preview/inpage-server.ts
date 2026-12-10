/**
 * Artifact preview only: runs the real API handler inside the page with an in-memory store and the
 * mock payment provider, because an artifact has no server. This puts the libraries in the preview's
 * own bundle, which is exactly what production must not do; the production build never imports this
 * file (see scripts/check-bundle.mjs).
 */
import { handleApi, type Env } from '../../server/lib/app';
import { MemoryStore } from '../../server/lib/store';
import { MockProvider } from '../../server/lib/payments';

const env: Env = { store: new MemoryStore(), payments: new MockProvider('preview'), recoverySecret: 'preview', allowMock: true };
export async function inPage(method: string, path: string, headers: Record<string, string>, body?: string) {
  const [p, q] = path.split('?');
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  const out = await handleApi({ method, path: p, query: Object.fromEntries(new URLSearchParams(q ?? '')), headers: lower, rawBody: body ?? '', origin: 'https://preview.invalid', ip: 'preview' }, env);
  return { status: out.status, data: out.body ?? null, location: out.headers?.Location };
}
/** Stands in for the trip to the hosted checkout page: completes the mock payment through the same signed-webhook path. */
export async function completeMockCheckout(url: string) {
  const q = new URLSearchParams(url.split('?')[1]);
  await inPage('POST', '/api/mock-checkout/complete', {}, new URLSearchParams({ session: q.get('session')!, success: q.get('success')!, cancel: q.get('cancel')!, outcome: 'paid' }).toString());
}
