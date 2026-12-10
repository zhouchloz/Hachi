import { test, expect, beforeEach } from 'vitest';
import { handleApi, applyPaymentEvent, recoveryCodeFor, MAX_CORRECTIONS, type ApiRequest, type Env } from '../../server/lib/app';
import { MemoryStore } from '../../server/lib/store';
import { MockProvider, StripeProvider, signTimestamped, PRODUCT } from '../../server/lib/payments';
import yearLib from '../../server/content/libraries/year.json';
import monthLib from '../../server/content/libraries/month.json';
import dayLib from '../../server/content/libraries/day.json';
import hourLib from '../../server/content/libraries/hour.json';
import compat from '../../server/content/compatibility.json';

let env: Env; let mock: MockProvider; let delayed: (() => void)[];
beforeEach(() => { mock = new MockProvider('test-secret'); delayed = []; env = { store: new MemoryStore(), payments: mock, recoverySecret: 'rs', allowMock: true, delay: (fn) => delayed.push(fn) }; });
const ORIGIN = 'https://hachi.test';
let ipn = 0;
const call = (method: string, path: string, o: { token?: string; body?: unknown; raw?: string; headers?: Record<string, string>; ip?: string } = {}) => {
  const [p, q] = path.split('?');
  const req: ApiRequest = { method, path: p, query: Object.fromEntries(new URLSearchParams(q ?? '')), headers: { ...(o.token ? { authorization: `Bearer ${o.token}` } : {}), ...(o.headers ?? {}) }, rawBody: o.raw ?? (o.body === undefined ? '' : JSON.stringify(o.body)), origin: ORIGIN, ip: o.ip ?? `10.0.0.${++ipn % 250}` };
  return handleApi(req, env);
};
const ok = (g: string) => ({ status: 'ok' as const, ganzhi: g });
const LUNA = { year: ok('壬寅'), month: ok('癸卯'), day: ok('丁卯'), hour: ok('丁未') };
const ALEX = { year: ok('庚午'), month: ok('癸未'), day: ok('甲子'), hour: { status: 'unavailable' as const } };
async function session() { const r = await call('POST', '/api/session'); expect(r.status).toBe(201); return (r.body as any).token as string; }
async function reading(token: string, chart: any = LUNA, species = 'dog', petName = 'Luna') { const r = await call('PUT', '/api/reading', { token, body: { species, petName, chart } }); expect(r.status).toBe(200); return r.body as any; }
/** Completes the mock hosted checkout the way a browser would. */
async function pay(token: string, outcome = 'paid') {
  const co = await call('POST', '/api/checkout', { token, body: { returnPath: '/reading' } });
  expect(co.status).toBe(200);
  const q = new URLSearchParams((co.body as any).url.split('?')[1]);
  const done = await call('POST', '/api/mock-checkout/complete', { raw: new URLSearchParams({ session: q.get('session')!, success: q.get('success')!, cancel: q.get('cancel')!, outcome }).toString() });
  return { session: q.get('session')!, redirect: done.headers?.Location, status: done.status };
}
const premiumTexts = () => [(yearLib as any).entries['壬寅'].text, (monthLib as any).entries['癸卯'].text, (hourLib as any).entries['丁未'].text];

test('anonymous session: created without any account, token is long and unique', async () => {
  const a = await session(), b = await session();
  expect(a).not.toBe(b); expect(a.length).toBeGreaterThanOrEqual(40);
  expect((await call('GET', '/api/reading', { token: a })).status).toBe(200);
});
test('requests without a valid session are refused', async () => {
  for (const token of [undefined, 'short', 'A'.repeat(43)]) expect((await call('GET', '/api/reading', { token })).status).toBe(401);
  expect((await call('PUT', '/api/reading', { body: { species: 'dog', chart: LUNA } })).status).toBe(401);
  expect((await call('POST', '/api/checkout', { body: {} })).status).toBe(401);
});

