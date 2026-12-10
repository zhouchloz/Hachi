/**
 * Chooses one of the ten relationship archetypes from the interactions that analyze() actually found
 * between the two charts (八字合盘). The archetypes are qualitative, not ranked: nothing here orders
 * them from better to worse, and the internal score is not used to choose.
 *
 * Every archetype collects points only from findings present in the analysis, following the
 * "selection_guidance" of the supplied library. The highest total wins; ties are settled by the fixed
 * order of ARCHETYPE_IDS. Pure, deterministic, no randomness, no AI. Rules: docs/COMPATIBILITY_METHOD.md.
 */
import type { Analysis, FindingKind } from './analysis';

export const SELECTION_VERSION = '2.0.0';
export const ARCHETYPE_IDS = [
  'anchor_explorer', 'partners_in_crime', 'guardian_free_spirit', 'quiet_soulmates', 'teacher_troublemaker',
  'dynamic_duo', 'royalty_servant', 'two_stubborn_souls', 'protector_dreamer', 'unexpected_best_friends',
] as const;
export type ArchetypeId = (typeof ARCHETYPE_IDS)[number];
export interface Selection { id: ArchetypeId; points: Record<ArchetypeId, number>; basis: { cn: string; rule: string; gives: Partial<Record<ArchetypeId, number>> }[] }

type Gives = Partial<Record<ArchetypeId, number>>;
const EXPRESSIVE = new Set(['Wood', 'Fire']);

