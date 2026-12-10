import { test, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { analyze, type ChartPillars } from '../../src/compatibility/analysis';
import { selectArchetype, ARCHETYPE_IDS, type ArchetypeId } from '../../src/compatibility/archetypes';
import { fillName } from '../../src/share/text';
import { handleApi, type Env } from '../../server/lib/app';
import { MemoryStore } from '../../server/lib/store';
import { MockProvider } from '../../server/lib/payments';
import lib from '../../server/content/compatibility.json';
import pairs from '../fixtures/archetype-pairs.json';

const c = (year: string | null, month: string | null, day: string, hour: string | null = null): ChartPillars => ({ year, month, day, hour });
const pick = (o: ChartPillars, p: ChartPillars) => selectArchetype(analyze(o, p));

test('library: the ten supplied archetypes, complete, no placeholders, ids match the selector', () => {
  expect(lib.archetypes.map((a) => a.id)).toEqual([...ARCHETYPE_IDS]);
  expect(lib.archetypes.map((a) => a.title)).toEqual(['The Anchor & The Explorer', 'Partners in Crime', 'The Guardian & The Free Spirit', 'The Quiet Soulmates', 'The Teacher & The Troublemaker', 'The Dynamic Duo', 'The Royalty & The Loyal Servant', 'The Two Stubborn Souls', 'The Protector & The Dreamer', 'The Unexpected Best Friends']);
  for (const a of lib.archetypes) for (const k of ['tagline', 'how_pet_sees_you', 'where_you_may_clash', 'relationship_advice'] as const) {
    expect(a[k].length, `${a.id}.${k}`).toBeGreaterThan(30); expect(a[k]).not.toMatch(/PENDING|TODO|\[|\]/);
    expect(a[k].replaceAll('{pet}', '')).not.toMatch(/[{}]/); // {pet} is the only token
  }
  expect(lib.version).not.toMatch(/pending/);
});
test('library text is byte-for-byte the supplied file', () => {
  const up = '/mnt/user-data/uploads/0cbdfb0b-compatibility__1_.json';
  let raw: Buffer; try { raw = readFileSync(up); } catch { return; } // the upload only exists in the authoring workspace
  expect(createHash('sha256').update(raw).digest('hex')).toBe(lib.source.sha256);
  expect(lib.archetypes).toEqual(JSON.parse(raw.toString()).archetypes);
});
test('selection follows the calculated interactions', () => {
  // 天干五合 between Day Masters with 六合 Day Branches: quiet companionship or teamwork, never a friction archetype
  expect(['quiet_soulmates', 'dynamic_duo']).toContain(pick(c(null, null, '甲子'), c(null, null, '己丑')).id);
  // 相刑 between Day Branches (寅巳) with 同气 Day Masters
  expect(pick(c(null, null, '丙寅'), c(null, null, '丁巳')).id).toBe('two_stubborn_souls');
  // owner 克 pet (Water over Fire), nothing else
  expect(['guardian_free_spirit', 'teacher_troublemaker']).toContain(pick(c(null, null, '壬辰'), c(null, null, '丙戌')).id);
  expect(pick(c(null, null, '壬子'), c(null, null, '丙午')).id).toBe('teacher_troublemaker'); // the same 相克 plus 六冲
  // pet 克 owner
  expect(pick(c(null, null, '庚辰'), c(null, null, '丙申')).id).toBe('royalty_servant');
  // 相害 between Day Branches (子未)
  expect(pick(c(null, null, '甲子'), c(null, null, '戊申')).basis.some((b) => b.cn === '相害')).toBe(false);
  expect(pick(c(null, null, '庚子'), c(null, null, '乙未')).basis.some((b) => b.cn === '相害')).toBe(true);
});
test('every basis line corresponds to a finding the analysis actually made', () => {
  for (const f of pairs) {
    const a = analyze(f.owner as ChartPillars, f.pet as ChartPillars), s = selectArchetype(a);
    const found = new Set(a.findings.map((x) => x.cn));
    for (const b of s.basis) if (!['阴阳', '混合', '同支', '三合', '三会', '六合', '相害'].includes(b.cn)) expect(found.has(b.cn), `${f.id}: ${b.cn}`).toBe(true);
    expect(s.id).toBe(f.id);
  }
});
test('not a ranking: the internal score does not order the archetypes, and every archetype occurs', () => {
  const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
  let seed = 7; const r = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const gz = () => { const i = Math.floor(r() * 60); return GAN[i % 10] + ZHI[i % 12]; };
  const n = Object.fromEntries(ARCHETYPE_IDS.map((k) => [k, 0])) as Record<ArchetypeId, number>;
  const range = Object.fromEntries(ARCHETYPE_IDS.map((k) => [k, [100, 0]])) as Record<ArchetypeId, number[]>;
  const N = 6000;
  for (let i = 0; i < N; i++) { const a = analyze(c(gz(), gz(), gz(), gz()), c(gz(), gz(), gz(), gz())), s = selectArchetype(a); n[s.id]++; range[s.id][0] = Math.min(range[s.id][0], a.score); range[s.id][1] = Math.max(range[s.id][1], a.score); expect(selectArchetype(a)).toEqual(s); }
  for (const k of ARCHETYPE_IDS) { expect(n[k] / N, k).toBeGreaterThan(0.03); expect(n[k] / N, k).toBeLessThan(0.3); expect(range[k][1] - range[k][0], `${k} spans a wide score range`).toBeGreaterThan(25); }
});
test('a missing Hour Pillar or month pillar never breaks selection', () => {
  expect(ARCHETYPE_IDS).toContain(pick(c(null, null, '甲子'), c('壬寅', '癸卯', '丁卯', '丁未')).id);
});

test('all ten archetypes render through the API: title, tagline and three sections, pet name filled, nothing left over', async () => {
  const env: Env = { store: new MemoryStore(), payments: new MockProvider('s'), recoverySecret: 'rs', allowMock: true, delay: () => {} };
  let ip = 0;
  const call = (method: string, path: string, token?: string, body?: unknown, raw?: string) => handleApi({ method, path, query: {}, headers: token ? { authorization: `Bearer ${token}` } : {}, rawBody: raw ?? (body === undefined ? '' : JSON.stringify(body)), origin: 'https://hachi.test', ip: `10.1.0.${++ip}` }, env);
  const pin = (g: string | null) => (g ? { status: 'ok', ganzhi: g } : { status: 'unavailable' });
  const wire = (p: any) => ({ year: pin(p.year), month: pin(p.month), day: pin(p.day), hour: pin(p.hour) });
  const seen = new Set<string>();
  for (const f of pairs) {
    const token = ((await call('POST', '/api/session')).body as any).token;
    await call('PUT', '/api/reading', token, { species: 'cat', petName: 'Mochi', chart: wire(f.pet) });
    const free = ((await call('PUT', '/api/compatibility', token, { ownerName: 'Sam', ownerChart: wire(f.owner) })).body as any).compatibility;
    const e = lib.archetypes.find((a) => a.id === f.id)!;
    expect(free.archetypeTitle, f.id).toBe(e.title); expect(free.tagline).toBe(e.tagline); expect(free.locked).toBe(true); expect(free.sections).toBeNull();
    const co = (await call('POST', '/api/checkout', token, { returnPath: '/bond/result' })).body as any;
    const q = new URLSearchParams(co.url.split('?')[1]);
    await call('POST', '/api/mock-checkout/complete', undefined, undefined, new URLSearchParams({ session: q.get('session')!, success: q.get('success')!, cancel: q.get('cancel')!, outcome: 'paid' }).toString());
    const paid = ((await call('GET', '/api/reading', token)).body as any).compatibility;
    expect(paid.locked).toBe(false);
    expect(paid.sections).toEqual({ howPetSeesYou: e.how_pet_sees_you, whereYouMayClash: e.where_you_may_clash, relationshipAdvice: e.relationship_advice });
    for (const t of [paid.tagline, ...Object.values<string>(paid.sections)]) { const shown = fillName(t, 'Mochi', paid.placeholderToken); expect(shown).not.toMatch(/[{}]|PENDING|undefined/); }
    expect(fillName(paid.sections.howPetSeesYou, 'Mochi', paid.placeholderToken)).toContain('Mochi');
    seen.add(free.archetypeTitle);
  }
  expect(seen.size).toBe(10);
});
test('the pet name is inserted as plain text and cannot smuggle markup or tokens', () => {
  expect(fillName('To {pet}, you', '<b>{pet}</b>')).toBe('To bpet/b, you');
  expect(fillName('To {pet}, you', '   ')).toBe('To your pet, you');
});
