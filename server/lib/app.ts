/**
 * Hachi API. One framework-free handler used by the Vercel function (api/index.ts) and by the
 * local Vite middleware (server/vite-plugin.ts).
 *
 * Rules enforced here, not in the browser:
 *  - premium text is only ever placed in a response after the entitlement row is checked;
 *  - an entitlement is only ever written by a verified, signed payment webhook;
 *  - the price is defined in payments.ts and never read from a request.
 * The server receives calculated pillars and display names. It never receives birth dates, times or places.
 */
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { analyze, type ChartPillars } from '../../src/compatibility/analysis';
import { selectArchetype, SELECTION_VERSION as METHOD_VERSION } from '../../src/compatibility/archetypes';
import { portraitFor } from '../../src/breeds/manifest';
import yearLib from '../content/libraries/year.json';
import monthLib from '../content/libraries/month.json';
import dayLib from '../content/libraries/day.json';
import hourLib from '../content/libraries/hour.json';
import compatLib from '../content/compatibility.json';
import dayTitles from '../content/day-titles.json';
import { PRODUCT, type PaymentEvent, type PaymentProvider, MockProvider } from './payments';
import type { ChartIn, EntitlementRow, PillarIn, ReadingRow, Store } from './store';

export interface ApiRequest { method: string; path: string; query: Record<string, string>; headers: Record<string, string | undefined>; rawBody: string; ip?: string; origin: string }
export interface ApiResponse { status: number; headers?: Record<string, string>; body?: unknown; html?: string }
export interface Env { store: Store; payments: PaymentProvider; recoverySecret: string; allowMock: boolean; now?: () => Date; delay?: (fn: () => void, ms: number) => void }

export const LIBRARY_VERSION = `pillars-1.0.0+compat-${compatLib.version}+titles-${dayTitles.version}`;
export const MAX_CORRECTIONS = 3;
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

export function recoveryCodeFor(readingId: string, secret: string) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
  const bytes = createHmac('sha256', secret).update('recovery:' + readingId).digest();
  let out = '';
  for (let i = 0; i < 16; i++) out += alphabet[bytes[i] % 32]; // 80 bits
  return `HACHI-${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8, 12)}-${out.slice(12, 16)}`;
}
const normCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^HACHI/, '');

// small in-memory limiter for the restore endpoint; per instance only (see docs/SECURITY.md)
const attempts = new Map<string, number[]>();
function limited(key: string, max: number, windowMs: number, now: number) {
  const list = (attempts.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now); attempts.set(key, list);
  return list.length > max;
}

function entryView(key: Key, ganzhi: string) {
  const e = LIBS[key].entries[ganzhi];
  if (key === 'day') return { ganzhi, summary: e.summary, interpretation: e.interpretation, catMatch: e.catMatch, dogMatch: e.dogMatch, mischief: e.mischief, attachment: e.attachment };
  if (key === 'month') return { ganzhi, archetypeTitle: e.archetypeTitle, text: e.text };
  return { ganzhi, text: e.text };
}

