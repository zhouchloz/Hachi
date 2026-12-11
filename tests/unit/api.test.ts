import { test, expect, beforeEach } from 'vitest';
import { handleApi, type ApiRequest, type Env } from '../../server/lib/app';
import { MemoryStore } from '../../server/lib/store';
import yearLib from '../../server/content/libraries/year.json';
import monthLib from '../../server/content/libraries/month.json';
import dayLib from '../../server/content/libraries/day.json';
import hourLib from '../../server/content/libraries/hour.json';
import compat from '../../server/content/compatibility.json';

// The whole reading is free: there are no payments, locks or recovery codes.
let env: Env;
beforeEach(() => { env = { store: new MemoryStore() }; });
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

test('anonymous session: created without any account, token is long and unique', async () => {
  const a = await session(), b = await session();
  expect(a).not.toBe(b); expect(a.length).toBeGreaterThanOrEqual(40);
  expect((await call('GET', '/api/reading', { token: a })).status).toBe(200);
});
test('requests without a valid session are refused', async () => {
  for (const token of [undefined, 'short', 'A'.repeat(43)]) expect((await call('GET', '/api/reading', { token })).status).toBe(401);
  expect((await call('PUT', '/api/reading', { body: { species: 'dog', chart: LUNA } })).status).toBe(401);
});

test('the reading is complete and free: all four pillars come back in full, with nothing locked', async () => {
  const t = await session(); const v = await reading(t);
  expect(v.pillars.day.entry.interpretation).toBe((dayLib as any).entries['丁卯'].interpretation);
  expect(v.pillars.year.entry.text).toBe((yearLib as any).entries['壬寅'].text);
  expect(v.pillars.month.entry.text).toBe((monthLib as any).entries['癸卯'].text);
  expect(v.pillars.hour.entry.text).toBe((hourLib as any).entries['丁未'].text);
  expect(v.summary.summary).toBe((dayLib as any).entries['丁卯'].summary);
  expect(v.summary.archetypeTitle).toBe('Soft Social Introvert');
  expect(v.summary.personalityMatch).toBe('Cavalier King Charles Spaniel'); expect(v.summary.portrait.assetId).toBe('cavalier-king-charles-spaniel');
  const wire = JSON.stringify(v);
  expect(wire).not.toMatch(/locked|premium|recoveryCode|price|2\.88/i);
});
test('each pillar is served from its own library (all 240 entries)', async () => {
  const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const t = await session(); let checked = 0;
  for (let i = 0; i < 60; i++) {
    const g = GAN[i % 10] + ZHI[i % 12], g2 = GAN[(i + 7) % 10] + ZHI[(i + 7) % 12];
    const v = await reading(t, { year: ok(g), month: ok(g2), day: ok(g), hour: ok(g2) });   // the same reading can be corrected any number of times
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
test('uncertain pillars return both candidate readings; a missing hour is never filled in', async () => {
  const t = await session();
  const v = await reading(t, { year: { status: 'uncertain', candidates: ['癸卯', '甲辰'] }, month: { status: 'uncertain', candidates: ['乙丑', '丙寅'] }, day: ok('戊戌'), hour: { status: 'unavailable' } });
  expect(v.pillars.hour.status).toBe('unavailable'); expect(v.pillars.hour.entry).toBeUndefined();
  expect(v.pillars.year.candidates.map((c: any) => c.ganzhi)).toEqual(['癸卯', '甲辰']);
  expect(v.pillars.year.candidates[1].text).toBe((yearLib as any).entries['甲辰'].text);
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

test('compatibility: percentage, archetype, tagline and all three sections, free', async () => {
  const t = await session(); await reading(t);
  const v = (await call('PUT', '/api/compatibility', { token: t, body: { ownerName: 'Alex', ownerChart: ALEX } })).body as any;
  const entry = compat.archetypes.find((e) => e.title === v.compatibility.archetypeTitle)!; expect(entry).toBeTruthy(); expect(v.compatibility.tagline).toBe(entry.tagline);
  expect(v.compatibility.sections).toEqual({ howPetSeesYou: entry.how_pet_sees_you, whereYouMayClash: entry.where_you_may_clash, relationshipAdvice: entry.relationship_advice });
  expect(Number.isInteger(v.compatibility.percent)).toBe(true); expect(v.compatibility.percent).toBeGreaterThanOrEqual(0); expect(v.compatibility.percent).toBeLessThanOrEqual(100);
  const wire = JSON.stringify(v);
  expect(wire).not.toMatch(/band|selection_guidance|points/i); expect(wire).not.toContain('庚午'); // the owner's chart is not echoed back
  expect(((await call('GET', '/api/reading', { token: t })).body as any).compatibility.percent).toBe(v.compatibility.percent);
});
test('the same pairing always returns the same archetype; a different pairing can return another', async () => {
  const titles = new Set<string>();
  for (let i = 0; i < 3; i++) { const t = await session(); await reading(t); titles.add(((await call('PUT', '/api/compatibility', { token: t, body: { ownerChart: ALEX } })).body as any).compatibility.archetypeTitle); }
  expect(titles.size).toBe(1);
});
test('another user\'s reading cannot be reached: tokens are the only key and ids are never exposed', async () => {
  const a = await session(), b = await session();
  await reading(a, LUNA, 'dog', 'Luna'); await reading(b, { ...LUNA, day: ok('甲子') }, 'cat', 'Mochi');
  const vb = (await call('GET', '/api/reading', { token: b })).body as any;
  expect(vb.petName).toBe('Mochi');
  expect(JSON.stringify(vb)).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/); // no reading ids in responses
  for (const guess of ['1', '2', 'reading-1']) expect((await call('GET', `/api/reading?id=${guess}`, { token: b }) as any).body.petName).toBe('Mochi');
  const raw = JSON.stringify(env.store); expect(raw.includes(a)).toBe(false); expect(raw.includes(b)).toBe(false); // tokens are stored hashed
});
test('payment, checkout, webhook and restore routes no longer exist', async () => {
  const t = await session(); await reading(t);
  for (const [m, p] of [['POST', '/api/checkout'], ['POST', '/api/restore'], ['POST', '/api/webhooks/stripe'], ['POST', '/api/webhooks/mock'], ['GET', '/api/mock-checkout'], ['POST', '/api/mock-checkout/complete']])
    expect((await call(m, p, { token: t, body: {} })).status, p).toBe(404);
});
test('health reports the store and versions, and no payment provider', async () => {
  const h = (await call('GET', '/api/health')).body as any;
  expect(h).toMatchObject({ ok: true, store: 'memory' }); expect(h.payments).toBeUndefined(); expect(h.libraryVersion).toContain('compat-'); expect(h.methodVersion).toMatch(/^\d+\.\d+\.\d+$/);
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
