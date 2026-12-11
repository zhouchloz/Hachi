/**
 * Hachi compatibility analysis (八字合盘), layer 2 of 2 deterministic layers.
 *
 * Input: two calculated charts (see src/engine/bazi.ts). Output: detected interactions,
 * a contextual assessment and an internal score 0–100 used only to pick one of ten
 * prewritten readings. Pure functions, no randomness, no I/O, no AI.
 *
 * This is Hachi's own symbolic classification. It is not a standard BaZi score and not a
 * measurement of any real relationship. Method, weights and limits: docs/COMPATIBILITY_METHOD.md.
 */
export const METHOD_VERSION = '1.0.0';

export type El = 'Wood' | 'Fire' | 'Earth' | 'Metal' | 'Water';
const ELS: El[] = ['Wood', 'Fire', 'Earth', 'Metal', 'Water'];
const GAN = '甲乙丙丁戊己庚辛壬癸';
const stemEl = (s: string): El => ELS[Math.floor(GAN.indexOf(s) / 2)];
const stemYang = (s: string) => GAN.indexOf(s) % 2 === 0;
const gen = (a: El): El => ELS[(ELS.indexOf(a) + 1) % 5]; // a 生 gen(a)
const ctl = (a: El): El => ELS[(ELS.indexOf(a) + 2) % 5]; // a 克 ctl(a)

/** 藏干: main, middle, residual qi with weights. */
export const HIDDEN: Record<string, [string, number][]> = {
  子: [['癸', 1]], 丑: [['己', 0.6], ['癸', 0.3], ['辛', 0.1]], 寅: [['甲', 0.6], ['丙', 0.3], ['戊', 0.1]], 卯: [['乙', 1]],
  辰: [['戊', 0.6], ['乙', 0.3], ['癸', 0.1]], 巳: [['丙', 0.6], ['庚', 0.3], ['戊', 0.1]], 午: [['丁', 0.7], ['己', 0.3]],
  未: [['己', 0.6], ['丁', 0.3], ['乙', 0.1]], 申: [['庚', 0.6], ['壬', 0.3], ['戊', 0.1]], 酉: [['辛', 1]],
  戌: [['戊', 0.6], ['辛', 0.3], ['丁', 0.1]], 亥: [['壬', 0.7], ['甲', 0.3]],
};
/** Season element of each month branch (月令). 辰未戌丑 are Earth months. */
const SEASON: Record<string, El> = { 寅: 'Wood', 卯: 'Wood', 辰: 'Earth', 巳: 'Fire', 午: 'Fire', 未: 'Earth', 申: 'Metal', 酉: 'Metal', 戌: 'Earth', 亥: 'Water', 子: 'Water', 丑: 'Earth' };
/** 旺相休囚死 multiplier of element e in a month whose season element is s. */
function seasonal(e: El, s: El): number {
  if (e === s) return 1.3; // 旺
  if (gen(s) === e) return 1.15; // 相: the season generates it
  if (gen(e) === s) return 1.0; // 休: it generates the season
  if (ctl(e) === s) return 0.85; // 囚: it controls the season
  return 0.7; // 死: the season controls it
}

const pair = (a: string, b: string) => [a, b].sort().join('');
const FIVE_COMBINE = new Set(['甲己', '乙庚', '丙辛', '丁壬', '戊癸'].map((p) => pair(p[0], p[1])));
const SIX_COMBINE = new Set(['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'].map((p) => pair(p[0], p[1])));
const SIX_CLASH = new Set(['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'].map((p) => pair(p[0], p[1])));
const HARM = new Set(['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'].map((p) => pair(p[0], p[1])));
const BREAK = new Set(['子酉', '丑辰', '寅亥', '卯午', '巳申', '未戌'].map((p) => pair(p[0], p[1])));
/** 相刑 as unordered pairs: 寅巳申 and 丑戌未 (any two), 子卯. Self-punishment (辰午酉亥) is handled separately. */
const PUNISH = new Set(['寅巳', '巳申', '寅申', '丑戌', '戌未', '丑未', '子卯'].map((p) => pair(p[0], p[1])));
const SELF_PUNISH = new Set(['辰', '午', '酉', '亥']);
const TRINES: [string, El][] = [['申子辰', 'Water'], ['亥卯未', 'Wood'], ['寅午戌', 'Fire'], ['巳酉丑', 'Metal']];
const DIRECTIONS: [string, El][] = [['寅卯辰', 'Wood'], ['巳午未', 'Fire'], ['申酉戌', 'Metal'], ['亥子丑', 'Water']];