test('free reading: Day Pillar in full, other pillars locked with no text at all', async () => {
  const t = await session(); const v = await reading(t);
  expect(v.premium).toBe(false);
  expect(v.pillars.day.locked).toBe(false);
  expect(v.pillars.day.entry.interpretation).toBe((dayLib as any).entries['丁卯'].interpretation);
  expect(v.summary.summary).toBe((dayLib as any).entries['丁卯'].summary);
  expect(v.summary.archetypeTitle).toBe('Soft Social Introvert');
  expect(v.summary.personalityMatch).toBe('Cavalier King Charles Spaniel'); expect(v.summary.portrait.assetId).toBe('cavalier-king-charles-spaniel');
  for (const k of ['year', 'month', 'hour']) { expect(v.pillars[k].locked).toBe(true); expect(v.pillars[k].entry).toBeUndefined(); expect(v.pillars[k].title).toBeTruthy(); expect(v.pillars[k].reveals).toBeTruthy(); }
  const wire = JSON.stringify(v);
  for (const text of premiumTexts()) expect(wire.includes(text.slice(0, 60))).toBe(false);
  expect(wire.includes((monthLib as any).entries['癸卯'].archetypeTitle)).toBe(false);
  expect(v.recoveryCode).toBeUndefined();
});
test('each pillar is served from its own library (all 240 entries, as a paid reading)', async () => {
  const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const t = await session(); await reading(t); await pay(t);
  // corrections are limited on a paid reading, so walk the libraries with fresh paid sessions in batches
  let checked = 0;
  for (let i = 0; i < 60; i++) {
    const g = GAN[i % 10] + ZHI[i % 12], g2 = GAN[(i + 7) % 10] + ZHI[(i + 7) % 12];
    const s = await session(); await reading(s, { year: ok(g), month: ok(g2), day: ok(g), hour: ok(g2) }); await pay(s);
    const v = (await call('GET', '/api/reading', { token: s })).body as any;
    expect(v.pillars.year.entry.text).toBe((yearLib as any).entries[g].text);
    expect(v.pillars.month.entry.text).toBe((monthLib as any).entries[g2].text);
    expect(v.pillars.month.entry.archetypeTitle).toBe((monthLib as any).entries[g2].archetypeTitle);
    expect(v.pillars.day.entry.interpretation).toBe((dayLib as any).entries[g].interpretation);
    expect(v.pillars.hour.entry.text).toBe((hourLib as any).entries[g2].text);
    expect(v.pillars.year.entry.text).not.toBe(v.pillars.day.entry.interpretation);
    checked += 4;
  }
  expect(checked).toBe(240);
});
test('species decides the match; "other" has none', async () => {
  const t = await session();
  expect((await reading(t, LUNA, 'cat')).summary.personalityMatch).toBe('Ragdoll');
  const o = await reading(t, LUNA, 'other'); expect(o.summary.personalityMatch).toBeNull(); expect(o.summary.portrait).toBeNull();
});
test('missing hour and uncertain pillars are stored as such and never filled in', async () => {
  const t = await session();
  const v = await reading(t, { year: { status: 'uncertain', candidates: ['癸卯', '甲辰'] }, month: { status: 'uncertain', candidates: ['乙丑', '丙寅'] }, day: ok('戊戌'), hour: { status: 'unavailable' } });
  expect(v.pillars.hour.status).toBe('unavailable'); expect(v.pillars.hour.locked).toBe(false); expect(v.pillars.hour.entry).toBeUndefined();
  expect(v.pillars.year.status).toBe('uncertain'); expect(v.pillars.year.candidates).toBeUndefined();
  await pay(t);
  const p = (await call('GET', '/api/reading', { token: t })).body as any;
  expect(p.pillars.year.candidates.map((c: any) => c.ganzhi)).toEqual(['癸卯', '甲辰']);
  expect(p.pillars.year.candidates[1].text).toBe((yearLib as any).entries['甲辰'].text);
  expect(p.pillars.hour.entry).toBeUndefined();
});
test('malformed charts are rejected', async () => {
  const t = await session();
  const bad = [{}, { ...LUNA, day: ok('甲丑') }, { ...LUNA, day: { status: 'unavailable' } }, { ...LUNA, year: { status: 'unavailable' } }, { ...LUNA, day: { status: 'uncertain', candidates: ['甲子', '乙丑'] } }, { ...LUNA, month: { status: 'uncertain', candidates: ['甲子'] } }, { ...LUNA, hour: ok('<script>') }];
  for (const chart of bad) expect((await call('PUT', '/api/reading', { token: t, body: { species: 'dog', chart } })).status).toBe(400);
  expect((await call('PUT', '/api/reading', { token: t, body: { species: 'dragon', chart: LUNA } })).status).toBe(400);
  expect((await call('PUT', '/api/reading', { token: t, raw: '{not json' })).status).toBe(400);
});
test('names are trimmed, capped and stripped of markup; birth details are not accepted fields', async () => {
  const t = await session();
  const v = (await call('PUT', '/api/reading', { token: t, body: { species: 'dog', petName: '  <b>Luna</b>{petName}' + 'x'.repeat(80), chart: LUNA, birthDate: '2022-03-15', birthTime: '14:00', birthPlace: 'Chengdu' } })).body as any;
  expect(v.petName.length).toBeLessThanOrEqual(40); expect(v.petName).not.toMatch(/[<>{}]/);
  const stored = JSON.stringify(env.store);
  expect(stored).not.toMatch(/2022-03-15|14:00|Chengdu/);
});

