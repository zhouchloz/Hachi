import { test, expect } from 'vitest';
import { analyze, profile, METHOD_VERSION, HIDDEN, type ChartPillars } from '../../src/compatibility/analysis';

const c = (year: string | null, month: string | null, day: string, hour: string | null = null): ChartPillars => ({ year, month, day, hour });
const kinds = (a: ReturnType<typeof analyze>, scope?: string) => a.findings.filter((f) => !scope || f.scope === scope).map((f) => f.cn);

test('deterministic: same pair, same result, every time', () => {
  const o = c('庚午', '癸未', '甲子', '庚午'), p = c('壬寅', '癸卯', '丁卯', '丁未');
  const a = analyze(o, p);
  for (let i = 0; i < 5; i++) expect(analyze(o, p)).toEqual(a);
  expect(a.methodVersion).toBe(METHOD_VERSION); expect(Number.isInteger(a.score)).toBe(true); expect(a.score).toBeGreaterThanOrEqual(0); expect(a.score).toBeLessThanOrEqual(100);
});

test('owner nurturing pet vs pet nurturing owner: direction is reported and weighted differently', () => {
  const wood = c('甲寅', '丙寅', '甲午', null), fire = c('丙午', '甲午', '丙寅', null);
  const a = analyze(wood, fire), b = analyze(fire, wood);
  expect(a.direction.ownerSupportsPet).toBe(true); expect(a.direction.petSupportsOwner).toBe(false);
  expect(b.direction.petSupportsOwner).toBe(true); expect(b.direction.ownerSupportsPet).toBe(false);
  const fa = a.findings.find((f) => f.kind === 'day-master-generates')!, fb = b.findings.find((f) => f.kind === 'day-master-generates')!;
  expect([fa.from, fa.to]).toEqual(['owner', 'pet']); expect([fb.from, fb.to]).toEqual(['pet', 'owner']);
});
test('owner regulating pet vs pet regulating owner', () => {
  const metal = c('庚申', '乙酉', '庚申', null), wood = c('甲寅', '丁卯', '甲寅', null);
  const a = analyze(metal, wood), b = analyze(wood, metal);
  expect(a.direction.ownerRegulatesPet).toBe(true); expect(b.direction.petRegulatesOwner).toBe(true);
  expect(a.findings.find((f) => f.kind === 'day-master-controls')!.from).toBe('owner');
  expect(b.findings.find((f) => f.kind === 'day-master-controls')!.from).toBe('pet');
  expect(a.components.dayMasters).not.toBe(b.components.dayMasters);
});
test('相克 is not automatically bad: regulating a strong Day Master scores above regulating a weak one', () => {
  const owner = c('庚申', '乙酉', '庚申', null);                // Metal
  const strongWood = c('甲寅', '丁卯', '甲寅', null);           // Wood in spring, rooted
  const weakWood = c('庚申', '乙酉', '甲申', null);             // Wood in autumn among Metal
  expect(profile(strongWood).strength).toBe('strong'); expect(profile(weakWood).strength).toBe('weak');
  expect(analyze(owner, strongWood).components.dayMasters).toBeGreaterThan(0);
  expect(analyze(owner, weakWood).components.dayMasters).toBeLessThan(0);
});
test('相生 is not automatically good: feeding an already strong Day Master scores below feeding a weak one', () => {
  const owner = c('壬子', '壬子', '壬子', null);                // Water nurtures Wood
  const strongWood = c('甲寅', '丁卯', '甲寅', null), weakWood = c('庚申', '乙酉', '甲申', null);
  expect(analyze(owner, weakWood).components.dayMasters).toBeGreaterThan(analyze(owner, strongWood).components.dayMasters);
});
test('similar-element Day Masters: 同气, with the stubbornness note for same polarity', () => {
  const a = analyze(c(null, null, '甲子'), c(null, null, '甲午'));
  expect(a.direction.sameElement).toBe(true); expect(kinds(a)).toContain('同气');
  expect(a.findings.find((f) => f.kind === 'day-master-same')!.detail).toMatch(/stubborn/);
  expect(analyze(c(null, null, '甲子'), c(null, null, '乙丑')).components.dayMasters).toBeGreaterThan(a.components.dayMasters);
});
test('天干五合 is detected and never treated as a transformation', () => {
  const a = analyze(c(null, null, '甲子'), c(null, null, '己丑'));
  const f = a.findings.find((x) => x.kind === 'day-master-combine')!;
  expect(f.cn).toBe('天干五合'); expect(f.detail).toMatch(/no transformation/);
  expect(a.pet.element).toBe('Earth'); expect(a.owner.element).toBe('Wood'); // elements unchanged
});
test('branch combinations: 六合, 半三合, 半三会 on the Day Branches', () => {
  expect(kinds(analyze(c(null, null, '甲子'), c(null, null, '乙丑')), 'day')).toContain('六合');
  expect(kinds(analyze(c(null, null, '甲申'), c(null, null, '丙子')), 'day')).toContain('半三合');
  expect(kinds(analyze(c(null, null, '甲寅'), c(null, null, '丁卯')), 'day')).toContain('半三会');
});
test('branch conflicts: 六冲, 相刑, 相害, 相破, 自刑', () => {
  expect(kinds(analyze(c(null, null, '甲子'), c(null, null, '甲午')), 'day')).toContain('六冲');
  expect(kinds(analyze(c(null, null, '甲子'), c(null, null, '丁卯')), 'day')).toContain('相刑');
  expect(kinds(analyze(c(null, null, '甲子'), c(null, null, '乙未')), 'day')).toContain('相害');
  expect(kinds(analyze(c(null, null, '甲子'), c(null, null, '丁酉')), 'day')).toContain('相破');
  expect(kinds(analyze(c(null, null, '甲午'), c(null, null, '丙午')), 'day')).toContain('自刑');
  const clash = analyze(c(null, null, '甲子'), c(null, null, '甲午')), comb = analyze(c(null, null, '甲子'), c(null, null, '甲辰'));
  expect(clash.components.dayBranches).toBeLessThan(0); expect(comb.components.dayBranches).toBeGreaterThan(0);
});
test('a pair can hold several relations at once: 巳申 is 六合, 相刑 and 相破', () => {
  const k = kinds(analyze(c(null, null, '丁巳'), c(null, null, '庚申')), 'day');
  expect(k).toEqual(expect.arrayContaining(['六合', '相刑', '相破']));
});
test('三合 completed only by the two charts together is found; one chart holding it alone is not counted as shared', () => {
  const shared = analyze(c('甲申', '丙子', '甲戌'), c('戊辰', '庚午', '壬午'));          // 申 子 + 辰
  expect(shared.findings.some((f) => f.kind === 'trine-complete')).toBe(true);
  const alone = analyze(c('甲申', '丙子', '戊辰'), c('乙卯', '丁卯', '乙卯'));           // owner holds 申子辰 alone
  expect(alone.findings.some((f) => f.kind === 'trine-complete')).toBe(false);
});
test('mixed supporting and conflicting interactions are both kept', () => {
  const a = analyze(c('甲子', '丙寅', '甲子', '甲子'), c('庚午', '戊寅', '己巳', '庚午'));
  expect(a.findings.some((f) => f.points > 0)).toBe(true); expect(a.findings.some((f) => f.points < 0)).toBe(true);
  expect(Math.abs(a.findings[0].points)).toBeGreaterThanOrEqual(Math.abs(a.findings[a.findings.length - 1].points)); // most meaningful first
});
test('complementary charts score above otherwise equal non-complementary ones on the element component', () => {
  const fireHeavy = c('丙午', '甲午', '丙午', '甲午');
  const waterHeavy = c('壬子', '壬子', '癸亥', '壬子'), moreFire = c('丁巳', '丙午', '丁巳', '丙午');
  expect(profile(fireHeavy).lacking).toContain('Water');
  const water = (a: ReturnType<typeof analyze>) => a.findings.some((f) => f.kind === 'complement' && f.from === 'pet' && f.detail.includes('Water'));
  expect(water(analyze(fireHeavy, waterHeavy))).toBe(true);
  expect(water(analyze(fireHeavy, moreFire))).toBe(false);
});