export function selectArchetype(a: Analysis): Selection {
  const points = Object.fromEntries(ARCHETYPE_IDS.map((id) => [id, 0])) as Record<ArchetypeId, number>;
  const basis: Selection['basis'] = [];
  const give = (cn: string, rule: string, gives: Gives) => { basis.push({ cn, rule, gives }); for (const [k, v] of Object.entries(gives)) points[k as ArchetypeId] += v!; };
  const { owner: o, pet: p, direction: d } = a;
  const day = (k: FindingKind) => a.findings.some((f) => f.scope === 'day' && f.kind === k);
  const cross = (k: FindingKind) => a.findings.filter((f) => f.scope === 'cross' && f.kind === k).length;
  const samePolarity = o.yang === p.yang;
  const complement = cross('complement') > 0;

  // ---- Day Masters: 天干五合, 同气, 相生, 相克
  if (day('day-master-combine')) give('天干五合', 'Day Masters combine', { quiet_soulmates: 5, dynamic_duo: 4 });
  else if (d.sameElement) {
    give('同气', 'Day Masters share an element', { partners_in_crime: 3, quiet_soulmates: 3, two_stubborn_souls: 3 });
    if (o.dayMaster === p.dayMaster) give('同气', 'identical Day Master stems', { two_stubborn_souls: 2 });
    if (o.strength === 'strong' && p.strength === 'strong') give('同气', 'both Day Masters strong: reinforced rigidity', { two_stubborn_souls: 3 });
    if (EXPRESSIVE.has(o.element)) give('同气', 'shared expressive element (Wood or Fire)', { partners_in_crime: 2 }); else give('同气', 'shared quieter element (Earth, Metal or Water)', { quiet_soulmates: 2 });
    if (o.yang && p.yang) give('阴阳', 'both Yang', { partners_in_crime: 1 });
    if (!o.yang && !p.yang) give('阴阳', 'both Yin', { quiet_soulmates: 1 });
  } else if (d.ownerSupportsPet) {
    give('相生', 'owner nourishes pet', { royalty_servant: 4, protector_dreamer: 4, dynamic_duo: 2, anchor_explorer: 2 });
    if (p.strength === 'strong') give('相生', 'the pet is already strong: support beyond need', { royalty_servant: 3 });
    if (p.strength === 'weak') give('相生', 'the pet is weak: the nourishment is needed', { protector_dreamer: 3 });
    if (p.strength === 'balanced') give('相生', 'the pet is balanced', { dynamic_duo: 1 });
    if (!p.yang) give('阴阳', 'Yin pet receiving', { protector_dreamer: 1 }); else give('阴阳', 'Yang pet receiving', { royalty_servant: 1 });
  } else if (d.petSupportsOwner) {
    give('相生', 'pet nourishes owner', { dynamic_duo: 3, anchor_explorer: 3, protector_dreamer: 2, partners_in_crime: 2 });
    if (samePolarity) give('阴阳', 'same polarity: an even exchange', { dynamic_duo: 1 }); else give('阴阳', 'opposite polarity: different rhythms', { anchor_explorer: 1.5 });
    if (o.strength === 'weak') give('相生', 'the owner is weak: the pet steadies', { protector_dreamer: 2 });
    if (EXPRESSIVE.has(o.element) && EXPRESSIVE.has(p.element)) give('相生', 'mutually reinforcing expressive elements', { partners_in_crime: 3 });
  } else if (d.ownerRegulatesPet) {
    give('相克', 'owner regulates pet', { guardian_free_spirit: 5, teacher_troublemaker: 4, anchor_explorer: 1 });
    if (p.strength === 'strong') give('相克', 'a strong pet meets the structure with initiative', { teacher_troublemaker: 2 });
    else give('相克', 'the pet is not strong: structure reads as care', { guardian_free_spirit: 1 });
    if (samePolarity) give('阴阳', 'same polarity: more direct regulation', { teacher_troublemaker: 1 }); else give('阴阳', 'opposite polarity: softer regulation', { guardian_free_spirit: 1 });
  } else {
    give('相克', 'pet regulates owner', { royalty_servant: 5, unexpected_best_friends: 2, teacher_troublemaker: 1 });
  }

  // ---- Day Branches: 六合, 三合, 三会, 六冲, 相刑, 相害, 相破
  if (day('branch-combine')) give('六合', 'Day Branches combine', { quiet_soulmates: 3, dynamic_duo: 3 });
  if (day('branch-trine')) give('三合', 'Day Branches belong to one trine (半合)', { partners_in_crime: 2, dynamic_duo: 2 });
  if (day('branch-direction')) give('三会', 'Day Branches belong to one direction (半会)', { partners_in_crime: 2 });
  if (day('branch-same')) give('同支', 'same Day Branch', { quiet_soulmates: 1, two_stubborn_souls: 1 });
  if (day('branch-clash')) give('六冲', 'Day Branches clash', { teacher_troublemaker: 4, unexpected_best_friends: 4 });
  if (day('branch-punish')) give('相刑', 'Day Branches punish', { two_stubborn_souls: 5 });
  if (day('branch-harm')) give('相害', 'Day Branches harm', { unexpected_best_friends: 4 });
  if (day('branch-break')) give('相破', 'Day Branches break', { unexpected_best_friends: 3 });

  // ---- The other pillars, counted lightly and capped so that the Day Pillars stay decisive
  const cap = (n: number, per: number, max: number) => Math.min(max, n * per);
  const nCombine = cross('branch-combine') + cross('stem-combine'), nTrine = cross('branch-trine') + cross('branch-direction');
  const nClash = cross('branch-clash'), nPunish = cross('branch-punish'), nHarm = cross('branch-harm') + cross('branch-break');
  if (nCombine) give('六合', `${nCombine} combination(s) between other pillars`, { dynamic_duo: cap(nCombine, 0.5, 1), quiet_soulmates: cap(nCombine, 0.5, 1) });
  if (nTrine) give('三合', `${nTrine} half-trine or half-direction link(s) between other pillars`, { partners_in_crime: cap(nTrine, 0.25, 1) });
  if (cross('trine-complete')) give('三合', 'a trine completed only by both charts together', { partners_in_crime: 1, dynamic_duo: 1 });
  if (cross('direction-complete')) give('三会', 'a direction completed only by both charts together', { partners_in_crime: 1 });
  if (nClash) give('六冲', `${nClash} clash(es) between other pillars`, { teacher_troublemaker: cap(nClash, 0.5, 1), unexpected_best_friends: cap(nClash, 0.25, 1) });
  if (nPunish) give('相刑', `${nPunish} punishment(s) between other pillars`, { two_stubborn_souls: cap(nPunish, 0.5, 1) });
  if (nHarm) give('相害', `${nHarm} harm or break relation(s) between other pillars`, { unexpected_best_friends: cap(nHarm, 0.25, 1) });
  const supportive = day('branch-combine') || day('branch-trine') || nCombine >= 2;
  const conflicting = day('branch-clash') || day('branch-harm') || day('branch-break') || nClash >= 2;
  if (supportive && conflicting) give('混合', 'supportive and conflicting interactions together', { unexpected_best_friends: 2 });

  // ---- 五行互补 and rhythm
  if (complement) give('五行互补', 'one chart carries an element the other has little of', { anchor_explorer: 2, dynamic_duo: 1, protector_dreamer: 1 });
  if (!samePolarity && !d.sameElement && complement) give('阴阳', 'different rhythms with complementary elements', { anchor_explorer: 1 });

  let id: ArchetypeId = ARCHETYPE_IDS[0];
  for (const k of ARCHETYPE_IDS) if (points[k] > points[id]) id = k;
  return { id, points, basis };
}