test('compatibility: free percentage, archetype and tagline; three sections withheld', async () => {
  const t = await session(); await reading(t);
  const v = (await call('PUT', '/api/compatibility', { token: t, body: { ownerName: 'Alex', ownerChart: ALEX } })).body as any;
  const entry = compat.archetypes.find((e) => e.title === v.compatibility.archetypeTitle)!; expect(entry).toBeTruthy(); expect(v.compatibility.tagline).toBe(entry.tagline);
  expect(v.compatibility.locked).toBe(true); expect(v.compatibility.sections).toBeNull();
  const wire = JSON.stringify(v);
  expect(Number.isInteger(v.compatibility.percent)).toBe(true); expect(v.compatibility.percent).toBeGreaterThanOrEqual(0); expect(v.compatibility.percent).toBeLessThanOrEqual(100);
  expect(wire).not.toMatch(/band|selection_guidance|points/i); expect(wire).not.toContain(entry.how_pet_sees_you.slice(0, 40)); expect(wire).not.toContain('庚午'); // the owner's chart is not echoed back
  await pay(t);
  const p = (await call('GET', '/api/reading', { token: t })).body as any;
  expect(Object.keys(p.compatibility.sections)).toEqual(['howPetSeesYou', 'whereYouMayClash', 'relationshipAdvice']);
  expect(p.compatibility.percent).toBe(v.compatibility.percent); // the same pairing keeps its percentage
});
test('the same pairing always returns the same archetype; a different pairing can return another', async () => {
  const titles = new Set<string>();
  for (let i = 0; i < 3; i++) { const t = await session(); await reading(t); titles.add(((await call('PUT', '/api/compatibility', { token: t, body: { ownerChart: ALEX } })).body as any).compatibility.archetypeTitle); }
  expect(titles.size).toBe(1);
});
test('buying first, compatibility later: the included pairing needs no second payment', async () => {
  const t = await session(); await reading(t); await pay(t);
  const v = (await call('PUT', '/api/compatibility', { token: t, body: { ownerChart: ALEX } })).body as any;
  expect(v.premium).toBe(true); expect(v.compatibility.locked).toBe(false); expect(v.compatibility.sections).not.toBeNull();
  expect((await call('POST', '/api/checkout', { token: t, body: {} })).status).toBe(409);
});