test('strength is not a head count: the month branch and hidden stems decide', () => {
  const spring = profile(c('庚申', '己卯', '甲申', '庚午')), autumn = profile(c('甲寅', '癸酉', '甲寅', '甲子'));
  // spring chart shows one Wood stem among Metal and Earth but sits in a Wood month; autumn chart shows three Wood stems in a Metal month
  expect(spring.shares.Wood).toBeGreaterThan(0.2);
  expect(autumn.shares.Wood).toBeLessThan(0.6);
  expect(Object.values(spring.shares).reduce((s, v) => s + v, 0)).toBeCloseTo(1, 9);
  for (const [, list] of Object.entries(HIDDEN)) expect(list.reduce((s, [, w]) => s + w, 0)).toBeCloseTo(1, 9);
});

test('missing birth time: nothing is invented and nobody is penalised', () => {
  const o = c('庚午', '癸未', '甲子', '庚午'), p = c('壬寅', '癸卯', '丁卯', '丁未');
  const full = analyze(o, p), noPet = analyze(o, { ...p, hour: null }), none = analyze({ ...o, hour: null }, { ...p, hour: null });
  expect(noPet.available.pet).toEqual(['year', 'month', 'day']); expect(none.available.owner).toEqual(['year', 'month', 'day']);
  expect(noPet.notes.join(' ')).toMatch(/Hour Pillar is unavailable/);
  expect(JSON.stringify(noPet.findings)).not.toMatch(/pet hour/);
  // day-level components do not depend on the hour at all
  expect(noPet.components.dayBranches).toBe(full.components.dayBranches); expect(noPet.components.polarity).toBe(full.components.polarity);
});
test('across many pairings, dropping the hour moves the average score by less than two points', () => {
  const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
  let seed = 99; const r = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const gz = () => { const i = Math.floor(r() * 60); return GAN[i % 10] + ZHI[i % 12]; };
  let a = 0, b = 0; const N = 4000;
  for (let i = 0; i < N; i++) { const o = c(gz(), gz(), gz(), gz()), p = c(gz(), gz(), gz(), gz()); const f = analyze(o, p).score; a += f; b += analyze({ ...o, hour: null }, { ...p, hour: null }).score; }
  expect(Math.abs(a - b) / N).toBeLessThan(2);
});
test('uncertain or absent year and month pillars are simply left out', () => {
  const a = analyze(c(null, null, '甲子', null), c(null, null, '己丑', null));
  expect(a.available.owner).toEqual(['day']); expect(a.owner.strengthKnown).toBe(false); expect(a.owner.strength).toBe('balanced');
  expect(a.score).toBeGreaterThan(50);
});