/** Builds what this client may see. `premium` comes from the entitlement table and nowhere else. */
function readingView(r: ReadingRow, premium: boolean, ent: EntitlementRow | null, env: Env) {
  const chart = r.pet_chart;
  const view: any = { species: r.species, petName: r.pet_name, ownerName: r.owner_name, premium, product: { name: PRODUCT.name, price: '$2.88', currency: 'USD' }, libraryVersion: LIBRARY_VERSION, chart, pillars: null, summary: null, compatibility: null };
  if (premium && ent) { view.recoveryCode = recoveryCodeFor(r.id, env.recoverySecret); view.correctionsLeft = { pet: MAX_CORRECTIONS - r.pet_corrections, owner: MAX_CORRECTIONS - r.owner_corrections }; }
  if (!chart) return view;
  const dayGz = chart.day.ganzhi!;
  const day = LIBS.day.entries[dayGz];
  const match = r.species === 'dog' ? day.dogMatch : r.species === 'cat' ? day.catMatch : null;
  view.summary = { ganzhi: dayGz, archetypeTitle: (dayTitles.titles as Record<string, string>)[dayGz], summary: day.summary, personalityMatch: match, portrait: match ? portraitFor(r.species as 'dog' | 'cat', match) : null };
  view.pillars = {};
  for (const k of KEYS) {
    const p = chart[k];
    const free = k === 'day';
    const open = free || premium;
    const base: any = { ...PILLAR_INFO[k], status: p.status, premiumOnly: !free, locked: !open && p.status !== 'unavailable' };
    if (open && p.status === 'ok') base.entry = entryView(k, p.ganzhi!);
    if (open && p.status === 'uncertain') base.candidates = p.candidates!.map((g) => entryView(k, g));
    view.pillars[k] = base;
  }
  const e = r.owner_chart && r.compat_archetype ? compatLib.archetypes.find((x) => x.id === r.compat_archetype) : null;
  if (e) {
    // the percentage is Hachi's symbolic index (analysis.ts); selection_guidance and the archetype points never leave the server; the three paragraphs only when paid
    view.compatibility = { percent: r.compat_score, archetypeTitle: e.title, tagline: e.tagline, locked: !premium, placeholderToken: compatLib.placeholderToken,
      sections: premium ? { howPetSeesYou: e.how_pet_sees_you, whereYouMayClash: e.where_you_may_clash, relationshipAdvice: e.relationship_advice } : null };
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
  const ent = await env.store.getEntitlement(reading.id);
  return { reading, ent, premium: ent?.status === 'active' };
}
async function newSession(env: Env, readingId: string, now: string) {
  const token = randomBytes(32).toString('base64url');
  await env.store.putSession({ token_hash: sha(token), reading_id: readingId, created_at: now });
  return token;
}

/** Applies one verified payment event. Safe to call any number of times with the same event. */
export async function applyPaymentEvent(ev: PaymentEvent, env: Env): Promise<'duplicate' | 'ignored' | 'applied' | 'unknown-payment'> {
  if (ev.type === 'ignored') return 'ignored';
  if (!(await env.store.claimEvent(ev.id))) return 'duplicate';
  const now = (env.now?.() ?? new Date()).toISOString();
  const pay = (ev.providerSessionId && (await env.store.getPaymentBySession(ev.providerSessionId))) || (ev.paymentRef && (await env.store.getPaymentByRef(ev.paymentRef))) || null;
  if (!pay) return 'unknown-payment';
  if (ev.type === 'paid') {
    await env.store.putPayment({ ...pay, status: 'paid', provider_payment_ref: ev.paymentRef ?? pay.provider_payment_ref, updated_at: now });
    const existing = await env.store.getEntitlement(pay.reading_id);
    if (!existing || existing.status !== 'active') {
      await env.store.putEntitlement({ reading_id: pay.reading_id, status: 'active', payment_id: pay.id, recovery_hash: sha(normCode(recoveryCodeFor(pay.reading_id, env.recoverySecret))), granted_at: now, revoked_at: null });
    }
  } else if (ev.type === 'refunded') {
    await env.store.putPayment({ ...pay, status: 'refunded', updated_at: now });
    const ent = await env.store.getEntitlement(pay.reading_id);
    if (ent && ent.payment_id === pay.id) await env.store.putEntitlement({ ...ent, status: 'revoked', revoked_at: now });
  } else if (pay.status === 'pending') {
    await env.store.putPayment({ ...pay, status: ev.type, updated_at: now });
  }
  return 'applied';
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const sameOrigin = (url: string, origin: string) => { try { return new URL(url, origin).origin === origin; } catch { return false; } };

export async function handleApi(req: ApiRequest, env: Env): Promise<ApiResponse> {
  const now = env.now?.() ?? new Date();
  const iso = now.toISOString();
  const body = () => { try { return req.rawBody ? JSON.parse(req.rawBody) : {}; } catch { return null; } };
  const route = `${req.method} ${req.path}`;

  if (route === 'GET /api/health') return json(200, { ok: true, payments: env.payments.name, store: env.store.kind, libraryVersion: LIBRARY_VERSION, methodVersion: METHOD_VERSION });

  if (route === 'POST /api/session') {
    const reading: ReadingRow = { id: randomUUID(), species: 'dog', pet_name: '', owner_name: '', pet_chart: null, owner_chart: null, compat_archetype: null, compat_score: null, method_version: null, library_version: null, pet_corrections: 0, owner_corrections: 0, created_at: iso, updated_at: iso };
    await env.store.putReading(reading);
    return json(201, { token: await newSession(env, reading.id, iso) });
  }

  // ---- payment webhooks (no session; authenticated by signature)
  if (req.method === 'POST' && (req.path === '/api/webhooks/stripe' || req.path === '/api/webhooks/mock')) {
    const want = req.path.endsWith('stripe') ? 'stripe' : 'mock';
    if (env.payments.name !== want) return err(404, 'not_found', 'This payment provider is not active.');
    let ev: PaymentEvent;
    try { ev = env.payments.parseWebhook(req.rawBody, req.headers); } catch { return err(400, 'bad_signature', 'Signature check failed.'); }
    if (ev.type === 'paid' && ev.providerSessionId && env.payments.confirmPaid) {
      // do not trust the event's snapshot alone: ask the provider for the session as it stands now
      const pay = await env.store.getPaymentBySession(ev.providerSessionId);
      if (pay) {
        let ok: boolean;
        try { ok = await env.payments.confirmPaid(ev.providerSessionId, { paymentId: pay.id }); } catch { return err(502, 'provider_unreachable', 'Could not confirm the payment with the provider. It will be retried.'); }
        if (!ok) return json(200, { received: true, result: 'unconfirmed' });
      }
    }
    return json(200, { received: true, result: await applyPaymentEvent(ev, env) });
  }

  // ---- mock hosted checkout: only when the mock provider is active and mock payments are allowed
  if (req.path.startsWith('/api/mock-checkout')) {
    if (env.payments.name !== 'mock' || !env.allowMock) return err(404, 'not_found', 'Mock checkout is disabled.');
    const mock = env.payments as MockProvider;
    if (route === 'GET /api/mock-checkout') {
      const { session = '', success = '', cancel = '' } = req.query;
      if (!sameOrigin(success, req.origin) || !sameOrigin(cancel, req.origin)) return err(400, 'bad_request', 'Bad return address.');
      const btn = (outcome: string, label: string, cls = '') => `<form method="post" action="/api/mock-checkout/complete"><input type="hidden" name="session" value="${esc(session)}"><input type="hidden" name="success" value="${esc(success)}"><input type="hidden" name="cancel" value="${esc(cancel)}"><input type="hidden" name="outcome" value="${outcome}"><button class="${cls}">${label}</button></form>`;
      return { status: 200, html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mock checkout</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#eef0f6;font:16px/1.5 system-ui,sans-serif;color:#1d1f33}main{background:#fff;border-radius:16px;padding:28px;max-width:380px;width:calc(100% - 32px);box-shadow:0 10px 40px rgba(0,0,0,.08)}h1{font-size:20px;margin:0 0 4px}.tag{display:inline-block;background:#fff3cd;color:#664d03;border-radius:6px;padding:2px 8px;font-size:12px;font-weight:700;margin-bottom:12px}.price{font-size:32px;font-weight:700;margin:12px 0}button{width:100%;padding:12px;margin-top:10px;border-radius:10px;border:1px solid #c9cce0;background:#fff;font:inherit;cursor:pointer}button.pay{background:#4b3f8f;color:#fff;border-color:#4b3f8f;font-weight:700}p{color:#55597a;font-size:14px}</style></head><body><main><span class="tag">TEST MODE · MOCK PAYMENT PAGE</span><h1>${esc(PRODUCT.name)}</h1><p>${esc(PRODUCT.description)}</p><div class="price">$${(PRODUCT.amount / 100).toFixed(2)}</div><p>No money moves here. This page stands in for Stripe Checkout so the full flow can be tested.</p>${btn('paid', 'Pay (test)', 'pay')}${btn('delayed', 'Pay, confirm after 4 seconds')}${btn('failed', 'Simulate a failed payment')}${btn('cancel', 'Cancel and go back')}</main></body></html>` };
    }
    if (route === 'POST /api/mock-checkout/complete') {
      const f = Object.fromEntries(new URLSearchParams(req.rawBody));
      if (!sameOrigin(f.success ?? '', req.origin) || !sameOrigin(f.cancel ?? '', req.origin)) return err(400, 'bad_request', 'Bad return address.');
      const deliver = async (type: PaymentEvent['type']) => { const e = mock.event(type, f.session); await handleApi({ ...req, method: 'POST', path: '/api/webhooks/mock', rawBody: e.body, headers: e.headers }, env); };
      if (f.outcome === 'paid') await deliver('paid');
      else if (f.outcome === 'delayed') (env.delay ?? ((fn, ms) => setTimeout(fn, ms)))(() => void deliver('paid'), 4000);
      else if (f.outcome === 'failed') await deliver('failed');
      else await deliver('expired');
      const paidish = f.outcome === 'paid' || f.outcome === 'delayed';
      return { status: 303, headers: { Location: paidish ? f.success : f.cancel + (f.outcome === 'failed' ? '&reason=failed' : '') } };
    }
    if (route === 'POST /api/mock-checkout/refund') {
      const b = body(); const e = mock.event('refunded', String(b?.session ?? ''));
      return handleApi({ ...req, path: '/api/webhooks/mock', rawBody: e.body, headers: e.headers }, env);
    }
    return err(404, 'not_found', 'Not found.');
  }

  if (route === 'POST /api/restore') {
    if (limited('restore:' + (req.ip ?? 'unknown'), 8, 10 * 60000, now.getTime())) return err(429, 'slow_down', 'Too many attempts. Try again in a few minutes.');
    const code = normCode(String(body()?.code ?? ''));
    if (code.length !== 16) return err(400, 'bad_code', 'That does not look like a recovery code.');
    const ent = await env.store.getEntitlementByRecoveryHash(sha(code));
    if (!ent || ent.status !== 'active') return err(404, 'not_found', 'No active purchase matches that code.');
    return json(200, { token: await newSession(env, ent.reading_id, iso) });
  }

  // ---- everything below needs an anonymous session
  const s = await auth(req, env);
  if (!s) return err(401, 'no_session', 'Start a reading first.');
  const { reading, ent, premium } = s;

  if (route === 'GET /api/reading') return json(200, readingView(reading, premium, ent, env));

  if (route === 'PUT /api/reading') {
    const b = body();
    if (!b || !validChart(b.chart) || !['dog', 'cat', 'other'].includes(b.species)) return err(400, 'bad_request', 'That chart could not be read.');
    const chart = slim(b.chart);
    const changed = !sameChart(reading.pet_chart, chart);
    if (premium && changed && reading.pet_chart) {
      if (reading.pet_corrections >= MAX_CORRECTIONS) return err(409, 'corrections_used', 'This purchased reading has used its birth-detail corrections. Contact support to change it again.');
      reading.pet_corrections += 1;
    }
    reading.species = b.species; reading.pet_name = cleanName(b.petName); reading.pet_chart = chart; reading.updated_at = iso; reading.library_version = LIBRARY_VERSION;
    if (changed && reading.owner_chart) { const a = analyze(pillarsOf(reading.owner_chart), pillarsOf(chart)); reading.compat_archetype = selectArchetype(a).id; reading.compat_score = a.score; reading.method_version = METHOD_VERSION; }
    await env.store.putReading(reading);
    return json(200, readingView(reading, premium, ent, env));
  }

  if (route === 'PUT /api/compatibility') {
    const b = body();
    if (!reading.pet_chart) return err(409, 'no_reading', 'Create the pet reading first.');
    if (!b || !validChart(b.ownerChart)) return err(400, 'bad_request', 'That chart could not be read.');
    const chart = slim(b.ownerChart);
    const changed = !sameChart(reading.owner_chart, chart);
    if (premium && changed && reading.owner_chart) {
      if (reading.owner_corrections >= MAX_CORRECTIONS) return err(409, 'corrections_used', 'This purchase covers one owner and pet pairing, and its corrections are used. Contact support to change it again.');
      reading.owner_corrections += 1;
    }
    const a = analyze(pillarsOf(chart), pillarsOf(reading.pet_chart));
    Object.assign(reading, { owner_chart: chart, owner_name: cleanName(b.ownerName), compat_archetype: selectArchetype(a).id, compat_score: a.score, method_version: METHOD_VERSION, library_version: LIBRARY_VERSION, updated_at: iso });
    await env.store.putReading(reading);
    return json(200, readingView(reading, premium, ent, env));
  }

  if (route === 'POST /api/checkout') {
    if (premium) return err(409, 'already_unlocked', 'This reading is already unlocked.');
    if (!reading.pet_chart) return err(409, 'no_reading', 'Create the pet reading first.');
    const back = body()?.returnPath === '/bond/result' ? '/bond/result' : '/reading';
    const paymentId = randomUUID();
    const out = await env.payments.createCheckout({ readingId: reading.id, paymentId, successUrl: `${req.origin}${back}?checkout=success`, cancelUrl: `${req.origin}${back}?checkout=cancelled` });
    await env.store.putPayment({ id: paymentId, reading_id: reading.id, provider: env.payments.name, provider_session_id: out.providerSessionId, provider_payment_ref: null, status: 'pending', amount: PRODUCT.amount, currency: PRODUCT.currency, created_at: iso, updated_at: iso });
    return json(200, { url: out.url, provider: env.payments.name });
  }

  return err(404, 'not_found', 'Not found.');
}