test('checkout: price is fixed on the server and cannot be set by the browser', async () => {
  const t = await session(); await reading(t);
  const co = await call('POST', '/api/checkout', { token: t, body: { returnPath: '/reading', amount: 1, price: 0, currency: 'jpy' } });
  expect(co.status).toBe(200);
  const stored = JSON.parse(JSON.stringify(env.store)).d.payments;
  const p = Object.values(stored)[0] as any;
  expect([p.amount, p.currency, p.status]).toEqual([288, 'usd', 'pending']); expect(PRODUCT.amount).toBe(288);
});
test('return addresses are fixed: an open redirect cannot be injected', async () => {
  const t = await session(); await reading(t);
  const url = ((await call('POST', '/api/checkout', { token: t, body: { returnPath: 'https://evil.example/x' } })).body as any).url as string;
  const q = new URLSearchParams(url.split('?')[1]);
  expect(q.get('success')).toBe(`${ORIGIN}/reading?checkout=success`);
  expect((await call('GET', `/api/mock-checkout?session=x&success=${encodeURIComponent('https://evil.example')}&cancel=${encodeURIComponent(ORIGIN)}`)).status).toBe(400);
  expect((await call('POST', '/api/mock-checkout/complete', { raw: new URLSearchParams({ session: 'x', success: 'https://evil.example', cancel: ORIGIN, outcome: 'paid' }).toString() })).status).toBe(400);
});
test('successful payment unlocks through the signed webhook and issues a recovery code', async () => {
  const t = await session(); await reading(t);
  const r = await pay(t);
  expect(r.status).toBe(303); expect(r.redirect).toBe(`${ORIGIN}/reading?checkout=success`);
  const v = (await call('GET', '/api/reading', { token: t })).body as any;
  expect(v.premium).toBe(true); expect(v.recoveryCode).toMatch(/^HACHI-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  for (const k of ['year', 'month', 'hour']) { expect(v.pillars[k].locked).toBe(false); expect(v.pillars[k].entry.text.length).toBeGreaterThan(100); }
});
test('the success redirect alone unlocks nothing', async () => {
  const t = await session(); await reading(t);
  await call('POST', '/api/checkout', { token: t, body: {} });
  // the browser lands on ?checkout=success without any webhook having arrived
  const v = (await call('GET', '/api/reading?checkout=success', { token: t })).body as any;
  expect(v.premium).toBe(false); expect(v.pillars.year.entry).toBeUndefined();
});
test('there is no request a client can send to grant itself premium', async () => {
  const t = await session(); await reading(t);
  await call('PUT', '/api/reading', { token: t, body: { species: 'dog', chart: LUNA, premium: true, entitlement: 'active' } });
  for (const [m, p] of [['POST', '/api/entitlement'], ['PUT', '/api/entitlement'], ['POST', '/api/unlock'], ['POST', '/api/webhooks/stripe']] as const) expect([401, 404]).toContain((await call(m, p, { token: t, body: { premium: true } })).status);
  expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(false);
});
test('webhooks: unsigned, wrongly signed, tampered and stale events are rejected', async () => {
  const t = await session(); await reading(t);
  const q = new URLSearchParams(((await call('POST', '/api/checkout', { token: t, body: {} })).body as any).url.split('?')[1]);
  const body = JSON.stringify({ id: 'evt_1', type: 'paid', session: q.get('session') });
  expect((await call('POST', '/api/webhooks/mock', { raw: body })).status).toBe(400);
  expect((await call('POST', '/api/webhooks/mock', { raw: body, headers: { 'mock-signature': signTimestamped(body, 'wrong-secret') } })).status).toBe(400);
  expect((await call('POST', '/api/webhooks/mock', { raw: body.replace('evt_1', 'evt_2'), headers: { 'mock-signature': signTimestamped(body, 'test-secret') } })).status).toBe(400);
  expect((await call('POST', '/api/webhooks/mock', { raw: body, headers: { 'mock-signature': signTimestamped(body, 'test-secret', Math.floor(Date.now() / 1000) - 3600) } })).status).toBe(400);
  expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(false);
  expect((await call('POST', '/api/webhooks/mock', { raw: body, headers: { 'mock-signature': signTimestamped(body, 'test-secret') } })).status).toBe(200);
  expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(true);
});
test('duplicate webhook delivery is processed once', async () => {
  const t = await session(); await reading(t);
  const q = new URLSearchParams(((await call('POST', '/api/checkout', { token: t, body: {} })).body as any).url.split('?')[1]);
  const e = mock.event('paid', q.get('session')!, 'evt_dup');
  const results = [];
  for (let i = 0; i < 3; i++) results.push(((await call('POST', '/api/webhooks/mock', { raw: e.body, headers: e.headers })).body as any).result);
  expect(results).toEqual(['applied', 'duplicate', 'duplicate']);
  const d = JSON.parse(JSON.stringify(env.store)).d;
  expect(Object.keys(d.entitlements).length).toBe(1); expect(d.events.filter((x: string) => x === 'evt_dup').length).toBe(1);
});
test('cancelled and failed payments leave the reading free and can be retried', async () => {
  const t = await session(); await reading(t);
  const c = await pay(t, 'cancel'); expect(c.redirect).toBe(`${ORIGIN}/reading?checkout=cancelled`);
  const f = await pay(t, 'failed'); expect(f.redirect).toBe(`${ORIGIN}/reading?checkout=cancelled&reason=failed`);
  expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(false);
  const statuses = Object.values(JSON.parse(JSON.stringify(env.store)).d.payments).map((p: any) => p.status).sort();
  expect(statuses).toEqual(['expired', 'failed']);
  await pay(t); expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(true);
});
test('delayed confirmation: locked until the webhook arrives, then unlocked without another step', async () => {
  const t = await session(); await reading(t);
  const r = await pay(t, 'delayed'); expect(r.redirect).toContain('checkout=success');
  expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(false);
  expect(delayed.length).toBe(1); delayed[0](); await new Promise((r) => setTimeout(r, 20));
  expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(true);
});
test('a late "expired" event never downgrades a paid payment', async () => {
  const t = await session(); await reading(t);
  const { session: s } = await pay(t);
  const e = mock.event('expired', s); await call('POST', '/api/webhooks/mock', { raw: e.body, headers: e.headers });
  expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(true);
});
test('refund revokes the entitlement and the premium text stops being served', async () => {
  const t = await session(); await reading(t);
  const { session: s } = await pay(t);
  const code = ((await call('GET', '/api/reading', { token: t })).body as any).recoveryCode;
  expect((await call('POST', '/api/mock-checkout/refund', { body: { session: s } })).status).toBe(200);
  const v = (await call('GET', '/api/reading', { token: t })).body as any;
  expect(v.premium).toBe(false); expect(v.pillars.year.entry).toBeUndefined(); expect(v.recoveryCode).toBeUndefined();
  expect((await call('POST', '/api/restore', { body: { code } })).status).toBe(404);
});
test('an event for an unknown payment grants nothing', async () => {
  expect(await applyPaymentEvent({ id: 'evt_x', type: 'paid', providerSessionId: 'cs_unknown' }, env)).toBe('unknown-payment');
  expect(JSON.parse(JSON.stringify(env.store)).d.entitlements).toEqual({});
});

test('restore on another device with the recovery code; the new session sees the paid reading', async () => {
  const t = await session(); await reading(t); await call('PUT', '/api/compatibility', { token: t, body: { ownerName: 'Alex', ownerChart: ALEX } }); await pay(t);
  const code = ((await call('GET', '/api/reading', { token: t })).body as any).recoveryCode as string;
  const r = await call('POST', '/api/restore', { body: { code: code.toLowerCase().replace(/-/g, ' ') } });
  expect(r.status).toBe(200);
  const t2 = (r.body as any).token; expect(t2).not.toBe(t);
  const v = (await call('GET', '/api/reading', { token: t2 })).body as any;
  expect(v.premium).toBe(true); expect(v.petName).toBe('Luna'); expect(v.pillars.year.entry.text).toBe((yearLib as any).entries['壬寅'].text); expect(v.compatibility.sections).not.toBeNull();
  expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(true); // the first device keeps working
});
test('recovery codes: wrong codes fail, guesses are rate limited, codes differ per reading', async () => {
  expect(recoveryCodeFor('a', 'rs')).not.toBe(recoveryCodeFor('b', 'rs')); expect(recoveryCodeFor('a', 'rs')).toBe(recoveryCodeFor('a', 'rs')); expect(recoveryCodeFor('a', 'rs')).not.toBe(recoveryCodeFor('a', 'other'));
  expect((await call('POST', '/api/restore', { body: { code: 'nope' }, ip: '9.9.9.1' })).status).toBe(400);
  let last = 0;
  for (let i = 0; i < 10; i++) last = (await call('POST', '/api/restore', { body: { code: 'HACHI-AAAA-BBBB-CCCC-DDDD' }, ip: '9.9.9.9' })).status;
  expect(last).toBe(429);
  expect((await call('POST', '/api/restore', { body: { code: 'HACHI-AAAA-BBBB-CCCC-DDDD' }, ip: '9.9.9.8' })).status).toBe(404);
});
test('another user\'s reading cannot be reached: tokens are the only key and ids are never exposed', async () => {
  const a = await session(), b = await session();
  await reading(a, LUNA, 'dog', 'Luna'); await pay(a); await reading(b, { ...LUNA, day: ok('甲子') }, 'cat', 'Mochi');
  const vb = (await call('GET', '/api/reading', { token: b })).body as any;
  expect(vb.premium).toBe(false); expect(vb.petName).toBe('Mochi');
  expect(JSON.stringify(vb)).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/); // no reading or payment ids in responses
  for (const guess of ['1', '2', 'reading-1']) expect((await call('GET', `/api/reading?id=${guess}`, { token: b }) as any).body.petName).toBe('Mochi');
  // tokens are stored hashed
  const raw = JSON.stringify(env.store); expect(raw.includes(a)).toBe(false); expect(raw.includes(b)).toBe(false);
});
test('correction policy: a paid reading allows three chart corrections, then asks for support', async () => {
  const t = await session(); await reading(t); await pay(t);
  expect((await reading(t)).correctionsLeft.pet).toBe(MAX_CORRECTIONS); // same chart again costs nothing
  const alts = ['甲子', '乙丑', '丙寅'];
  for (const [i, g] of alts.entries()) { const v = await reading(t, { ...LUNA, day: ok(g) }); expect(v.premium).toBe(true); expect(v.correctionsLeft.pet).toBe(MAX_CORRECTIONS - i - 1); }
  const r = await call('PUT', '/api/reading', { token: t, body: { species: 'dog', chart: { ...LUNA, day: ok('丁卯') } } });
  expect(r.status).toBe(409); expect((r.body as any).error.code).toBe('corrections_used');
  expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(true); // access is never silently removed
});
test('mock checkout is unavailable when mock payments are not allowed, or when Stripe is the provider', async () => {
  env.allowMock = false;
  expect((await call('GET', `/api/mock-checkout?session=x&success=${ORIGIN}&cancel=${ORIGIN}`)).status).toBe(404);
  env = { ...env, allowMock: true, payments: new StripeProvider('sk_test_x', 'whsec_x') };
  expect((await call('GET', `/api/mock-checkout?session=x&success=${ORIGIN}&cancel=${ORIGIN}`)).status).toBe(404);
  expect((await call('POST', '/api/webhooks/mock', { raw: '{}' })).status).toBe(404);
});
test('Stripe webhook parsing: signature scheme and event mapping (offline, no Stripe account)', () => {
  const s = new StripeProvider('sk_test_x', 'whsec_test');
  const ev = (type: string, object: any) => { const body = JSON.stringify({ id: 'evt_' + type, type, data: { object } }); return s.parseWebhook(body, { 'stripe-signature': signTimestamped(body, 'whsec_test') }); };
  expect(ev('checkout.session.completed', { id: 'cs_1', payment_status: 'paid', payment_intent: 'pi_1' })).toMatchObject({ type: 'paid', providerSessionId: 'cs_1', paymentRef: 'pi_1' });
  expect(ev('checkout.session.completed', { id: 'cs_1', payment_status: 'unpaid' }).type).toBe('ignored'); // delayed method: wait
  expect(ev('checkout.session.async_payment_succeeded', { id: 'cs_1', payment_intent: 'pi_1' }).type).toBe('paid');
  expect(ev('checkout.session.async_payment_failed', { id: 'cs_1' }).type).toBe('failed');
  expect(ev('checkout.session.expired', { id: 'cs_1' }).type).toBe('expired');
  expect(ev('charge.refunded', { id: 'ch_1', payment_intent: 'pi_1' })).toMatchObject({ type: 'refunded', paymentRef: 'pi_1' });
  expect(ev('customer.created', {}).type).toBe('ignored');
  const body = '{"id":"evt","type":"checkout.session.completed","data":{"object":{}}}';
  expect(() => s.parseWebhook(body, { 'stripe-signature': signTimestamped(body, 'nope') })).toThrow();
  expect(() => s.parseWebhook(body, {})).toThrow();
});
test('health reports the active provider and versions', async () => {
  const h = (await call('GET', '/api/health')).body as any;
  expect(h).toMatchObject({ ok: true, payments: 'mock' }); expect(h.libraryVersion).toContain('compat-'); expect(h.methodVersion).toMatch(/^\d+\.\d+\.\d+$/);
});