export interface ChartPillars { year?: string | null; month?: string | null; day: string; hour?: string | null }
export type Strength = 'strong' | 'balanced' | 'weak';
export interface Profile {
  dayMaster: string; element: El; yang: boolean; dayBranch: string;
  shares: Record<El, number>; support: number; strength: Strength; strengthKnown: boolean; needs: El[]; lacking: El[];
}

/**
 * Simplified strength model. Visible stems count 1 each; each branch contributes its hidden stems by
 * the weights above; the month branch counts double (月令); every contribution is multiplied by the
 * seasonal state of its element. "Support" is the share held by the Day Master's own element plus the
 * element that generates it. Limits are listed in the method document.
 */
export function profile(c: ChartPillars): Profile {
  const dm = c.day[0];
  const element = stemEl(dm);
  const raw: Record<El, number> = { Wood: 0, Fire: 0, Earth: 0, Metal: 0, Water: 0 };
  const season = c.month ? SEASON[c.month[1]] : null;
  const add = (stem: string, w: number) => { const e = stemEl(stem); raw[e] += w * (season ? seasonal(e, season) : 1); };
  for (const key of ['year', 'month', 'day', 'hour'] as const) {
    const gz = c[key];
    if (!gz) continue;
    add(gz[0], 1);
    for (const [h, w] of HIDDEN[gz[1]]) add(h, w * (key === 'month' ? 2 : 1));
  }
  const total = ELS.reduce((s, e) => s + raw[e], 0);
  const shares = Object.fromEntries(ELS.map((e) => [e, raw[e] / total])) as Record<El, number>;
  const resource = ELS.find((e) => gen(e) === element)!;
  const support = shares[element] + shares[resource];
  const strengthKnown = !!c.month; // without the month pillar there is no 月令; treat as balanced
  const strength: Strength = !strengthKnown ? 'balanced' : support >= 0.5 ? 'strong' : support < 0.36 ? 'weak' : 'balanced';
  // what would balance this chart: a weak Day Master wants its own and its resource element; a strong one wants output, wealth, officer
  const needs = strength === 'weak' ? [element, resource] : strength === 'strong' ? [gen(element), ctl(element), ELS.find((e) => ctl(e) === element)!] : [];
  const lacking = ELS.filter((e) => shares[e] < 0.08);
  return { dayMaster: dm, element, yang: stemYang(dm), dayBranch: c.day[1], shares, support, strength, strengthKnown, needs, lacking };
}

export type FindingKind =
  | 'day-master-same' | 'day-master-generates' | 'day-master-controls' | 'day-master-combine'
  | 'yin-yang' | 'branch-combine' | 'branch-trine' | 'branch-direction' | 'branch-same' | 'branch-clash' | 'branch-punish' | 'branch-harm' | 'branch-break'
  | 'stem-combine' | 'trine-complete' | 'direction-complete' | 'complement' | 'useful-element';
export interface Finding {
  kind: FindingKind; scope: 'day' | 'cross'; points: number; cn: string;
  /** Who acts on whom, where the interaction has a direction. */
  from?: 'owner' | 'pet'; to?: 'owner' | 'pet'; detail: string;
}
export interface Analysis {
  methodVersion: string; score: number; raw: number;
  components: { dayMasters: number; dayBranches: number; crossChart: number; elements: number; polarity: number };
  owner: Profile; pet: Profile; findings: Finding[];
  direction: { ownerSupportsPet: boolean; petSupportsOwner: boolean; ownerRegulatesPet: boolean; petRegulatesOwner: boolean; sameElement: boolean };
  available: { owner: string[]; pet: string[] };
  notes: string[];
}

/** Value of one branch-to-branch relation. A pair can hold several at once (巳申 is 合, 刑 and 破). */
function branchRelations(a: string, b: string): { kind: FindingKind; cn: string; v: number }[] {
  const out: { kind: FindingKind; cn: string; v: number }[] = [];
  const p = pair(a, b);
  if (a === b) out.push(SELF_PUNISH.has(a) ? { kind: 'branch-punish', cn: '自刑', v: 0.1 } : { kind: 'branch-same', cn: '同支', v: 0.45 });
  if (SIX_COMBINE.has(p)) out.push({ kind: 'branch-combine', cn: '六合', v: 1 });
  if (a !== b && TRINES.some(([t]) => t.includes(a) && t.includes(b))) out.push({ kind: 'branch-trine', cn: '半三合', v: 0.65 });
  if (a !== b && DIRECTIONS.some(([t]) => t.includes(a) && t.includes(b))) out.push({ kind: 'branch-direction', cn: '半三会', v: 0.4 });
  if (SIX_CLASH.has(p)) out.push({ kind: 'branch-clash', cn: '六冲', v: -1 });
  if (PUNISH.has(p)) out.push({ kind: 'branch-punish', cn: '相刑', v: -0.55 });
  if (HARM.has(p)) out.push({ kind: 'branch-harm', cn: '相害', v: -0.45 });
  if (BREAK.has(p)) out.push({ kind: 'branch-break', cn: '相破', v: -0.3 });
  return out;
}
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Weights. Every number here is documented in docs/COMPATIBILITY_METHOD.md. */
export const W = {
  dmCombine: 10, dmSameOpposite: 7, dmSameSame: 5,
  // 相生: [receiver weak, receiver balanced, receiver strong]
  ownerGeneratesPet: [10, 8, 4], petGeneratesOwner: [8, 6, 3],
  // 相克: [controlled side strong, balanced, weak]; softer when polarities differ
  ownerControlsPet: [5, -1, -7], petControlsOwner: [3, -3, -8], controlOppositePolarityBonus: 2,
  dayBranch: 9, dayBranchCap: 12,
  crossScale: 10, crossStemCombine: 0.5,
  tripleComplete: 4,
  complementMax: 8, usefulHit: 3, usefulMiss: -2,
  polarityOpposite: 2,
  center: 50, offset: 6, scale: 1.75,
};