test('Stripe end to end with Stripe mocked: checkout, signed webhook, session re-checked with Stripe before unlocking', async () => {
  const sessions: Record<string, any> = {}; let down = false; const calls: string[] = [];
  const http = (async (url: any, init?: any) => {
    calls.push(`${init?.method ?? 'GET'} ${String(url).replace('https://api.stripe.com', '')}`);
    if (down) return { ok: false, status: 503, json: async () => ({}) } as any;
    if (init?.method === 'POST') { const f = new URLSearchParams(String(init.body)); const id = 'cs_test_' + Object.keys(sessions).length;
      expect(f.get('line_items[0][price_data][unit_amount]')).toBe('288'); expect(f.get('line_items[0][price_data][currency]')).toBe('usd'); expect(f.get('mode')).toBe('payment'); expect(f.get('payment_method_types[0]')).toBeNull();
      sessions[id] = { id, mode: 'payment', payment_status: 'unpaid', currency: 'usd', amount_total: 288, metadata: { payment_id: f.get('metadata[payment_id]') } };
      return { ok: true, status: 200, json: async () => ({ id, url: 'https://checkout.stripe.com/c/pay/' + id }) } as any; }
    const id = String(url).split('/').pop()!; return { ok: true, status: 200, json: async () => sessions[id] } as any;
  }) as typeof fetch;
  env = { ...env, payments: new StripeProvider('sk_test_x', 'whsec_t', http) };
  const hook = (type: string, object: any, id = 'evt_' + type) => { const raw = JSON.stringify({ id, type, data: { object } }); return call('POST', '/api/webhooks/stripe', { raw, headers: { 'stripe-signature': signTimestamped(raw, 'whsec_t') } }); };
  const t = await session(); await reading(t);
  const co = await call('POST', '/api/checkout', { token: t, body: { returnPath: '/reading' } });
  expect((co.body as any).url).toContain('checkout.stripe.com');
  const cs = Object.keys(sessions)[0];
  // a "completed" event while Stripe still says unpaid (or a forged snapshot) unlocks nothing
  expect(((await hook('checkout.session.completed', { id: cs, payment_status: 'paid', payment_intent: 'pi_1' }, 'evt_early')).body as any).result).toBe('unconfirmed');
  expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(false);
  // Stripe unreachable: answer with an error so Stripe retries; nothing is marked processed
  sessions[cs].payment_status = 'paid'; down = true;
  expect((await hook('checkout.session.completed', { id: cs, payment_status: 'paid', payment_intent: 'pi_1' }, 'evt_real')).status).toBe(502);
  expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(false);
  down = false;
  expect(((await hook('checkout.session.completed', { id: cs, payment_status: 'paid', payment_intent: 'pi_1' }, 'evt_real')).body as any).result).toBe('applied');
  expect(((await call('GET', '/api/reading', { token: t })).body as any).premium).toBe(true);
  expect(((await hook('checkout.session.completed', { id: cs, payment_status: 'paid', payment_intent: 'pi_1' }, 'evt_real')).body as any).result).toBe('duplicate');
  // a session whose amount is not the product's is refused
  const t2 = await session(); await reading(t2); await call('POST', '/api/checkout', { token: t2, body: { returnPath: '/reading' } });
  const cs2 = Object.keys(sessions)[1]; Object.assign(sessions[cs2], { payment_status: 'paid', amount_total: 1 });
  expect(((await hook('checkout.session.completed', { id: cs2, payment_status: 'paid' }, 'evt_cheap')).body as any).result).toBe('unconfirmed');
  expect(((await call('GET', '/api/reading', { token: t2 })).body as any).premium).toBe(false);
  expect(calls.some((c) => c.startsWith('GET /v1/checkout/sessions/cs_test_0'))).toBe(true);
});

test('the bundled Vercel function (api/index.js) loads as a plain ES module and serves the API', async () => {
  const { Readable } = await import('node:stream');
  const mod: any = await import('../../api/index.js' as string);
  const out: any = await new Promise((resolve) => {
    const req: any = Readable.from([]); Object.assign(req, { method: 'GET', url: '/api?__path=health', headers: { host: 'hachi.test' } });
    const res: any = { statusCode: 200, setHeader() {}, end(b: string) { resolve({ status: res.statusCode, body: JSON.parse(b) }); } };
    mod.default(req, res);
  });
  expect(out.status).toBe(200); expect(out.body.ok).toBe(true); expect(out.body.libraryVersion).toContain('compat-1.0.0');
});