export function analyze(owner: ChartPillars, pet: ChartPillars): Analysis {
  const o = profile(owner), p = profile(pet);
  const findings: Finding[] = [];
  const notes: string[] = [];
  const idx = (s: Strength) => (s === 'weak' ? 0 : s === 'balanced' ? 1 : 2);

  // ---- A. Day Masters
  let dayMasters = 0;
  const combined = FIVE_COMBINE.has(pair(o.dayMaster, p.dayMaster));
  const direction = { ownerSupportsPet: gen(o.element) === p.element, petSupportsOwner: gen(p.element) === o.element, ownerRegulatesPet: ctl(o.element) === p.element, petRegulatesOwner: ctl(p.element) === o.element, sameElement: o.element === p.element };
  if (combined) {
    dayMasters = W.dmCombine;
    findings.push({ kind: 'day-master-combine', scope: 'day', points: dayMasters, cn: '天干五合', detail: `${o.dayMaster} and ${p.dayMaster} combine. Counted as attraction only; no transformation (合化) is assumed.` });
  } else if (direction.sameElement) {
    dayMasters = o.yang === p.yang ? W.dmSameSame : W.dmSameOpposite;
    findings.push({ kind: 'day-master-same', scope: 'day', points: dayMasters, cn: '同气', detail: `Both Day Masters are ${o.element}${o.yang === p.yang ? ', same polarity: alike, and possibly as stubborn as each other' : ', opposite polarity'}.` });
  } else if (direction.ownerSupportsPet) {
    dayMasters = W.ownerGeneratesPet[idx(p.strength)];
    findings.push({ kind: 'day-master-generates', scope: 'day', points: dayMasters, cn: '相生', from: 'owner', to: 'pet', detail: `Owner's ${o.element} nurtures pet's ${p.element}; the pet's Day Master is ${p.strength}, so the support is ${p.strength === 'strong' ? 'more than it needs' : 'welcome'}.` });
  } else if (direction.petSupportsOwner) {
    dayMasters = W.petGeneratesOwner[idx(o.strength)];
    findings.push({ kind: 'day-master-generates', scope: 'day', points: dayMasters, cn: '相生', from: 'pet', to: 'owner', detail: `Pet's ${p.element} nurtures owner's ${o.element}; the owner's Day Master is ${o.strength}.` });
  } else if (direction.ownerRegulatesPet) {
    dayMasters = W.ownerControlsPet[2 - idx(p.strength)] + (o.yang !== p.yang ? W.controlOppositePolarityBonus : 0);
    findings.push({ kind: 'day-master-controls', scope: 'day', points: dayMasters, cn: '相克', from: 'owner', to: 'pet', detail: `Owner's ${o.element} regulates pet's ${p.element}; the pet's Day Master is ${p.strength}, so this reads as ${p.strength === 'strong' ? 'useful structure' : p.strength === 'weak' ? 'pressure' : 'mild friction'}.` });
  } else {
    dayMasters = W.petControlsOwner[2 - idx(o.strength)] + (o.yang !== p.yang ? W.controlOppositePolarityBonus : 0);
    findings.push({ kind: 'day-master-controls', scope: 'day', points: dayMasters, cn: '相克', from: 'pet', to: 'owner', detail: `Pet's ${p.element} regulates owner's ${o.element}; the owner's Day Master is ${o.strength}.` });
  }

  // ---- E. Yin and Yang
  const polarity = o.yang !== p.yang ? W.polarityOpposite : 0;
  if (polarity) findings.push({ kind: 'yin-yang', scope: 'day', points: polarity, cn: '阴阳', detail: 'One Yin and one Yang Day Master.' });

  // ---- B. Day Branches
  let dayBranches = 0;
  for (const r of branchRelations(o.dayBranch, p.dayBranch)) {
    const pts = r.v * W.dayBranch;
    dayBranches += pts;
    findings.push({ kind: r.kind, scope: 'day', points: pts, cn: r.cn, detail: `Day Branches ${o.dayBranch} and ${p.dayBranch}: ${r.cn}.` });
  }
  dayBranches = clamp(dayBranches, -W.dayBranchCap, W.dayBranchCap);

  // ---- C. The rest of both charts, averaged over the pairs that exist so a missing pillar costs nothing
  const keys = ['year', 'month', 'day', 'hour'] as const;
  const oAvail = keys.filter((k) => owner[k]), pAvail = keys.filter((k) => pet[k]);
  let sum = 0, pairs = 0;
  for (const ok of oAvail) for (const pk of pAvail) {
    if (ok === 'day' && pk === 'day') continue;
    pairs++;
    const og = owner[ok]!, pg = pet[pk]!;
    let v = 0;
    if (FIVE_COMBINE.has(pair(og[0], pg[0]))) { v += W.crossStemCombine; findings.push({ kind: 'stem-combine', scope: 'cross', points: 0, cn: '天干五合', detail: `Owner ${ok} stem ${og[0]} with pet ${pk} stem ${pg[0]}.` }); }
    for (const r of branchRelations(og[1], pg[1])) { v += r.v; findings.push({ kind: r.kind, scope: 'cross', points: 0, cn: r.cn, detail: `Owner ${ok} branch ${og[1]} with pet ${pk} branch ${pg[1]}: ${r.cn}.` }); }
    sum += clamp(v, -1.5, 1.5);
  }
  let crossChart = pairs ? clamp((sum / pairs) * W.crossScale * 2, -W.crossScale, W.crossScale) : 0;
  // a full 三合 or 三会 that needs branches from both charts
  const ob = oAvail.map((k) => owner[k]![1]), pb = pAvail.map((k) => pet[k]![1]);
  for (const [set, kind, cn] of [[TRINES, 'trine-complete', '三合'], [DIRECTIONS, 'direction-complete', '三会']] as const) {
    for (const [t, el] of set) {
      const all = [...t].every((z) => ob.includes(z) || pb.includes(z));
      const shared = [...t].some((z) => ob.includes(z)) && [...t].some((z) => pb.includes(z)) && ![...t].every((z) => ob.includes(z)) && ![...t].every((z) => pb.includes(z));
      if (all && shared) { crossChart += W.tripleComplete; findings.push({ kind, scope: 'cross', points: W.tripleComplete, cn, detail: `${t} is completed only by the two charts together (${el} frame). Counted as shared tendency; no transformation is assumed.` }); break; }
    }
  }
  crossChart = clamp(crossChart, -W.crossScale - 2, W.crossScale + W.tripleComplete);
  for (const f of findings) if (f.scope === 'cross' && f.points === 0) f.points = Number(((crossChart / Math.max(1, findings.filter((x) => x.scope === 'cross').length))).toFixed(2));

  // ---- D. Elements: what each lacks and the other carries; whether each brings what the other's Day Master wants
  let complement = 0;
  for (const [a, b, who] of [[o, p, 'pet'], [p, o, 'owner']] as const) {
    for (const e of a.lacking) {
      const got = Math.min(0.25, b.shares[e]);
      if (got >= 0.12) { complement += got * 10; findings.push({ kind: 'complement', scope: 'cross', points: Number((got * 10).toFixed(2)), cn: '五行互补', from: who, to: who === 'pet' ? 'owner' : 'pet', detail: `${who === 'pet' ? 'The pet' : 'The owner'} carries ${e}, which the other chart has little of.` }); }
    }
  }
  complement = Math.min(W.complementMax, complement);
  let useful = 0;
  for (const [a, b, who] of [[o, p, 'pet'], [p, o, 'owner']] as const) {
    if (!a.needs.length) continue;
    const dominant = ELS.reduce((m, e) => (b.shares[e] > b.shares[m] ? e : m), 'Wood' as El);
    const hit = a.needs.includes(dominant);
    const pts = hit ? W.usefulHit : W.usefulMiss;
    useful += pts;
    findings.push({ kind: 'useful-element', scope: 'cross', points: pts, cn: hit ? '喜' : '忌', from: who, to: who === 'pet' ? 'owner' : 'pet', detail: `${who === 'pet' ? "The pet's" : "The owner's"} dominant ${dominant} is ${hit ? 'what' : 'not what'} the other's ${a.strength} Day Master is looking for.` });
  }
  const elements = complement + useful;

  if (!o.strengthKnown || !p.strengthKnown) notes.push('A month pillar is unavailable for one chart, so its Day Master strength is treated as balanced.');
  if (!owner.hour || !pet.hour) notes.push('At least one Hour Pillar is unavailable. Cross-chart interactions are averaged over the pillars that exist; nothing is assumed for the missing one.');

  const raw = dayMasters + polarity + dayBranches + crossChart + elements;
  const score = clamp(Math.round(W.center + (raw - W.offset) * W.scale), 0, 100);
  findings.sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  return { methodVersion: METHOD_VERSION, score, raw, components: { dayMasters, dayBranches, crossChart, elements, polarity }, owner: o, pet: p, findings, direction, available: { owner: oAvail, pet: pAvail }, notes };
}
