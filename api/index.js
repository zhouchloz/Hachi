// server/lib/app.ts
import { createHash, createHmac as createHmac2, randomBytes as randomBytes2, randomUUID } from "node:crypto";

// src/compatibility/analysis.ts
var METHOD_VERSION = "1.0.0";
var ELS = ["Wood", "Fire", "Earth", "Metal", "Water"];
var GAN = "\u7532\u4E59\u4E19\u4E01\u620A\u5DF1\u5E9A\u8F9B\u58EC\u7678";
var stemEl = (s) => ELS[Math.floor(GAN.indexOf(s) / 2)];
var stemYang = (s) => GAN.indexOf(s) % 2 === 0;
var gen = (a) => ELS[(ELS.indexOf(a) + 1) % 5];
var ctl = (a) => ELS[(ELS.indexOf(a) + 2) % 5];
var HIDDEN = {
  \u5B50: [["\u7678", 1]],
  \u4E11: [["\u5DF1", 0.6], ["\u7678", 0.3], ["\u8F9B", 0.1]],
  \u5BC5: [["\u7532", 0.6], ["\u4E19", 0.3], ["\u620A", 0.1]],
  \u536F: [["\u4E59", 1]],
  \u8FB0: [["\u620A", 0.6], ["\u4E59", 0.3], ["\u7678", 0.1]],
  \u5DF3: [["\u4E19", 0.6], ["\u5E9A", 0.3], ["\u620A", 0.1]],
  \u5348: [["\u4E01", 0.7], ["\u5DF1", 0.3]],
  \u672A: [["\u5DF1", 0.6], ["\u4E01", 0.3], ["\u4E59", 0.1]],
  \u7533: [["\u5E9A", 0.6], ["\u58EC", 0.3], ["\u620A", 0.1]],
  \u9149: [["\u8F9B", 1]],
  \u620C: [["\u620A", 0.6], ["\u8F9B", 0.3], ["\u4E01", 0.1]],
  \u4EA5: [["\u58EC", 0.7], ["\u7532", 0.3]]
};
var SEASON = { \u5BC5: "Wood", \u536F: "Wood", \u8FB0: "Earth", \u5DF3: "Fire", \u5348: "Fire", \u672A: "Earth", \u7533: "Metal", \u9149: "Metal", \u620C: "Earth", \u4EA5: "Water", \u5B50: "Water", \u4E11: "Earth" };
function seasonal(e, s) {
  if (e === s) return 1.3;
  if (gen(s) === e) return 1.15;
  if (gen(e) === s) return 1;
  if (ctl(e) === s) return 0.85;
  return 0.7;
}
var pair = (a, b) => [a, b].sort().join("");
var FIVE_COMBINE = new Set(["\u7532\u5DF1", "\u4E59\u5E9A", "\u4E19\u8F9B", "\u4E01\u58EC", "\u620A\u7678"].map((p) => pair(p[0], p[1])));
var SIX_COMBINE = new Set(["\u5B50\u4E11", "\u5BC5\u4EA5", "\u536F\u620C", "\u8FB0\u9149", "\u5DF3\u7533", "\u5348\u672A"].map((p) => pair(p[0], p[1])));
var SIX_CLASH = new Set(["\u5B50\u5348", "\u4E11\u672A", "\u5BC5\u7533", "\u536F\u9149", "\u8FB0\u620C", "\u5DF3\u4EA5"].map((p) => pair(p[0], p[1])));
var HARM = new Set(["\u5B50\u672A", "\u4E11\u5348", "\u5BC5\u5DF3", "\u536F\u8FB0", "\u7533\u4EA5", "\u9149\u620C"].map((p) => pair(p[0], p[1])));
var BREAK = new Set(["\u5B50\u9149", "\u4E11\u8FB0", "\u5BC5\u4EA5", "\u536F\u5348", "\u5DF3\u7533", "\u672A\u620C"].map((p) => pair(p[0], p[1])));
var PUNISH = new Set(["\u5BC5\u5DF3", "\u5DF3\u7533", "\u5BC5\u7533", "\u4E11\u620C", "\u620C\u672A", "\u4E11\u672A", "\u5B50\u536F"].map((p) => pair(p[0], p[1])));
var SELF_PUNISH = /* @__PURE__ */ new Set(["\u8FB0", "\u5348", "\u9149", "\u4EA5"]);
var TRINES = [["\u7533\u5B50\u8FB0", "Water"], ["\u4EA5\u536F\u672A", "Wood"], ["\u5BC5\u5348\u620C", "Fire"], ["\u5DF3\u9149\u4E11", "Metal"]];
var DIRECTIONS = [["\u5BC5\u536F\u8FB0", "Wood"], ["\u5DF3\u5348\u672A", "Fire"], ["\u7533\u9149\u620C", "Metal"], ["\u4EA5\u5B50\u4E11", "Water"]];
function profile(c) {
  const dm = c.day[0];
  const element = stemEl(dm);
  const raw = { Wood: 0, Fire: 0, Earth: 0, Metal: 0, Water: 0 };
  const season = c.month ? SEASON[c.month[1]] : null;
  const add = (stem, w) => {
    const e = stemEl(stem);
    raw[e] += w * (season ? seasonal(e, season) : 1);
  };
  for (const key of ["year", "month", "day", "hour"]) {
    const gz = c[key];
    if (!gz) continue;
    add(gz[0], 1);
    for (const [h, w] of HIDDEN[gz[1]]) add(h, w * (key === "month" ? 2 : 1));
  }
  const total = ELS.reduce((s, e) => s + raw[e], 0);
  const shares = Object.fromEntries(ELS.map((e) => [e, raw[e] / total]));
  const resource = ELS.find((e) => gen(e) === element);
  const support = shares[element] + shares[resource];
  const strengthKnown = !!c.month;
  const strength = !strengthKnown ? "balanced" : support >= 0.5 ? "strong" : support < 0.36 ? "weak" : "balanced";
  const needs = strength === "weak" ? [element, resource] : strength === "strong" ? [gen(element), ctl(element), ELS.find((e) => ctl(e) === element)] : [];
  const lacking = ELS.filter((e) => shares[e] < 0.08);
  return { dayMaster: dm, element, yang: stemYang(dm), dayBranch: c.day[1], shares, support, strength, strengthKnown, needs, lacking };
}
function branchRelations(a, b) {
  const out = [];
  const p = pair(a, b);
  if (a === b) out.push(SELF_PUNISH.has(a) ? { kind: "branch-punish", cn: "\u81EA\u5211", v: 0.1 } : { kind: "branch-same", cn: "\u540C\u652F", v: 0.45 });
  if (SIX_COMBINE.has(p)) out.push({ kind: "branch-combine", cn: "\u516D\u5408", v: 1 });
  if (a !== b && TRINES.some(([t]) => t.includes(a) && t.includes(b))) out.push({ kind: "branch-trine", cn: "\u534A\u4E09\u5408", v: 0.65 });
  if (a !== b && DIRECTIONS.some(([t]) => t.includes(a) && t.includes(b))) out.push({ kind: "branch-direction", cn: "\u534A\u4E09\u4F1A", v: 0.4 });
  if (SIX_CLASH.has(p)) out.push({ kind: "branch-clash", cn: "\u516D\u51B2", v: -1 });
  if (PUNISH.has(p)) out.push({ kind: "branch-punish", cn: "\u76F8\u5211", v: -0.55 });
  if (HARM.has(p)) out.push({ kind: "branch-harm", cn: "\u76F8\u5BB3", v: -0.45 });
  if (BREAK.has(p)) out.push({ kind: "branch-break", cn: "\u76F8\u7834", v: -0.3 });
  return out;
}
var clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
var W = {
  dmCombine: 10,
  dmSameOpposite: 7,
  dmSameSame: 5,
  // 相生: [receiver weak, receiver balanced, receiver strong]
  ownerGeneratesPet: [10, 8, 4],
  petGeneratesOwner: [8, 6, 3],
  // 相克: [controlled side strong, balanced, weak]; softer when polarities differ
  ownerControlsPet: [5, -1, -7],
  petControlsOwner: [3, -3, -8],
  controlOppositePolarityBonus: 2,
  dayBranch: 9,
  dayBranchCap: 12,
  crossScale: 10,
  crossStemCombine: 0.5,
  tripleComplete: 4,
  complementMax: 8,
  usefulHit: 3,
  usefulMiss: -2,
  polarityOpposite: 2,
  center: 50,
  offset: 6,
  scale: 1.75
};
function analyze(owner, pet) {
  const o = profile(owner), p = profile(pet);
  const findings = [];
  const notes = [];
  const idx = (s) => s === "weak" ? 0 : s === "balanced" ? 1 : 2;
  let dayMasters = 0;
  const combined = FIVE_COMBINE.has(pair(o.dayMaster, p.dayMaster));
  const direction = { ownerSupportsPet: gen(o.element) === p.element, petSupportsOwner: gen(p.element) === o.element, ownerRegulatesPet: ctl(o.element) === p.element, petRegulatesOwner: ctl(p.element) === o.element, sameElement: o.element === p.element };
  if (combined) {
    dayMasters = W.dmCombine;
    findings.push({ kind: "day-master-combine", scope: "day", points: dayMasters, cn: "\u5929\u5E72\u4E94\u5408", detail: `${o.dayMaster} and ${p.dayMaster} combine. Counted as attraction only; no transformation (\u5408\u5316) is assumed.` });
  } else if (direction.sameElement) {
    dayMasters = o.yang === p.yang ? W.dmSameSame : W.dmSameOpposite;
    findings.push({ kind: "day-master-same", scope: "day", points: dayMasters, cn: "\u540C\u6C14", detail: `Both Day Masters are ${o.element}${o.yang === p.yang ? ", same polarity: alike, and possibly as stubborn as each other" : ", opposite polarity"}.` });
  } else if (direction.ownerSupportsPet) {
    dayMasters = W.ownerGeneratesPet[idx(p.strength)];
    findings.push({ kind: "day-master-generates", scope: "day", points: dayMasters, cn: "\u76F8\u751F", from: "owner", to: "pet", detail: `Owner's ${o.element} nurtures pet's ${p.element}; the pet's Day Master is ${p.strength}, so the support is ${p.strength === "strong" ? "more than it needs" : "welcome"}.` });
  } else if (direction.petSupportsOwner) {
    dayMasters = W.petGeneratesOwner[idx(o.strength)];
    findings.push({ kind: "day-master-generates", scope: "day", points: dayMasters, cn: "\u76F8\u751F", from: "pet", to: "owner", detail: `Pet's ${p.element} nurtures owner's ${o.element}; the owner's Day Master is ${o.strength}.` });
  } else if (direction.ownerRegulatesPet) {
    dayMasters = W.ownerControlsPet[2 - idx(p.strength)] + (o.yang !== p.yang ? W.controlOppositePolarityBonus : 0);
    findings.push({ kind: "day-master-controls", scope: "day", points: dayMasters, cn: "\u76F8\u514B", from: "owner", to: "pet", detail: `Owner's ${o.element} regulates pet's ${p.element}; the pet's Day Master is ${p.strength}, so this reads as ${p.strength === "strong" ? "useful structure" : p.strength === "weak" ? "pressure" : "mild friction"}.` });
  } else {
    dayMasters = W.petControlsOwner[2 - idx(o.strength)] + (o.yang !== p.yang ? W.controlOppositePolarityBonus : 0);
    findings.push({ kind: "day-master-controls", scope: "day", points: dayMasters, cn: "\u76F8\u514B", from: "pet", to: "owner", detail: `Pet's ${p.element} regulates owner's ${o.element}; the owner's Day Master is ${o.strength}.` });
  }
  const polarity = o.yang !== p.yang ? W.polarityOpposite : 0;
  if (polarity) findings.push({ kind: "yin-yang", scope: "day", points: polarity, cn: "\u9634\u9633", detail: "One Yin and one Yang Day Master." });
  let dayBranches = 0;
  for (const r of branchRelations(o.dayBranch, p.dayBranch)) {
    const pts = r.v * W.dayBranch;
    dayBranches += pts;
    findings.push({ kind: r.kind, scope: "day", points: pts, cn: r.cn, detail: `Day Branches ${o.dayBranch} and ${p.dayBranch}: ${r.cn}.` });
  }
  dayBranches = clamp(dayBranches, -W.dayBranchCap, W.dayBranchCap);
  const keys = ["year", "month", "day", "hour"];
  const oAvail = keys.filter((k) => owner[k]), pAvail = keys.filter((k) => pet[k]);
  let sum = 0, pairs = 0;
  for (const ok of oAvail) for (const pk of pAvail) {
    if (ok === "day" && pk === "day") continue;
    pairs++;
    const og = owner[ok], pg = pet[pk];
    let v = 0;
    if (FIVE_COMBINE.has(pair(og[0], pg[0]))) {
      v += W.crossStemCombine;
      findings.push({ kind: "stem-combine", scope: "cross", points: 0, cn: "\u5929\u5E72\u4E94\u5408", detail: `Owner ${ok} stem ${og[0]} with pet ${pk} stem ${pg[0]}.` });
    }
    for (const r of branchRelations(og[1], pg[1])) {
      v += r.v;
      findings.push({ kind: r.kind, scope: "cross", points: 0, cn: r.cn, detail: `Owner ${ok} branch ${og[1]} with pet ${pk} branch ${pg[1]}: ${r.cn}.` });
    }
    sum += clamp(v, -1.5, 1.5);
  }
  let crossChart = pairs ? clamp(sum / pairs * W.crossScale * 2, -W.crossScale, W.crossScale) : 0;
  const ob = oAvail.map((k) => owner[k][1]), pb = pAvail.map((k) => pet[k][1]);
  for (const [set, kind, cn] of [[TRINES, "trine-complete", "\u4E09\u5408"], [DIRECTIONS, "direction-complete", "\u4E09\u4F1A"]]) {
    for (const [t, el] of set) {
      const all = [...t].every((z) => ob.includes(z) || pb.includes(z));
      const shared = [...t].some((z) => ob.includes(z)) && [...t].some((z) => pb.includes(z)) && ![...t].every((z) => ob.includes(z)) && ![...t].every((z) => pb.includes(z));
      if (all && shared) {
        crossChart += W.tripleComplete;
        findings.push({ kind, scope: "cross", points: W.tripleComplete, cn, detail: `${t} is completed only by the two charts together (${el} frame). Counted as shared tendency; no transformation is assumed.` });
        break;
      }
    }
  }
  crossChart = clamp(crossChart, -W.crossScale - 2, W.crossScale + W.tripleComplete);
  for (const f of findings) if (f.scope === "cross" && f.points === 0) f.points = Number((crossChart / Math.max(1, findings.filter((x) => x.scope === "cross").length)).toFixed(2));
  let complement = 0;
  for (const [a, b, who] of [[o, p, "pet"], [p, o, "owner"]]) {
    for (const e of a.lacking) {
      const got = Math.min(0.25, b.shares[e]);
      if (got >= 0.12) {
        complement += got * 10;
        findings.push({ kind: "complement", scope: "cross", points: Number((got * 10).toFixed(2)), cn: "\u4E94\u884C\u4E92\u8865", from: who, to: who === "pet" ? "owner" : "pet", detail: `${who === "pet" ? "The pet" : "The owner"} carries ${e}, which the other chart has little of.` });
      }
    }
  }
  complement = Math.min(W.complementMax, complement);
  let useful = 0;
  for (const [a, b, who] of [[o, p, "pet"], [p, o, "owner"]]) {
    if (!a.needs.length) continue;
    const dominant = ELS.reduce((m, e) => b.shares[e] > b.shares[m] ? e : m, "Wood");
    const hit = a.needs.includes(dominant);
    const pts = hit ? W.usefulHit : W.usefulMiss;
    useful += pts;
    findings.push({ kind: "useful-element", scope: "cross", points: pts, cn: hit ? "\u559C" : "\u5FCC", from: who, to: who === "pet" ? "owner" : "pet", detail: `${who === "pet" ? "The pet's" : "The owner's"} dominant ${dominant} is ${hit ? "what" : "not what"} the other's ${a.strength} Day Master is looking for.` });
  }
  const elements = complement + useful;
  if (!o.strengthKnown || !p.strengthKnown) notes.push("A month pillar is unavailable for one chart, so its Day Master strength is treated as balanced.");
  if (!owner.hour || !pet.hour) notes.push("At least one Hour Pillar is unavailable. Cross-chart interactions are averaged over the pillars that exist; nothing is assumed for the missing one.");
  const raw = dayMasters + polarity + dayBranches + crossChart + elements;
  const score = clamp(Math.round(W.center + (raw - W.offset) * W.scale), 0, 100);
  findings.sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  return { methodVersion: METHOD_VERSION, score, raw, components: { dayMasters, dayBranches, crossChart, elements, polarity }, owner: o, pet: p, findings, direction, available: { owner: oAvail, pet: pAvail }, notes };
}

// src/compatibility/archetypes.ts
var SELECTION_VERSION = "2.0.0";
var ARCHETYPE_IDS = [
  "anchor_explorer",
  "partners_in_crime",
  "guardian_free_spirit",
  "quiet_soulmates",
  "teacher_troublemaker",
  "dynamic_duo",
  "royalty_servant",
  "two_stubborn_souls",
  "protector_dreamer",
  "unexpected_best_friends"
];
var EXPRESSIVE = /* @__PURE__ */ new Set(["Wood", "Fire"]);
function selectArchetype(a) {
  const points = Object.fromEntries(ARCHETYPE_IDS.map((id2) => [id2, 0]));
  const basis = [];
  const give = (cn, rule, gives) => {
    basis.push({ cn, rule, gives });
    for (const [k, v] of Object.entries(gives)) points[k] += v;
  };
  const { owner: o, pet: p, direction: d } = a;
  const day = (k) => a.findings.some((f) => f.scope === "day" && f.kind === k);
  const cross = (k) => a.findings.filter((f) => f.scope === "cross" && f.kind === k).length;
  const samePolarity = o.yang === p.yang;
  const complement = cross("complement") > 0;
  if (day("day-master-combine")) give("\u5929\u5E72\u4E94\u5408", "Day Masters combine", { quiet_soulmates: 5, dynamic_duo: 4 });
  else if (d.sameElement) {
    give("\u540C\u6C14", "Day Masters share an element", { partners_in_crime: 3, quiet_soulmates: 3, two_stubborn_souls: 3 });
    if (o.dayMaster === p.dayMaster) give("\u540C\u6C14", "identical Day Master stems", { two_stubborn_souls: 2 });
    if (o.strength === "strong" && p.strength === "strong") give("\u540C\u6C14", "both Day Masters strong: reinforced rigidity", { two_stubborn_souls: 3 });
    if (EXPRESSIVE.has(o.element)) give("\u540C\u6C14", "shared expressive element (Wood or Fire)", { partners_in_crime: 2 });
    else give("\u540C\u6C14", "shared quieter element (Earth, Metal or Water)", { quiet_soulmates: 2 });
    if (o.yang && p.yang) give("\u9634\u9633", "both Yang", { partners_in_crime: 1 });
    if (!o.yang && !p.yang) give("\u9634\u9633", "both Yin", { quiet_soulmates: 1 });
  } else if (d.ownerSupportsPet) {
    give("\u76F8\u751F", "owner nourishes pet", { royalty_servant: 4, protector_dreamer: 4, dynamic_duo: 2, anchor_explorer: 2 });
    if (p.strength === "strong") give("\u76F8\u751F", "the pet is already strong: support beyond need", { royalty_servant: 3 });
    if (p.strength === "weak") give("\u76F8\u751F", "the pet is weak: the nourishment is needed", { protector_dreamer: 3 });
    if (p.strength === "balanced") give("\u76F8\u751F", "the pet is balanced", { dynamic_duo: 1 });
    if (!p.yang) give("\u9634\u9633", "Yin pet receiving", { protector_dreamer: 1 });
    else give("\u9634\u9633", "Yang pet receiving", { royalty_servant: 1 });
  } else if (d.petSupportsOwner) {
    give("\u76F8\u751F", "pet nourishes owner", { dynamic_duo: 3, anchor_explorer: 3, protector_dreamer: 2, partners_in_crime: 2 });
    if (samePolarity) give("\u9634\u9633", "same polarity: an even exchange", { dynamic_duo: 1 });
    else give("\u9634\u9633", "opposite polarity: different rhythms", { anchor_explorer: 1.5 });
    if (o.strength === "weak") give("\u76F8\u751F", "the owner is weak: the pet steadies", { protector_dreamer: 2 });
    if (EXPRESSIVE.has(o.element) && EXPRESSIVE.has(p.element)) give("\u76F8\u751F", "mutually reinforcing expressive elements", { partners_in_crime: 3 });
  } else if (d.ownerRegulatesPet) {
    give("\u76F8\u514B", "owner regulates pet", { guardian_free_spirit: 5, teacher_troublemaker: 4, anchor_explorer: 1 });
    if (p.strength === "strong") give("\u76F8\u514B", "a strong pet meets the structure with initiative", { teacher_troublemaker: 2 });
    else give("\u76F8\u514B", "the pet is not strong: structure reads as care", { guardian_free_spirit: 1 });
    if (samePolarity) give("\u9634\u9633", "same polarity: more direct regulation", { teacher_troublemaker: 1 });
    else give("\u9634\u9633", "opposite polarity: softer regulation", { guardian_free_spirit: 1 });
  } else {
    give("\u76F8\u514B", "pet regulates owner", { royalty_servant: 5, unexpected_best_friends: 2, teacher_troublemaker: 1 });
  }
  if (day("branch-combine")) give("\u516D\u5408", "Day Branches combine", { quiet_soulmates: 3, dynamic_duo: 3 });
  if (day("branch-trine")) give("\u4E09\u5408", "Day Branches belong to one trine (\u534A\u5408)", { partners_in_crime: 2, dynamic_duo: 2 });
  if (day("branch-direction")) give("\u4E09\u4F1A", "Day Branches belong to one direction (\u534A\u4F1A)", { partners_in_crime: 2 });
  if (day("branch-same")) give("\u540C\u652F", "same Day Branch", { quiet_soulmates: 1, two_stubborn_souls: 1 });
  if (day("branch-clash")) give("\u516D\u51B2", "Day Branches clash", { teacher_troublemaker: 4, unexpected_best_friends: 4 });
  if (day("branch-punish")) give("\u76F8\u5211", "Day Branches punish", { two_stubborn_souls: 5 });
  if (day("branch-harm")) give("\u76F8\u5BB3", "Day Branches harm", { unexpected_best_friends: 4 });
  if (day("branch-break")) give("\u76F8\u7834", "Day Branches break", { unexpected_best_friends: 3 });
  const cap = (n, per, max) => Math.min(max, n * per);
  const nCombine = cross("branch-combine") + cross("stem-combine"), nTrine = cross("branch-trine") + cross("branch-direction");
  const nClash = cross("branch-clash"), nPunish = cross("branch-punish"), nHarm = cross("branch-harm") + cross("branch-break");
  if (nCombine) give("\u516D\u5408", `${nCombine} combination(s) between other pillars`, { dynamic_duo: cap(nCombine, 0.5, 1), quiet_soulmates: cap(nCombine, 0.5, 1) });
  if (nTrine) give("\u4E09\u5408", `${nTrine} half-trine or half-direction link(s) between other pillars`, { partners_in_crime: cap(nTrine, 0.25, 1) });
  if (cross("trine-complete")) give("\u4E09\u5408", "a trine completed only by both charts together", { partners_in_crime: 1, dynamic_duo: 1 });
  if (cross("direction-complete")) give("\u4E09\u4F1A", "a direction completed only by both charts together", { partners_in_crime: 1 });
  if (nClash) give("\u516D\u51B2", `${nClash} clash(es) between other pillars`, { teacher_troublemaker: cap(nClash, 0.5, 1), unexpected_best_friends: cap(nClash, 0.25, 1) });
  if (nPunish) give("\u76F8\u5211", `${nPunish} punishment(s) between other pillars`, { two_stubborn_souls: cap(nPunish, 0.5, 1) });
  if (nHarm) give("\u76F8\u5BB3", `${nHarm} harm or break relation(s) between other pillars`, { unexpected_best_friends: cap(nHarm, 0.25, 1) });
  const supportive = day("branch-combine") || day("branch-trine") || nCombine >= 2;
  const conflicting = day("branch-clash") || day("branch-harm") || day("branch-break") || nClash >= 2;
  if (supportive && conflicting) give("\u6DF7\u5408", "supportive and conflicting interactions together", { unexpected_best_friends: 2 });
  if (complement) give("\u4E94\u884C\u4E92\u8865", "one chart carries an element the other has little of", { anchor_explorer: 2, dynamic_duo: 1, protector_dreamer: 1 });
  if (!samePolarity && !d.sameElement && complement) give("\u9634\u9633", "different rhythms with complementary elements", { anchor_explorer: 1 });
  let id = ARCHETYPE_IDS[0];
  for (const k of ARCHETYPE_IDS) if (points[k] > points[id]) id = k;
  return { id, points, basis };
}

// src/breeds/manifest.ts
var DOG_ASSETS = {
  "akita": "akita",
  "australian shepherd": "australian-shepherd",
  "border collie": "border-collie",
  "cavalier king charles spaniel": "cavalier-king-charles-spaniel",
  "cocker spaniel": "cocker-spaniel",
  "doberman": "doberman",
  "german shepherd": "german-shepherd",
  "golden retriever": "golden-retriever",
  "labrador retriever": "labrador-retriever",
  "poodle": "poodle",
  "rottweiler": "rottweiler",
  "samoyed": "samoyed",
  "shetland sheepdog": "shetland-sheepdog",
  "shiba inu": "shiba-inu",
  "siberian husky": "siberian-husky",
  // in the sheet but not referenced by any Day Pillar entry
  "corgi": "corgi",
  "bichon frise": "bichon-frise",
  "miniature schnauzer": "miniature-schnauzer",
  "french bulldog": "french-bulldog",
  "pug": "pug",
  "boxer": "boxer",
  "dalmatian": "dalmatian",
  "beagle": "beagle",
  "dachshund": "dachshund",
  "pomeranian": "pomeranian",
  "chihuahua": "chihuahua",
  "maltese": "maltese",
  "yorkshire terrier": "yorkshire-terrier",
  // referenced by the Day Pillar library, no art supplied
  "afghan hound": null,
  "basset hound": null,
  "belgian malinois": null,
  "belgian tervuren": null,
  "bernese mountain dog": null,
  "great pyrenees": null,
  "italian greyhound": null,
  "newfoundland": null,
  "rhodesian ridgeback": null,
  "saint bernard": null,
  "saluki": null,
  "vizsla": null,
  "whippet": null
};
var CAT_ASSETS = {
  "ragdoll": "ragdoll",
  "siamese": "siamese",
  "british shorthair": "british-shorthair",
  "maine coon": "maine-coon",
  // referenced by the Day Pillar library, no confirmed art
  "abyssinian": null,
  "bengal": null,
  "birman": null,
  "norwegian forest cat": null,
  "oriental shorthair": null,
  "persian": null,
  "russian blue": null,
  "savannah": null,
  "scottish fold": null,
  "siberian": null,
  "turkish angora": null
};
var ALIASES = {
  "standard poodle": "poodle",
  "toy poodle": "poodle",
  "miniature poodle": "poodle",
  "japanese akita": "akita",
  "akita inu": "akita",
  "american akita": "akita",
  "doberman pinscher": "doberman",
  "dobermann": "doberman",
  "labrador": "labrador retriever",
  "lab": "labrador retriever",
  "golden": "golden retriever",
  "husky": "siberian husky",
  "sheltie": "shetland sheepdog",
  "shiba": "shiba inu",
  "aussie": "australian shepherd",
  "cavalier": "cavalier king charles spaniel",
  "german shepherd dog": "german shepherd",
  "alsatian": "german shepherd",
  "st bernard": "saint bernard",
  "st. bernard": "saint bernard",
  "pyrenean mountain dog": "great pyrenees",
  "pembroke welsh corgi": "corgi",
  "welsh corgi": "corgi",
  "schnauzer": "miniature schnauzer",
  "yorkie": "yorkshire terrier",
  "frenchie": "french bulldog",
  "savannah cat": "savannah",
  "siberian cat": "siberian",
  "norwegian forest": "norwegian forest cat",
  "british blue": "british shorthair"
};
function normalizeBreed(label) {
  const key = label.normalize("NFKC").toLowerCase().replace(/[’']/g, "").replace(/[^a-z. ]+/g, " ").replace(/\s+/g, " ").trim();
  return ALIASES[key] ?? key;
}
function portraitFor(species, label) {
  const canonical = normalizeBreed(label);
  const table = species === "dog" ? DOG_ASSETS : CAT_ASSETS;
  const known = Object.prototype.hasOwnProperty.call(table, canonical);
  const assetId = known ? table[canonical] : null;
  return { label, canonical, assetId, path: assetId ? `assets/breeds/${species}s/${assetId}.webp` : null, known };
}

// server/content/libraries/year.json
var year_default = {
  library: "year",
  sourceFile: "Hachi_01_Year_Childhood.docx",
  sourceSha256: "664ff229d0645becbe7b2df483f8907bc11822ed2c2c5655bafdccca065742c5",
  documentTitle: "Childhood and family roots",
  introduction: [
    "The Year Pillar symbolizes ancestry, biological parents and early security. These symbolic readings are for entertainment, not evidence of actual ancestry, breed, behavior or future events."
  ],
  count: 60,
  entries: {
    \u7532\u5B50: {
      ganzhi: "\u7532\u5B50",
      text: "\u7532 is Yang Wood, like a growing tree, while \u5B50 represents Yang Water, like winter water. Water nourishes Wood, suggesting steady emotional nourishment and room to develop. As a baby, your pet often peeks around corners before entering a room. It bonds at its own pace. Its biological mother may be gentle but watchful. Its biological father may be goofy and often starting trouble. An ideal caregiver is patient and observant. Your pet needs predictable routines and frequent check ins. It wants to know you'll come back."
    },
    \u4E59\u4E11: {
      ganzhi: "\u4E59\u4E11",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u4E11 represents Yin Earth, like cold winter soil. Wood regulates Earth, suggesting a desire to establish control when surroundings feel unpredictable. As a baby, your pet often follows others at a comfortable distance. Always nearby. Rarely on top of you. It bonds slowly and tends to stay close. Its biological mother may be nurturing and routine driven. Its biological father may be calm and dependable. An ideal caregiver is protective and steady. Your pet needs consistency more than excitement."
    },
    \u4E19\u5BC5: {
      ganzhi: "\u4E19\u5BC5",
      text: "\u4E19 is Yang Fire, like sunlight, while \u5BC5 represents Yang Wood, like early spring growth. Wood nourishes Fire, suggesting steady emotional nourishment and room to develop. As a baby, your pet often runs first and asks questions rarely. It bonds at its own pace. Its biological mother may be adventurous. Its biological father may be the reason the adventure happened. An ideal caregiver may encourage exploration. Your pet needs stimulation, movement, and a little supervision before it accidentally joins a pirate crew."
    },
    \u4E01\u536F: {
      ganzhi: "\u4E01\u536F",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u536F represents Yin Wood, like spring foliage. Wood nourishes Fire, suggesting steady emotional nourishment and room to develop. As a baby, your pet often watches faces more than toys and somehow knows who is sad. It bonds quickly with one special person. Its biological mother may be elegant and affectionate. Its biological father may be gentle and protective. An ideal caregiver is emotionally intuitive. Your pet needs reassurance and lots of gentle affection."
    },
    \u620A\u8FB0: {
      ganzhi: "\u620A\u8FB0",
      text: "\u620A is Yang Earth, like a mountain, while \u8FB0 represents Yang Earth, like moist spring soil. Earth reinforces Earth, suggesting early confidence and a strong sense of personal preference. As a baby, your pet often acts older than the other babies and supervises playtime. It bonds at its own pace. Its biological mother may be practical and confident. Its biological father may be proud and slightly dramatic. An ideal caregiver may provide structure and encouragement. Your pet needs responsibility and praise."
    },
    \u5DF1\u5DF3: {
      ganzhi: "\u5DF1\u5DF3",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u5DF3 represents Yin Fire, like early summer heat. Fire nourishes Earth, suggesting steady emotional nourishment and room to develop. As a baby, your pet often learns where snacks are stored before learning its own name. It bonds selectively but very strongly. Its biological mother may be clever and resourceful. Its biological father may be mischievous and inventive. An ideal caregiver may encourage independence. Your pet needs stimulation and things to solve."
    },
    \u5E9A\u5348: {
      ganzhi: "\u5E9A\u5348",
      text: "\u5E9A is Yang Metal, like forged steel, while \u5348 represents Yang Fire, like noon sunlight. Fire restrains Metal, suggesting early tension between personal impulses and outside expectations. As a baby, your pet often charges into situations with complete confidence. It bonds quickly because it immediately adopts its human. Its biological mother may be fearless and energetic. Its biological father may be loud and playful. An ideal caregiver is active and supportive. Your pet needs exercise and a sense of purpose."
    },
    \u8F9B\u672A: {
      ganzhi: "\u8F9B\u672A",
      text: "\u8F9B is Yin Metal, like polished metal, while \u672A represents Yin Earth, like warm summer soil. Earth nourishes Metal, suggesting steady emotional nourishment and room to develop. As a baby, your pet somehow develops preferences before everyone else. It bonds gradually after deciding you meet its standards. Its biological mother may be graceful and selective. Its biological father may be charming and relaxed. An ideal caregiver is respectful rather than controlling. Your pet needs comfort and choices."
    },
    \u58EC\u7533: {
      ganzhi: "\u58EC\u7533",
      text: "\u58EC is Yang Water, like the ocean, while \u7533 represents Yang Metal, like early autumn metal. Metal nourishes Water, suggesting steady emotional nourishment and room to develop. As a baby, your pet often escapes places it should not escape from. It bonds through games and shared adventures. Its biological mother may be intelligent and adaptable. Its biological father may be a lovable troublemaker. An ideal caregiver may enjoy problem solving. Your pet needs challenges and novelty."
    },
    \u7678\u9149: {
      ganzhi: "\u7678\u9149",
      text: "\u7678 is Yin Water, like gentle rain, while \u9149 represents Yin Metal, like refined autumn metal. Metal nourishes Water, suggesting steady emotional nourishment and room to develop. As a baby, your pet often notices who entered the room first. It bonds quickly with calm and kind people. Its biological mother may be elegant and attentive. Its biological father may be sweet and slightly anxious. An ideal caregiver is nurturing and emotionally aware. Your pet needs reassurance and peaceful routines."
    },
    \u7532\u620C: {
      ganzhi: "\u7532\u620C",
      text: "\u7532 is Yang Wood, like a growing tree, while \u620C represents Yang Earth, like dry autumn soil. Wood regulates Earth, suggesting a desire to establish control when surroundings feel unpredictable. As a baby, your pet often follows the older pets around like a tiny security guard. It bonds at its own pace. Its biological mother may be dependable and calm. Its biological father may be protective and slightly dramatic. An ideal caregiver is responsible and encouraging. Your pet needs purpose and praise."
    },
    \u4E59\u4EA5: {
      ganzhi: "\u4E59\u4EA5",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u4EA5 represents Yin Water, like deep winter water. Water nourishes Wood, suggesting steady emotional nourishment and room to develop. As a baby, your pet often falls asleep touching someone. It bonds slowly but deeply. Its biological mother may be affectionate and intuitive. Its biological father may be sweet but absent minded. An ideal caregiver is nurturing and emotionally available. Your pet needs closeness and reassurance."
    },
    \u4E19\u5B50: {
      ganzhi: "\u4E19\u5B50",
      text: "\u4E19 is Yang Fire, like sunlight, while \u5B50 represents Yang Water, like winter water. Water restrains Fire, suggesting early tension between personal impulses and outside expectations. As a baby, your pet often introduces itself to strangers before checking with you. It bonds at its own pace. Its biological mother may be energetic and social. Its biological father may be curious and chaotic. An ideal caregiver is optimistic and adventurous. Your pet needs novelty and attention."
    },
    \u4E01\u4E11: {
      ganzhi: "\u4E01\u4E11",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u4E11 represents Yin Earth, like cold winter soil. Fire nourishes Earth, directing energy outward, suggesting a childhood spent reaching outward for connection or stimulation. As a baby, your pet often watches first and joins later. It bonds after trust is earned. Its biological mother may be elegant and patient. Its biological father may be quiet and dependable. An ideal caregiver is gentle and consistent. Your pet needs stability and soft routines."
    },
    \u620A\u5BC5: {
      ganzhi: "\u620A\u5BC5",
      text: "\u620A is Yang Earth, like a mountain, while \u5BC5 represents Yang Wood, like early spring growth. Wood restrains Earth, suggesting early tension between personal impulses and outside expectations. As a baby, your pet often thinks every game is a competition. It bonds quickly through shared adventures. Its biological mother may be confident and fearless. Its biological father may be goofy and loud. An ideal caregiver is supportive and empowering. Your pet needs challenges and room to grow."
    },
    \u5DF1\u536F: {
      ganzhi: "\u5DF1\u536F",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u536F represents Yin Wood, like spring foliage. Wood restrains Earth, suggesting early tension between personal impulses and outside expectations. As a baby, your pet often follows its favorite human from room to room. It bonds at its own pace. Its biological mother may be nurturing and warm. Its biological father may be playful and affectionate. An ideal caregiver is attentive and emotionally aware. Your pet needs affection and harmony."
    },
    \u5E9A\u8FB0: {
      ganzhi: "\u5E9A\u8FB0",
      text: "\u5E9A is Yang Metal, like forged steel, while \u8FB0 represents Yang Earth, like moist spring soil. Earth nourishes Metal, suggesting steady emotional nourishment and room to develop. As a baby, your pet often figures things out nobody taught it. It bonds through respect more than cuddles. Its biological mother may be intelligent and watchful. Its biological father may be resourceful and stubborn. An ideal caregiver may admire independence. Your pet needs stimulation and freedom."
    },
    \u8F9B\u5DF3: {
      ganzhi: "\u8F9B\u5DF3",
      text: "\u8F9B is Yin Metal, like polished metal, while \u5DF3 represents Yin Fire, like early summer heat. Fire restrains Metal, suggesting early tension between personal impulses and outside expectations. As a baby, your pet often wants the best seat in the room. It bonds quickly if admired properly. Its biological mother may be beautiful and selective. Its biological father may be charming and mischievous. An ideal caregiver may spoil a little. Your pet needs attention and enrichment."
    },
    \u58EC\u5348: {
      ganzhi: "\u58EC\u5348",
      text: "\u58EC is Yang Water, like the ocean, while \u5348 represents Yang Fire, like noon sunlight. Water regulates Fire, suggesting a desire to establish control when surroundings feel unpredictable. As a baby, your pet rarely seems tired. It bonds quickly and dramatically. Its biological mother may be adventurous and energetic. Its biological father may be the reason nobody can relax. An ideal caregiver is active and enthusiastic. Your pet needs movement and excitement."
    },
    \u7678\u672A: {
      ganzhi: "\u7678\u672A",
      text: "\u7678 is Yin Water, like gentle rain, while \u672A represents Yin Earth, like warm summer soil. Earth restrains Water, suggesting early tension between personal impulses and outside expectations. As a baby, your pet often checks on everyone before settling down. It bonds softly and naturally. Its biological mother may be nurturing and calm. Its biological father may be friendly and patient. An ideal caregiver is caring and emotionally supportive. Your pet needs connection and a peaceful home."
    },
    \u7532\u7533: {
      ganzhi: "\u7532\u7533",
      text: "\u7532 is Yang Wood, like a growing tree, while \u7533 represents Yang Metal, like early autumn metal. Metal restrains Wood, suggesting early tension between personal impulses and outside expectations. As a baby, your pet often learns how gates work far too early. It bonds through games before cuddles. Its biological mother may be sharp and adaptable. Its biological father may be a lovable troublemaker. An ideal caregiver may encourage curiosity. Your pet needs challenges and things to figure out."
    },
    \u4E59\u9149: {
      ganzhi: "\u4E59\u9149",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u9149 represents Yin Metal, like refined autumn metal. Metal restrains Wood, suggesting early tension between personal impulses and outside expectations. As a baby, your pet somehow stays clean while causing drama. It bonds slowly but chooses its person carefully. Its biological mother may be elegant and selective. Its biological father may be charming and relaxed. An ideal caregiver may appreciate the finer things. Your pet needs comfort and emotional consistency."
    },
    \u4E19\u620C: {
      ganzhi: "\u4E19\u620C",
      text: "\u4E19 is Yang Fire, like sunlight, while \u620C represents Yang Earth, like dry autumn soil. Fire nourishes Earth, directing energy outward, suggesting a childhood spent reaching outward for connection or stimulation. As a baby, your pet often wants every living creature in one room. It bonds almost immediately. Its biological mother may be warm and welcoming. Its biological father may be playful and protective. An ideal caregiver may create a strong sense of family. Your pet needs companionship and inclusion."
    },
    \u4E01\u4EA5: {
      ganzhi: "\u4E01\u4EA5",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u4EA5 represents Yin Water, like deep winter water. Water restrains Fire, suggesting early tension between personal impulses and outside expectations. As a baby, your pet often falls asleep staring at its favorite human. It bonds deeply but worries easily. Its biological mother may be gentle and intuitive. Its biological father may be sweet and dreamy. An ideal caregiver is emotionally sensitive. Your pet needs reassurance and quiet affection."
    },
    \u620A\u5B50: {
      ganzhi: "\u620A\u5B50",
      text: "\u620A is Yang Earth, like a mountain, while \u5B50 represents Yang Water, like winter water. Earth regulates Water, suggesting a desire to establish control when surroundings feel unpredictable. As a baby, your pet often watches everything before making a move. It bonds steadily rather than suddenly. Its biological mother may be practical and calm. Its biological father may be thoughtful and dependable. An ideal caregiver is patient and grounded. Your pet needs routines and trust."
    },
    \u5DF1\u4E11: {
      ganzhi: "\u5DF1\u4E11",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u4E11 represents Yin Earth, like cold winter soil. Earth reinforces Earth, suggesting early confidence and a strong sense of personal preference. As a baby, your pet often returns to the same sleeping spot. It bonds slowly but permanently. Its biological mother may be nurturing and organized. Its biological father may be steady and predictable. An ideal caregiver is reliable and protective. Your pet needs consistency and emotional security."
    },
    \u5E9A\u5BC5: {
      ganzhi: "\u5E9A\u5BC5",
      text: "\u5E9A is Yang Metal, like forged steel, while \u5BC5 represents Yang Wood, like early spring growth. Metal regulates Wood, suggesting a desire to establish control when surroundings feel unpredictable. As a baby, your pet often acts brave before it actually is. It bonds quickly through shared adventures. Its biological mother may be fearless and active. Its biological father may be competitive and loud. An ideal caregiver may encourage confidence. Your pet needs challenges and encouragement."
    },
    \u8F9B\u536F: {
      ganzhi: "\u8F9B\u536F",
      text: "\u8F9B is Yin Metal, like polished metal, while \u536F represents Yin Wood, like spring foliage. Metal regulates Wood, suggesting a desire to establish control when surroundings feel unpredictable. As a baby, your pet often wants affection but approaches politely. It bonds once trust forms. Its biological mother may be graceful and affectionate. Its biological father may be calm and charming. An ideal caregiver is gentle and emotionally aware. Your pet needs patience and kindness."
    },
    \u58EC\u8FB0: {
      ganzhi: "\u58EC\u8FB0",
      text: "\u58EC is Yang Water, like the ocean, while \u8FB0 represents Yang Earth, like moist spring soil. Earth restrains Water, suggesting early tension between personal impulses and outside expectations. As a baby, your pet often disappears and reappears in impossible places. It bonds at its own pace. Its biological mother may be adventurous and independent. Its biological father may be curious and clever. An ideal caregiver may value freedom and exploration. Your pet needs space and discovery."
    },
    \u7678\u5DF3: {
      ganzhi: "\u7678\u5DF3",
      text: "\u7678 is Yin Water, like gentle rain, while \u5DF3 represents Yin Fire, like early summer heat. Water regulates Fire, suggesting a desire to establish control when surroundings feel unpredictable. As a baby, your pet often studies everyone before joining the game. It bonds slowly, then becomes inseparable. Its biological mother may be observant and intelligent. Its biological father may be mischievous and creative. An ideal caregiver may respect individuality. Your pet needs trust and mental stimulation."
    },
    \u7532\u5348: {
      ganzhi: "\u7532\u5348",
      text: "\u7532 is Yang Wood, like a growing tree, while \u5348 represents Yang Fire, like noon sunlight. Wood nourishes Fire, directing energy outward, suggesting a childhood spent reaching outward for connection or stimulation. As a baby, your pet often thinks every stranger is a future friend. It bonds at its own pace. Its biological mother may be adventurous and outgoing. Its biological father may be goofy and fearless. An ideal caregiver is optimistic and encouraging. Your pet needs activity and attention."
    },
    \u4E59\u672A: {
      ganzhi: "\u4E59\u672A",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u672A represents Yin Earth, like warm summer soil. Wood regulates Earth, suggesting a desire to establish control when surroundings feel unpredictable. As a baby, your pet often follows its favorite human everywhere without making a sound. It bonds naturally and steadily. Its biological mother may be nurturing and gentle. Its biological father may be patient and affectionate. An ideal caregiver is warm and protective. Your pet needs closeness and reassurance."
    },
    \u4E19\u7533: {
      ganzhi: "\u4E19\u7533",
      text: "\u4E19 is Yang Fire, like sunlight, while \u7533 represents Yang Metal, like early autumn metal. Fire regulates Metal, suggesting a desire to establish control when surroundings feel unpredictable. As a baby, your pet often turns every object into an experiment. It bonds through play before cuddles. Its biological mother may be energetic and resourceful. Its biological father may be chaotic and entertaining. An ideal caregiver may enjoy curiosity and learning. Your pet needs puzzles and stimulation."
    },
    \u4E01\u9149: {
      ganzhi: "\u4E01\u9149",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u9149 represents Yin Metal, like refined autumn metal. Fire regulates Metal, suggesting a desire to establish control when surroundings feel unpredictable. As a baby, your pet somehow looks adorable while causing trouble. It bonds quickly if it feels admired. Its biological mother may be elegant and affectionate. Its biological father may be charming and playful. An ideal caregiver may spoil a little. Your pet needs praise and attention."
    },
    \u620A\u620C: {
      ganzhi: "\u620A\u620C",
      text: "\u620A is Yang Earth, like a mountain, while \u620C represents Yang Earth, like dry autumn soil. Earth reinforces Earth, suggesting early confidence and a strong sense of personal preference. As a baby, your pet often patrols rooms more than it actually plays. It bonds through trust and consistency. Its biological mother may be dependable and calm. Its biological father may be protective and proud. An ideal caregiver may provide structure and support. Your pet needs purpose and security."
    },
    \u5DF1\u4EA5: {
      ganzhi: "\u5DF1\u4EA5",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u4EA5 represents Yin Water, like deep winter water. Earth regulates Water, suggesting a desire to establish control when surroundings feel unpredictable. As a baby, your pet often wants somebody nearby when sleeping. It bonds at its own pace. Its biological mother may be nurturing and intuitive. Its biological father may be gentle and easygoing. An ideal caregiver is emotionally supportive. Your pet needs affection and emotional safety."
    },
    \u5E9A\u5B50: {
      ganzhi: "\u5E9A\u5B50",
      text: "\u5E9A is Yang Metal, like forged steel, while \u5B50 represents Yang Water, like winter water. Metal nourishes Water, directing energy outward, suggesting a childhood spent reaching outward for connection or stimulation. As a baby, your pet often acts independent long before it actually is. It bonds quietly over time. Its biological mother may be strong and practical. Its biological father may be adventurous and stubborn. An ideal caregiver may encourage resilience. Your pet needs confidence and patience."
    },
    \u8F9B\u4E11: {
      ganzhi: "\u8F9B\u4E11",
      text: "\u8F9B is Yin Metal, like polished metal, while \u4E11 represents Yin Earth, like cold winter soil. Earth nourishes Metal, suggesting steady emotional nourishment and room to develop. As a baby, your pet often prefers observing over joining. It bonds slowly but very deeply. Its biological mother may be graceful and routine driven. Its biological father may be reliable and calm. An ideal caregiver is patient and respectful. Your pet needs predictability and trust."
    },
    \u58EC\u5BC5: {
      ganzhi: "\u58EC\u5BC5",
      text: "\u58EC is Yang Water, like the ocean, while \u5BC5 represents Yang Wood, like early spring growth. Water nourishes Wood, directing energy outward, suggesting a childhood spent reaching outward for connection or stimulation. As a baby, your pet often charges into situations with zero planning. It bonds almost immediately through adventure. Its biological mother may be fearless and energetic. Its biological father may be the reason everyone is exhausted. An ideal caregiver may encourage exploration. Your pet needs movement and freedom."
    },
    \u7678\u536F: {
      ganzhi: "\u7678\u536F",
      text: "\u7678 is Yin Water, like gentle rain, while \u536F represents Yin Wood, like spring foliage. Water nourishes Wood, directing energy outward, suggesting a childhood spent reaching outward for connection or stimulation. As a baby, your pet often checks everyone's mood before deciding how to act. It bonds quickly with kind people. Its biological mother may be affectionate and elegant. Its biological father may be playful and sweet. An ideal caregiver is emotionally aware and nurturing. Your pet needs harmony and gentle affection."
    },
    \u7532\u8FB0: {
      ganzhi: "\u7532\u8FB0",
      text: "\u7532 is Yang Wood, like a growing tree, while \u8FB0 represents Yang Earth, like moist spring soil. Wood regulates Earth, suggesting a desire to establish control when surroundings feel unpredictable. As a baby, your pet often disappears into corners and returns carrying something nobody remembers losing. It bonds after a period of observation. Its biological mother may be wise and watchful. Its biological father may be curious and adventurous. An ideal caregiver is patient and fascinated by quirks. Your pet needs exploration and room to wonder."
    },
    \u4E59\u5DF3: {
      ganzhi: "\u4E59\u5DF3",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u5DF3 represents Yin Fire, like early summer heat. Wood nourishes Fire, directing energy outward, suggesting a childhood spent reaching outward for connection or stimulation. As a baby, your pet often watches the room before making its move. It bonds slowly, then suddenly becomes attached everywhere you go. Its biological mother may be clever and adaptable. Its biological father may be mischievous and charming. An ideal caregiver may respect individuality. Your pet needs trust and mental stimulation."
    },
    \u4E19\u5348: {
      ganzhi: "\u4E19\u5348",
      text: "\u4E19 is Yang Fire, like sunlight, while \u5348 represents Yang Fire, like noon sunlight. Fire reinforces Fire, suggesting early confidence and a strong sense of personal preference. As a baby, your pet often wakes up ready to party before everyone else. It bonds at its own pace. Its biological mother may be outgoing and energetic. Its biological father may be the reason nobody can sit still. An ideal caregiver is playful and encouraging. Your pet needs adventure and attention."
    },
    \u4E01\u672A: {
      ganzhi: "\u4E01\u672A",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u672A represents Yin Earth, like warm summer soil. Fire nourishes Earth, directing energy outward, suggesting a childhood spent reaching outward for connection or stimulation. As a baby, your pet often prefers cuddles over chaos and naps over competition. It bonds quickly with gentle people. Its biological mother may be affectionate and graceful. Its biological father may be calm and dependable. An ideal caregiver is nurturing and emotionally available. Your pet needs affection and stability."
    },
    \u620A\u7533: {
      ganzhi: "\u620A\u7533",
      text: "\u620A is Yang Earth, like a mountain, while \u7533 represents Yang Metal, like early autumn metal. Earth nourishes Metal, directing energy outward, suggesting a childhood spent reaching outward for connection or stimulation. As a baby, your pet often figures out games before the instructions are finished. It bonds through respect more than baby talk. Its biological mother may be practical and intelligent. Its biological father may be resourceful and slightly sneaky. An ideal caregiver may admire competence. Your pet needs challenges and opportunities to succeed."
    },
    \u5DF1\u9149: {
      ganzhi: "\u5DF1\u9149",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u9149 represents Yin Metal, like refined autumn metal. Earth nourishes Metal, directing energy outward, suggesting a childhood spent reaching outward for connection or stimulation. As a baby, your pet often develops favorite spots, favorite people, and favorite opinions immediately. It bonds steadily but becomes very loyal. Its biological mother may be elegant and organized. Its biological father may be relaxed and charming. An ideal caregiver is attentive and thoughtful. Your pet needs comfort and consistency."
    },
    \u5E9A\u620C: {
      ganzhi: "\u5E9A\u620C",
      text: "\u5E9A is Yang Metal, like forged steel, while \u620C represents Yang Earth, like dry autumn soil. Earth nourishes Metal, suggesting steady emotional nourishment and room to develop. As a baby, your pet often appoints itself assistant manager of the household. It bonds quickly once it decides you belong to its team. Its biological mother may be strong and protective. Its biological father may be brave and playful. An ideal caregiver is supportive and dependable. Your pet needs responsibility and praise."
    },
    \u8F9B\u4EA5: {
      ganzhi: "\u8F9B\u4EA5",
      text: "\u8F9B is Yin Metal, like polished metal, while \u4EA5 represents Yin Water, like deep winter water. Metal nourishes Water, directing energy outward, suggesting a childhood spent reaching outward for connection or stimulation. As a baby, your pet often falls asleep touching somebody's foot or tail. It bonds deeply and worries when separated. Its biological mother may be gentle and affectionate. Its biological father may be sweet and dreamy. An ideal caregiver is emotionally sensitive and nurturing. Your pet needs reassurance and closeness."
    },
    \u58EC\u5B50: {
      ganzhi: "\u58EC\u5B50",
      text: "\u58EC is Yang Water, like the ocean, while \u5B50 represents Yang Water, like winter water. Water reinforces Water, suggesting early confidence and a strong sense of personal preference. As a baby, your pet often treats the entire house like unexplored territory. It bonds through shared adventures rather than cuddles. Its biological mother may be adventurous and independent. Its biological father may be chaotic and funny. An ideal caregiver is curious and open minded. Your pet needs freedom and stimulation."
    },
    \u7678\u4E11: {
      ganzhi: "\u7678\u4E11",
      text: "\u7678 is Yin Water, like gentle rain, while \u4E11 represents Yin Earth, like cold winter soil. Earth restrains Water, suggesting early tension between personal impulses and outside expectations. As a baby, your pet often returns to the same safe place after every adventure. It bonds slowly but very deeply. Its biological mother may be nurturing and patient. Its biological father may be reliable and calm. An ideal caregiver is steady and reassuring. Your pet needs security and predictable routines."
    },
    \u7532\u5BC5: {
      ganzhi: "\u7532\u5BC5",
      text: "\u7532 is Yang Wood, like a growing tree, while \u5BC5 represents Yang Wood, like early spring growth. Wood reinforces Wood, suggesting early confidence and a strong sense of personal preference. As a baby, your pet often volunteers for adventures nobody suggested. It bonds fast through shared experiences. Its biological mother may be fearless and active. Its biological father may be goofy and competitive. An ideal caregiver may encourage confidence and independence. Your pet needs challenges and room to grow."
    },
    \u4E59\u536F: {
      ganzhi: "\u4E59\u536F",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u536F represents Yin Wood, like spring foliage. Wood reinforces Wood, suggesting early confidence and a strong sense of personal preference. As a baby, your pet often makes friends before breakfast. It bonds naturally with almost everyone but still picks one favorite person. Its biological mother may be affectionate and social. Its biological father may be playful and sweet. An ideal caregiver is warm and emotionally available. Your pet needs companionship and gentle affection."
    },
    \u4E19\u8FB0: {
      ganzhi: "\u4E19\u8FB0",
      text: "\u4E19 is Yang Fire, like sunlight, while \u8FB0 represents Yang Earth, like moist spring soil. Fire nourishes Earth, directing energy outward, suggesting a childhood spent reaching outward for connection or stimulation. As a baby, your pet somehow becomes the center of attention without trying. It bonds quickly but still keeps a mysterious side. Its biological mother may be confident and charismatic. Its biological father may be adventurous and dramatic. An ideal caregiver may celebrate individuality. Your pet needs stimulation and opportunities to shine."
    },
    \u4E01\u5DF3: {
      ganzhi: "\u4E01\u5DF3",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u5DF3 represents Yin Fire, like early summer heat. Fire reinforces Fire, suggesting early confidence and a strong sense of personal preference. As a baby, your pet often studies people with unsettling accuracy. It bonds deeply with one person and follows them everywhere. Its biological mother may be elegant and intuitive. Its biological father may be clever and mischievous. An ideal caregiver may value emotional connection. Your pet needs trust and meaningful interaction."
    },
    \u620A\u5348: {
      ganzhi: "\u620A\u5348",
      text: "\u620A is Yang Earth, like a mountain, while \u5348 represents Yang Fire, like noon sunlight. Fire nourishes Earth, suggesting steady emotional nourishment and room to develop. As a baby, your pet often acts like the oldest sibling even when it is not. It bonds quickly through teamwork and play. Its biological mother may be dependable and confident. Its biological father may be bold and energetic. An ideal caregiver may encourage responsibility. Your pet needs purpose and encouragement."
    },
    \u5DF1\u672A: {
      ganzhi: "\u5DF1\u672A",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u672A represents Yin Earth, like warm summer soil. Earth reinforces Earth, suggesting early confidence and a strong sense of personal preference. As a baby, your pet often checks where everyone is before relaxing. It bonds steadily and very deeply. Its biological mother may be nurturing and patient. Its biological father may be gentle and affectionate. An ideal caregiver is supportive and family oriented. Your pet needs closeness and emotional security."
    },
    \u5E9A\u7533: {
      ganzhi: "\u5E9A\u7533",
      text: "\u5E9A is Yang Metal, like forged steel, while \u7533 represents Yang Metal, like early autumn metal. Metal reinforces Metal, suggesting early confidence and a strong sense of personal preference. As a baby, your pet often learns household rules mainly to find loopholes. It bonds through games and shared challenges. Its biological mother may be intelligent and resourceful. Its biological father may be a lovable troublemaker. An ideal caregiver may admire cleverness. Your pet needs stimulation and new problems to solve."
    },
    \u8F9B\u9149: {
      ganzhi: "\u8F9B\u9149",
      text: "\u8F9B is Yin Metal, like polished metal, while \u9149 represents Yin Metal, like refined autumn metal. Metal reinforces Metal, suggesting early confidence and a strong sense of personal preference. As a baby, your pet often looks surprisingly put together. It bonds slowly but develops excellent manners. Its biological mother may be graceful and selective. Its biological father may be charming and easygoing. An ideal caregiver is thoughtful and attentive. Your pet needs comfort, beauty, and respect."
    },
    \u58EC\u620C: {
      ganzhi: "\u58EC\u620C",
      text: "\u58EC is Yang Water, like the ocean, while \u620C represents Yang Earth, like dry autumn soil. Earth restrains Water, suggesting early tension between personal impulses and outside expectations. As a baby, your pet often explores confidently but keeps checking that its family is nearby. It bonds quickly while still wanting freedom. Its biological mother may be adventurous and strong. Its biological father may be protective and playful. An ideal caregiver may balance independence with support. Your pet needs both adventure and a safe home base."
    },
    \u7678\u4EA5: {
      ganzhi: "\u7678\u4EA5",
      text: "\u7678 is Yin Water, like gentle rain, while \u4EA5 represents Yin Water, like deep winter water. Water reinforces Water, suggesting early confidence and a strong sense of personal preference. As a baby, your pet often seems unusually wise and emotionally aware. It bonds deeply and often chooses its person very early. Its biological mother may be affectionate and intuitive. Its biological father may be soft hearted and dreamy. An ideal caregiver is nurturing and emotionally present. Your pet needs reassurance, peace, and lots of quiet love."
    }
  }
};

// server/content/libraries/month.json
var month_default = {
  library: "month",
  sourceFile: "Hachi_02_Month_Talents_and_Social_Role.docx",
  sourceSha256: "b909af2e75f15759238b564db040d128c30d3af37b8eb423676bd5f15adc873d",
  documentTitle: "Hachi | Month Pillar \u6708\u67F1",
  introduction: [
    "Talents & Social Role \u2022 60 combinations",
    "The Month Pillar traditionally relates to seasonal influence, development and social achievement. These pet adaptations are symbolic entertainment. The actual seasonal strength of the Day Master requires the complete chart."
  ],
  count: 60,
  entries: {
    \u7532\u5B50: {
      ganzhi: "\u7532\u5B50",
      archetypeTitle: "Household Investigator",
      text: "\u7532 is Yang Wood, like a growing tree, while \u5B50 represents Yang Water, winter water. Water nourishes Wood, symbolizing abilities that develop through absorbing information and building on experience. Your pet may take on the role of the household investigator, with a particular knack for recognizing patterns and tracking changes. It learns well through open ended puzzles rather than repeated drills. During shared activities, it observes the group before joining. Its greatest accomplishment may be mastering the household's operating system without attending a single class."
    },
    \u4E59\u4E11: {
      ganzhi: "\u4E59\u4E11",
      archetypeTitle: "Resource Coordinator",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u4E11 represents Yin Earth, like cold winter soil. Wood regulates Earth, suggesting practical development through managing obstacles and directing effort. Your pet may take on the role of the resource coordinator, with a particular knack for making limited space and resources work well. It learns well through small achievable steps with clear rewards. During shared activities, it finds a practical place in shared activities. Its greatest accomplishment may be making cooperation look like excellent resource management."
    },
    \u4E19\u5BC5: {
      ganzhi: "\u4E19\u5BC5",
      archetypeTitle: "Trailblazer",
      text: "\u4E19 is Yang Fire, like sunlight, while \u5BC5 represents Yang Wood, like early spring growth. Wood nourishes Fire, symbolizing abilities that develop through absorbing information and building on experience. Your pet may take on the role of the trailblazer, with a particular knack for exploring unfamiliar routes and initiating games. It learns well through active demonstrations followed by practice. During shared activities, it often gets the group moving. Its greatest accomplishment may be turning every ordinary outing into an expedition."
    },
    \u4E01\u536F: {
      ganzhi: "\u4E01\u536F",
      archetypeTitle: "Social Ambassador",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u536F represents Yin Wood, like spring foliage. Wood nourishes Fire, symbolizing abilities that develop through absorbing information and building on experience. Your pet may take on the role of the social ambassador, with a particular knack for reading invitations to play and encouraging participation. It learns well through watching successful demonstrations. During shared activities, it helps group activities get underway. Its greatest accomplishment may be making participation feel effortless for everyone."
    },
    \u620A\u8FB0: {
      ganzhi: "\u620A\u8FB0",
      archetypeTitle: "Operations Supervisor",
      text: "\u620A is Yang Earth, like a mountain, while \u8FB0 represents Yang Earth, like moist spring soil. The shared Earth element reinforces practice and specialization, though flexibility may take work. Your pet may take on the role of the operations supervisor, with a particular knack for remembering routines and maintaining order. It learns well through consistent sequences with clear endpoints. During shared activities, it takes a steady coordinating role. Its greatest accomplishment may be keeping household operations on schedule without a salary."
    },
    \u5DF1\u5DF3: {
      ganzhi: "\u5DF1\u5DF3",
      archetypeTitle: "Tactical Planner",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u5DF3 represents Yin Fire, like early summer heat. Fire nourishes Earth, symbolizing abilities that develop through absorbing information and building on experience. Your pet may take on the role of the tactical planner, with a particular knack for finding efficient solutions to unfamiliar tasks. It learns well through short puzzles with changing rules. During shared activities, it waits for a useful opening before acting. Its greatest accomplishment may be solving a challenge with half the effort everyone expected."
    },
    \u5E9A\u5348: {
      ganzhi: "\u5E9A\u5348",
      archetypeTitle: "Athletic Challenger",
      text: "\u5E9A is Yang Metal, like forged steel, while \u5348 represents Yang Fire, like noon sunlight. Fire regulates Metal, suggesting skills sharpened through constraints, feedback and structured challenges. Your pet may take on the role of the athletic challenger, with a particular knack for physical coordination and sustained effort. It learns well through brief structured challenges with recovery breaks. During shared activities, it sets the pace during active games. Its greatest accomplishment may be turning raw enthusiasm into controlled performance."
    },
    \u8F9B\u672A: {
      ganzhi: "\u8F9B\u672A",
      archetypeTitle: "Quality Inspector",
      text: "\u8F9B is Yin Metal, like polished metal, while \u672A represents Yin Earth, like warm summer soil. Earth nourishes Metal, symbolizing abilities that develop through absorbing information and building on experience. Your pet may take on the role of the quality inspector, with a particular knack for distinguishing subtle differences in cues and objects. It learns well through precise demonstrations with immediate feedback. During shared activities, it notices when shared routines change. Its greatest accomplishment may be mastering a task so neatly that repetition seems unnecessary."
    },
    \u58EC\u7533: {
      ganzhi: "\u58EC\u7533",
      archetypeTitle: "Game Inventor",
      text: "\u58EC is Yang Water, like the ocean, while \u7533 represents Yang Metal, like early autumn metal. Metal nourishes Water, symbolizing abilities that develop through absorbing information and building on experience. Your pet may take on the role of the game inventor, with a particular knack for combining familiar actions into new games. It learns well through varied enrichment with room for experimentation. During shared activities, it introduces unexpected variations to group play. Its greatest accomplishment may be inventing a game whose rules nobody else has received."
    },
    \u7678\u9149: {
      ganzhi: "\u7678\u9149",
      archetypeTitle: "Etiquette Specialist",
      text: "\u7678 is Yin Water, like gentle rain, while \u9149 represents Yin Metal, like refined autumn metal. Metal nourishes Water, symbolizing abilities that develop through absorbing information and building on experience. Your pet may take on the role of the etiquette specialist, with a particular knack for noticing social signals and timing participation. It learns well through quiet demonstrations and clear feedback. During shared activities, it joins activities without interrupting their flow. Its greatest accomplishment may be becoming remarkably skilled at taking turns."
    },
    \u7532\u620C: {
      ganzhi: "\u7532\u620C",
      archetypeTitle: "Watch Coordinator",
      text: "\u7532 is Yang Wood, like a growing tree, while \u620C represents Yang Earth, like dry autumn soil. Wood regulates Earth, suggesting practical development through managing obstacles and directing effort. Your pet may take on the role of the watch coordinator, with a particular knack for noticing changes in familiar surroundings. It learns well through tasks with a clear beginning and finish. During shared activities, it keeps track of activity around the group. Its greatest accomplishment may be learning to distinguish ordinary events from noteworthy ones."
    },
    \u4E59\u4EA5: {
      ganzhi: "\u4E59\u4EA5",
      archetypeTitle: "Cooperative Apprentice",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u4EA5 represents Yin Water, like deep winter water. Water nourishes Wood, symbolizing abilities that develop through absorbing information and building on experience. Your pet may take on the role of the cooperative apprentice, with a particular knack for matching actions to those of others. It learns well through gentle demonstrations in short sessions. During shared activities, it contributes without competing for the lead. Its greatest accomplishment may be mastering a shared routine through observation."
    },
    \u4E19\u5B50: {
      ganzhi: "\u4E19\u5B50",
      archetypeTitle: "Event Host",
      text: "\u4E19 is Yang Fire, like sunlight, while \u5B50 represents Yang Water, winter water. Water regulates Fire, suggesting skills sharpened through constraints, feedback and structured challenges. Your pet may take on the role of the event host, with a particular knack for getting activities started even when circumstances change. It learns well through alternating active tasks with pauses. During shared activities, it draws attention to new opportunities for play. Its greatest accomplishment may be learning when to start the show and when to end it."
    },
    \u4E01\u4E11: {
      ganzhi: "\u4E01\u4E11",
      archetypeTitle: "Routine Keeper",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u4E11 represents Yin Earth, like cold winter soil. Fire nourishes Earth, symbolizing the conversion of effort into visible skills and useful results. Your pet may take on the role of the routine keeper, with a particular knack for remembering sequences and recurring cues. It learns well through predictable practice with gradual variation. During shared activities, it provides a steady rhythm during shared tasks. Its greatest accomplishment may be knowing the daily timetable better than its organizers."
    },
    \u620A\u5BC5: {
      ganzhi: "\u620A\u5BC5",
      archetypeTitle: "Obstacle Specialist",
      text: "\u620A is Yang Earth, like a mountain, while \u5BC5 represents Yang Wood, like early spring growth. Wood regulates Earth, suggesting skills sharpened through constraints, feedback and structured challenges. Your pet may take on the role of the obstacle specialist, with a particular knack for working through physical or practical barriers. It learns well through progressive challenges with attainable goals. During shared activities, it takes on difficult parts of group activities. Its greatest accomplishment may be learning that a clever route beats sheer effort."
    },
    \u5DF1\u536F: {
      ganzhi: "\u5DF1\u536F",
      archetypeTitle: "Participation Coach",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u536F represents Yin Wood, like spring foliage. Wood regulates Earth, suggesting skills sharpened through constraints, feedback and structured challenges. Your pet may take on the role of the participation coach, with a particular knack for following group cues and encouraging others to join. It learns well through cooperative exercises with clear turns. During shared activities, it helps shared activities stay coordinated. Its greatest accomplishment may be becoming the unofficial assistant in every group exercise."
    },
    \u5E9A\u8FB0: {
      ganzhi: "\u5E9A\u8FB0",
      archetypeTitle: "Puzzle Engineer",
      text: "\u5E9A is Yang Metal, like forged steel, while \u8FB0 represents Yang Earth, like moist spring soil. Earth nourishes Metal, symbolizing abilities that develop through absorbing information and building on experience. Your pet may take on the role of the puzzle engineer, with a particular knack for testing mechanisms and finding workable solutions. It learns well through hands on trials with immediate results. During shared activities, it concentrates on the task while others experiment. Its greatest accomplishment may be solving the puzzle everyone else abandoned."
    },
    \u8F9B\u5DF3: {
      ganzhi: "\u8F9B\u5DF3",
      archetypeTitle: "Performance Artist",
      text: "\u8F9B is Yin Metal, like polished metal, while \u5DF3 represents Yin Fire, like early summer heat. Fire regulates Metal, suggesting skills sharpened through constraints, feedback and structured challenges. Your pet may take on the role of the performance artist, with a particular knack for refining visible tricks and presentation. It learns well through short rehearsals with specific feedback. During shared activities, it draws attention through well timed actions. Its greatest accomplishment may be making a practiced skill look spontaneous."
    },
    \u58EC\u5348: {
      ganzhi: "\u58EC\u5348",
      archetypeTitle: "Expedition Leader",
      text: "\u58EC is Yang Water, like the ocean, while \u5348 represents Yang Fire, like noon sunlight. Water regulates Fire, suggesting practical development through managing obstacles and directing effort. Your pet may take on the role of the expedition leader, with a particular knack for adapting movement to changing surroundings. It learns well through varied routes with clear stopping cues. During shared activities, it often initiates active exploration. Its greatest accomplishment may be learning to complete an adventure without turning it into a marathon."
    },
    \u7678\u672A: {
      ganzhi: "\u7678\u672A",
      archetypeTitle: "Group Facilitator",
      text: "\u7678 is Yin Water, like gentle rain, while \u672A represents Yin Earth, like warm summer soil. Earth regulates Water, suggesting skills sharpened through constraints, feedback and structured challenges. Your pet may take on the role of the group facilitator, with a particular knack for coordinating turns and sharing activity space. It learns well through low pressure cooperative tasks. During shared activities, it makes room for different participants. Its greatest accomplishment may be keeping a group game running smoothly."
    },
    \u7532\u7533: {
      ganzhi: "\u7532\u7533",
      archetypeTitle: "Experimental Technician",
      text: "\u7532 is Yang Wood, like a growing tree, while \u7533 represents Yang Metal, like early autumn metal. Metal regulates Wood, suggesting skills sharpened through constraints, feedback and structured challenges. Your pet may take on the role of the experimental technician, with a particular knack for testing alternative methods under constraints. It learns well through trial and error with clear boundaries. During shared activities, it offers unconventional solutions during group tasks. Its greatest accomplishment may be finding a shortcut that actually follows the rules."
    },
    \u4E59\u9149: {
      ganzhi: "\u4E59\u9149",
      archetypeTitle: "Precision Performer",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u9149 represents Yin Metal, like refined autumn metal. Metal regulates Wood, suggesting skills sharpened through constraints, feedback and structured challenges. Your pet may take on the role of the precision performer, with a particular knack for executing small movements accurately. It learns well through incremental practice and consistent signals. During shared activities, it participates selectively when the task is clear. Its greatest accomplishment may be perfecting a skill without unnecessary flourishes."
    },
    \u4E19\u620C: {
      ganzhi: "\u4E19\u620C",
      archetypeTitle: "Activity Organizer",
      text: "\u4E19 is Yang Fire, like sunlight, while \u620C represents Yang Earth, like dry autumn soil. Fire nourishes Earth, symbolizing the conversion of effort into visible skills and useful results. Your pet may take on the role of the activity organizer, with a particular knack for bringing separate activities into a shared routine. It learns well through demonstrations followed by active practice. During shared activities, it often initiates collective games. Its greatest accomplishment may be turning scattered enthusiasm into a coordinated event."
    },
    \u4E01\u4EA5: {
      ganzhi: "\u4E01\u4EA5",
      archetypeTitle: "Quiet Specialist",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u4EA5 represents Yin Water, like deep winter water. Water regulates Fire, suggesting skills sharpened through constraints, feedback and structured challenges. Your pet may take on the role of the quiet specialist, with a particular knack for detecting subtle changes in instructions. It learns well through short sessions with minimal distractions. During shared activities, it contributes at carefully chosen moments. Its greatest accomplishment may be mastering a difficult cue that others overlook."
    },
    \u620A\u5B50: {
      ganzhi: "\u620A\u5B50",
      archetypeTitle: "Logistics Manager",
      text: "\u620A is Yang Earth, like a mountain, while \u5B50 represents Yang Water, winter water. Earth regulates Water, suggesting practical development through managing obstacles and directing effort. Your pet may take on the role of the logistics manager, with a particular knack for keeping track of locations and schedules. It learns well through practical tasks tied to everyday routines. During shared activities, it helps establish predictable activity patterns. Its greatest accomplishment may be becoming the household's unofficial scheduling department."
    },
    \u5DF1\u4E11: {
      ganzhi: "\u5DF1\u4E11",
      archetypeTitle: "Process Auditor",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u4E11 represents Yin Earth, like cold winter soil. The shared Earth element reinforces practice and specialization, though flexibility may take work. Your pet may take on the role of the process auditor, with a particular knack for remembering exact sequences and spotting omissions. It learns well through repeated practice with gradual changes. During shared activities, it keeps shared tasks consistent. Its greatest accomplishment may be noticing a skipped step before the instructor does."
    },
    \u5E9A\u5BC5: {
      ganzhi: "\u5E9A\u5BC5",
      archetypeTitle: "Team Captain",
      text: "\u5E9A is Yang Metal, like forged steel, while \u5BC5 represents Yang Wood, like early spring growth. Metal regulates Wood, suggesting practical development through managing obstacles and directing effort. Your pet may take on the role of the team captain, with a particular knack for meeting clear objectives and tackling demanding tasks. It learns well through structured challenges with fair boundaries. During shared activities, it often takes the initiative in competitive games. Its greatest accomplishment may be learning to lead without turning every activity into a contest."
    },
    \u8F9B\u536F: {
      ganzhi: "\u8F9B\u536F",
      archetypeTitle: "Diplomatic Coordinator",
      text: "\u8F9B is Yin Metal, like polished metal, while \u536F represents Yin Wood, like spring foliage. Metal regulates Wood, suggesting practical development through managing obstacles and directing effort. Your pet may take on the role of the diplomatic coordinator, with a particular knack for adjusting participation to different group signals. It learns well through guided practice in turn taking. During shared activities, it helps reduce interruptions during shared play. Its greatest accomplishment may be mastering the art of joining without taking over."
    },
    \u58EC\u8FB0: {
      ganzhi: "\u58EC\u8FB0",
      archetypeTitle: "Route Mapper",
      text: "\u58EC is Yang Water, like the ocean, while \u8FB0 represents Yang Earth, like moist spring soil. Earth regulates Water, suggesting skills sharpened through constraints, feedback and structured challenges. Your pet may take on the role of the route mapper, with a particular knack for remembering pathways and finding alternatives. It learns well through exploration tasks with recognizable landmarks. During shared activities, it often discovers a workable route for the group. Its greatest accomplishment may be building an impressive mental map of familiar territory."
    },
    \u7678\u5DF3: {
      ganzhi: "\u7678\u5DF3",
      archetypeTitle: "Signal Analyst",
      text: "\u7678 is Yin Water, like gentle rain, while \u5DF3 represents Yin Fire, like early summer heat. Water regulates Fire, suggesting practical development through managing obstacles and directing effort. Your pet may take on the role of the signal analyst, with a particular knack for distinguishing meaningful cues from distractions. It learns well through short exercises with changing signals. During shared activities, it waits for the right moment to participate. Its greatest accomplishment may be responding to a subtle cue before anyone repeats it."
    },
    \u7532\u5348: {
      ganzhi: "\u7532\u5348",
      archetypeTitle: "Playground Director",
      text: "\u7532 is Yang Wood, like a growing tree, while \u5348 represents Yang Fire, like noon sunlight. Wood nourishes Fire, symbolizing the conversion of effort into visible skills and useful results. Your pet may take on the role of the playground director, with a particular knack for initiating energetic sequences of play. It learns well through active tasks broken into manageable stages. During shared activities, it keeps group activities moving. Its greatest accomplishment may be learning to sustain a game rather than merely launch it."
    },
    \u4E59\u672A: {
      ganzhi: "\u4E59\u672A",
      archetypeTitle: "Workshop Assistant",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u672A represents Yin Earth, like warm summer soil. Wood regulates Earth, suggesting practical development through managing obstacles and directing effort. Your pet may take on the role of the workshop assistant, with a particular knack for completing small useful tasks in sequence. It learns well through patient practice with concrete rewards. During shared activities, it contributes steadily to shared activities. Its greatest accomplishment may be making a complicated routine feel simple."
    },
    \u4E19\u7533: {
      ganzhi: "\u4E19\u7533",
      archetypeTitle: "Challenge Designer",
      text: "\u4E19 is Yang Fire, like sunlight, while \u7533 represents Yang Metal, like early autumn metal. Fire regulates Metal, suggesting practical development through managing obstacles and directing effort. Your pet may take on the role of the challenge designer, with a particular knack for creating variations on familiar tasks. It learns well through novel puzzles and flexible practice. During shared activities, it introduces new possibilities during group games. Its greatest accomplishment may be turning a solved problem into an entirely new challenge."
    },
    \u4E01\u9149: {
      ganzhi: "\u4E01\u9149",
      archetypeTitle: "Showcase Specialist",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u9149 represents Yin Metal, like refined autumn metal. Fire regulates Metal, suggesting practical development through managing obstacles and directing effort. Your pet may take on the role of the showcase specialist, with a particular knack for timing visible actions for maximum effect. It learns well through brief rehearsals with clear success cues. During shared activities, it often becomes the focus of demonstrations. Its greatest accomplishment may be delivering a polished performance without excessive rehearsal."
    },
    \u620A\u620C: {
      ganzhi: "\u620A\u620C",
      archetypeTitle: "Standards Keeper",
      text: "\u620A is Yang Earth, like a mountain, while \u620C represents Yang Earth, like dry autumn soil. The shared Earth element reinforces practice and specialization, though flexibility may take work. Your pet may take on the role of the standards keeper, with a particular knack for maintaining consistent rules and procedures. It learns well through clear expectations and repeated application. During shared activities, it helps preserve order during shared tasks. Its greatest accomplishment may be learning when a rule is useful and when flexibility works better."
    },
    \u5DF1\u4EA5: {
      ganzhi: "\u5DF1\u4EA5",
      archetypeTitle: "Support Technician",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u4EA5 represents Yin Water, like deep winter water. Earth regulates Water, suggesting practical development through managing obstacles and directing effort. Your pet may take on the role of the support technician, with a particular knack for adjusting practical actions to changing conditions. It learns well through slow demonstrations with opportunities to repeat. During shared activities, it contributes without demanding the central role. Its greatest accomplishment may be making a shared task easier through small useful actions."
    },
    \u5E9A\u5B50: {
      ganzhi: "\u5E9A\u5B50",
      archetypeTitle: "Efficiency Expert",
      text: "\u5E9A is Yang Metal, like forged steel, while \u5B50 represents Yang Water, winter water. Metal nourishes Water, symbolizing the conversion of effort into visible skills and useful results. Your pet may take on the role of the efficiency expert, with a particular knack for finding direct ways to complete tasks. It learns well through clear goals with freedom to choose the method. During shared activities, it cuts through unnecessary steps in group activities. Its greatest accomplishment may be achieving the same result with fewer instructions."
    },
    \u8F9B\u4E11: {
      ganzhi: "\u8F9B\u4E11",
      archetypeTitle: "Detail Specialist",
      text: "\u8F9B is Yin Metal, like polished metal, while \u4E11 represents Yin Earth, like cold winter soil. Earth nourishes Metal, symbolizing abilities that develop through absorbing information and building on experience. Your pet may take on the role of the detail specialist, with a particular knack for noticing small differences in familiar tasks. It learns well through precise cues and gradual increases in difficulty. During shared activities, it works carefully rather than rushing to participate. Its greatest accomplishment may be mastering a technique that rewards accuracy over speed."
    },
    \u58EC\u5BC5: {
      ganzhi: "\u58EC\u5BC5",
      archetypeTitle: "Field Explorer",
      text: "\u58EC is Yang Water, like the ocean, while \u5BC5 represents Yang Wood, like early spring growth. Water nourishes Wood, symbolizing the conversion of effort into visible skills and useful results. Your pet may take on the role of the field explorer, with a particular knack for discovering new routes and adapting quickly. It learns well through varied outdoor or indoor exploration exercises. During shared activities, it often identifies new opportunities for group activity. Its greatest accomplishment may be learning to explore systematically rather than randomly."
    },
    \u7678\u536F: {
      ganzhi: "\u7678\u536F",
      archetypeTitle: "Feedback Reader",
      text: "\u7678 is Yin Water, like gentle rain, while \u536F represents Yin Wood, like spring foliage. Water nourishes Wood, symbolizing the conversion of effort into visible skills and useful results. Your pet may take on the role of the feedback reader, with a particular knack for recognizing changes in others' responses. It learns well through interactive exercises with immediate feedback. During shared activities, it adjusts its participation to the group's pace. Its greatest accomplishment may be becoming skilled at responding to signals without repeated prompting."
    },
    \u7532\u8FB0: {
      ganzhi: "\u7532\u8FB0",
      archetypeTitle: "Project Developer",
      text: "\u7532 is Yang Wood, like a growing tree, while \u8FB0 represents Yang Earth, like moist spring soil. Wood regulates Earth, suggesting practical development through managing obstacles and directing effort. Your pet may take on the role of the project developer, with a particular knack for building simple skills into complex sequences. It learns well through progressive tasks with room to experiment. During shared activities, it introduces practical improvements to group routines. Its greatest accomplishment may be combining several learned actions into one useful skill."
    },
    \u4E59\u5DF3: {
      ganzhi: "\u4E59\u5DF3",
      archetypeTitle: "Opportunity Scout",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u5DF3 represents Yin Fire, like early summer heat. Wood nourishes Fire, symbolizing the conversion of effort into visible skills and useful results. Your pet may take on the role of the opportunity scout, with a particular knack for spotting openings and timing actions efficiently. It learns well through short variable tasks that reward initiative. During shared activities, it joins at the most productive moment. Its greatest accomplishment may be finding the easiest workable solution before others finish planning."
    },
    \u4E19\u5348: {
      ganzhi: "\u4E19\u5348",
      archetypeTitle: "Entertainment Director",
      text: "\u4E19 is Yang Fire, like sunlight, while \u5348 represents Yang Fire, like noon sunlight. The shared Fire element reinforces practice and specialization, though flexibility may take work. Your pet may take on the role of the entertainment director, with a particular knack for initiating lively demonstrations and games. It learns well through active rehearsals with clear pauses. During shared activities, it often becomes the center of group activity. Its greatest accomplishment may be learning to keep an audience engaged without exhausting it."
    },
    \u4E01\u672A: {
      ganzhi: "\u4E01\u672A",
      archetypeTitle: "Session Coordinator",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u672A represents Yin Earth, like warm summer soil. Fire nourishes Earth, symbolizing the conversion of effort into visible skills and useful results. Your pet may take on the role of the session coordinator, with a particular knack for maintaining a comfortable pace during practice. It learns well through short predictable sessions with gradual progress. During shared activities, it helps shared activities remain manageable. Its greatest accomplishment may be completing a complex routine through many small successes."
    },
    \u620A\u7533: {
      ganzhi: "\u620A\u7533",
      archetypeTitle: "Systems Builder",
      text: "\u620A is Yang Earth, like a mountain, while \u7533 represents Yang Metal, like early autumn metal. Earth nourishes Metal, symbolizing the conversion of effort into visible skills and useful results. Your pet may take on the role of the systems builder, with a particular knack for organizing separate actions into workable procedures. It learns well through practical puzzles with repeatable outcomes. During shared activities, it contributes reliable methods to group tasks. Its greatest accomplishment may be turning a difficult problem into a routine anyone could follow."
    },
    \u5DF1\u9149: {
      ganzhi: "\u5DF1\u9149",
      archetypeTitle: "Presentation Editor",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u9149 represents Yin Metal, like refined autumn metal. Earth nourishes Metal, symbolizing the conversion of effort into visible skills and useful results. Your pet may take on the role of the presentation editor, with a particular knack for refining sequences and eliminating unnecessary movements. It learns well through careful repetition with precise feedback. During shared activities, it notices inconsistencies in group demonstrations. Its greatest accomplishment may be making a familiar trick noticeably more polished."
    },
    \u5E9A\u620C: {
      ganzhi: "\u5E9A\u620C",
      archetypeTitle: "Boundary Monitor",
      text: "\u5E9A is Yang Metal, like forged steel, while \u620C represents Yang Earth, like dry autumn soil. Earth nourishes Metal, symbolizing abilities that develop through absorbing information and building on experience. Your pet may take on the role of the boundary monitor, with a particular knack for recognizing limits and responding to unusual changes. It learns well through structured tasks with clear start and stop cues. During shared activities, it often helps establish the rules of shared play. Its greatest accomplishment may be learning to monitor activity without interrupting it unnecessarily."
    },
    \u8F9B\u4EA5: {
      ganzhi: "\u8F9B\u4EA5",
      archetypeTitle: "Observation Specialist",
      text: "\u8F9B is Yin Metal, like polished metal, while \u4EA5 represents Yin Water, like deep winter water. Metal nourishes Water, symbolizing the conversion of effort into visible skills and useful results. Your pet may take on the role of the observation specialist, with a particular knack for collecting subtle information before acting. It learns well through quiet practice followed by independent trials. During shared activities, it contributes well timed responses during group tasks. Its greatest accomplishment may be mastering a skill through remarkably little direct instruction."
    },
    \u58EC\u5B50: {
      ganzhi: "\u58EC\u5B50",
      archetypeTitle: "Navigation Expert",
      text: "\u58EC is Yang Water, like the ocean, while \u5B50 represents Yang Water, winter water. The shared Water element reinforces practice and specialization, though flexibility may take work. Your pet may take on the role of the navigation expert, with a particular knack for adapting routes and strategies on the move. It learns well through varied exploration with clear checkpoints. During shared activities, it often discovers alternatives when a group stalls. Its greatest accomplishment may be finding a new route without losing track of the destination."
    },
    \u7678\u4E11: {
      ganzhi: "\u7678\u4E11",
      archetypeTitle: "Records Keeper",
      text: "\u7678 is Yin Water, like gentle rain, while \u4E11 represents Yin Earth, like cold winter soil. Earth regulates Water, suggesting skills sharpened through constraints, feedback and structured challenges. Your pet may take on the role of the records keeper, with a particular knack for remembering recurring signals and sequences. It learns well through steady practice with small changes. During shared activities, it provides consistency during repeated group activities. Its greatest accomplishment may be retaining a surprisingly large repertoire of familiar cues."
    },
    \u7532\u5BC5: {
      ganzhi: "\u7532\u5BC5",
      archetypeTitle: "Pioneer",
      text: "\u7532 is Yang Wood, like a growing tree, while \u5BC5 represents Yang Wood, like early spring growth. The shared Wood element reinforces practice and specialization, though flexibility may take work. Your pet may take on the role of the pioneer, with a particular knack for initiating unfamiliar tasks and testing possibilities. It learns well through progressive challenges with room for initiative. During shared activities, it often volunteers first during group activities. Its greatest accomplishment may be learning to turn first attempts into repeatable successes."
    },
    \u4E59\u536F: {
      ganzhi: "\u4E59\u536F",
      archetypeTitle: "Network Builder",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u536F represents Yin Wood, like spring foliage. The shared Wood element reinforces practice and specialization, though flexibility may take work. Your pet may take on the role of the network builder, with a particular knack for connecting separate participants through shared activities. It learns well through cooperative games with changing partners. During shared activities, it encourages participation across the group. Its greatest accomplishment may be making a collection of individual players function as a team."
    },
    \u4E19\u8FB0: {
      ganzhi: "\u4E19\u8FB0",
      archetypeTitle: "Demonstration Leader",
      text: "\u4E19 is Yang Fire, like sunlight, while \u8FB0 represents Yang Earth, like moist spring soil. Fire nourishes Earth, symbolizing the conversion of effort into visible skills and useful results. Your pet may take on the role of the demonstration leader, with a particular knack for showing learned actions clearly and energetically. It learns well through active practice followed by brief demonstrations. During shared activities, it often provides a model during group tasks. Its greatest accomplishment may be combining several tricks into a convincing performance."
    },
    \u4E01\u5DF3: {
      ganzhi: "\u4E01\u5DF3",
      archetypeTitle: "Communications Analyst",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u5DF3 represents Yin Fire, like early summer heat. The shared Fire element reinforces practice and specialization, though flexibility may take work. Your pet may take on the role of the communications analyst, with a particular knack for interpreting subtle cues under changing conditions. It learns well through signal discrimination exercises with clear feedback. During shared activities, it responds to small shifts in group activity. Its greatest accomplishment may be learning to distinguish important instructions from background noise."
    },
    \u620A\u5348: {
      ganzhi: "\u620A\u5348",
      archetypeTitle: "Project Foreman",
      text: "\u620A is Yang Earth, like a mountain, while \u5348 represents Yang Fire, like noon sunlight. Fire nourishes Earth, symbolizing abilities that develop through absorbing information and building on experience. Your pet may take on the role of the project foreman, with a particular knack for maintaining momentum through practical tasks. It learns well through structured sequences with achievable milestones. During shared activities, it often takes responsibility for moving activities forward. Its greatest accomplishment may be completing a whole sequence instead of volunteering for every step at once."
    },
    \u5DF1\u672A: {
      ganzhi: "\u5DF1\u672A",
      archetypeTitle: "Resource Steward",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u672A represents Yin Earth, like warm summer soil. The shared Earth element reinforces practice and specialization, though flexibility may take work. Your pet may take on the role of the resource steward, with a particular knack for organizing shared space and keeping activities accessible. It learns well through cooperative routines with predictable turns. During shared activities, it helps maintain an orderly pace. Its greatest accomplishment may be making shared activities work without constant intervention."
    },
    \u5E9A\u7533: {
      ganzhi: "\u5E9A\u7533",
      archetypeTitle: "Rules Engineer",
      text: "\u5E9A is Yang Metal, like forged steel, while \u7533 represents Yang Metal, like early autumn metal. The shared Metal element reinforces practice and specialization, though flexibility may take work. Your pet may take on the role of the rules engineer, with a particular knack for testing boundaries and discovering efficient procedures. It learns well through challenging puzzles with consistent rules. During shared activities, it often identifies weaknesses in a group strategy. Its greatest accomplishment may be learning to use rules as tools rather than obstacles."
    },
    \u8F9B\u9149: {
      ganzhi: "\u8F9B\u9149",
      archetypeTitle: "Technique Curator",
      text: "\u8F9B is Yin Metal, like polished metal, while \u9149 represents Yin Metal, like refined autumn metal. The shared Metal element reinforces practice and specialization, though flexibility may take work. Your pet may take on the role of the technique curator, with a particular knack for selecting and refining the most effective actions. It learns well through focused practice with exact feedback. During shared activities, it contributes polished skills rather than constant activity. Its greatest accomplishment may be developing a repertoire of remarkably precise responses."
    },
    \u58EC\u620C: {
      ganzhi: "\u58EC\u620C",
      archetypeTitle: "Field Coordinator",
      text: "\u58EC is Yang Water, like the ocean, while \u620C represents Yang Earth, like dry autumn soil. Earth regulates Water, suggesting skills sharpened through constraints, feedback and structured challenges. Your pet may take on the role of the field coordinator, with a particular knack for combining exploration with practical objectives. It learns well through varied tasks anchored by clear checkpoints. During shared activities, it helps direct group activity toward a goal. Its greatest accomplishment may be completing an expedition with something to show for it."
    },
    \u7678\u4EA5: {
      ganzhi: "\u7678\u4EA5",
      archetypeTitle: "Adaptive Observer",
      text: "\u7678 is Yin Water, like gentle rain, while \u4EA5 represents Yin Water, like deep winter water. The shared Water element reinforces practice and specialization, though flexibility may take work. Your pet may take on the role of the adaptive observer, with a particular knack for absorbing information and adjusting to shifting routines. It learns well through flexible demonstrations with time to process. During shared activities, it adapts its contribution as group activities evolve. Its greatest accomplishment may be mastering several ways to accomplish the same task."
    }
  }
};

// server/content/libraries/day.json
var day_default = {
  library: "day",
  sourceFile: "Hachi_03_Day_Core_Self.docx",
  sourceSha256: "8ab3d59af708d293c8bcffa96cfee24d2d22c71285ee79f5663b238604c979dd",
  documentTitle: "Core self and close relationships",
  introduction: [
    "The Day Stem is the Day Master; the Day Branch symbolizes intimate bonds. The opening summary is a standalone archetype, not a full chart reading. These symbolic readings are for entertainment, not evidence of actual ancestry, breed, behavior or future events."
  ],
  count: 60,
  entries: {
    \u7532\u5B50: {
      ganzhi: "\u7532\u5B50",
      summary: "Selective introvert, with a need for emotional nourishment within close bonds.",
      interpretation: "\u7532 is the Yang Wood Day Master, like a growing tree, while \u5B50 represents Water in the close relationship palace. Water nourishes Wood; its primary hidden stem \u7678 (\u6B63\u5370) suggests a need for emotional nourishment within close bonds. This pet looks independent, but do not be fooled. It is secretly glued to one person and just pretending to be casual about it. It follows you from room to room like it accidentally has business there. Needs one stable human, predictable rhythms, and enough mystery in the house to investigate. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength.",
      catMatch: "Russian Blue",
      dogMatch: "Shiba Inu",
      mischief: 3,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Selective introvert, with a need for emotional nourishment within close bonds. \u7532 is the Yang Wood Day Master, like a growing tree, while \u5B50 represents Water in the close relationship palace. Water nourishes Wood; its primary hidden stem \u7678 (\u6B63\u5370) suggests a need for emotional nourishment within close bonds. This pet looks independent, but do not be fooled. It is secretly glued to one person and just pretending to be casual about it. It follows you from room to room like it accidentally has business there. Needs one stable human, predictable rhythms, and enough mystery in the house to investigate. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength. Cat personality match: Russian Blue. Dog personality match: Shiba Inu. Mischief: 3/5. Attachment: 4/5."
    },
    \u4E59\u4E11: {
      ganzhi: "\u4E59\u4E11",
      summary: "Introverted and slow warming, with a desire to shape the terms of companionship.",
      interpretation: "\u4E59 is the Yin Wood Day Master, like a flexible vine, while \u4E11 represents Earth in the close relationship palace. Wood regulates Earth; its primary hidden stem \u5DF1 (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet attaches slowly, quietly, and permanently. Once it decides you are family, congratulations, personal space is over. It is not dramatic and not loud. Needs predictability, physical comfort, and a household that respects its tiny sacred rituals. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength.",
      catMatch: "British Shorthair",
      dogMatch: "Basset Hound",
      mischief: 1,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Introverted and slow warming, with a desire to shape the terms of companionship. \u4E59 is the Yin Wood Day Master, like a flexible vine, while \u4E11 represents Earth in the close relationship palace. Wood regulates Earth; its primary hidden stem \u5DF1 (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet attaches slowly, quietly, and permanently. Once it decides you are family, congratulations, personal space is over. It is not dramatic and not loud. Needs predictability, physical comfort, and a household that respects its tiny sacred rituals. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength. Cat personality match: British Shorthair. Dog personality match: Basset Hound. Mischief: 1/5. Attachment: 5/5."
    },
    \u4E19\u5BC5: {
      ganzhi: "\u4E19\u5BC5",
      summary: "Very extroverted, with a need for emotional nourishment within close bonds.",
      interpretation: "\u4E19 is the Yang Fire Day Master, like sunlight, while \u5BC5 represents Wood in the close relationship palace. Wood nourishes Fire; its primary hidden stem \u7532 (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet wakes up every morning convinced it has been chosen by destiny. Extremely confident. Greets strangers before you do. Attachment style is enthusiastic but not clingy. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength.",
      catMatch: "Bengal",
      dogMatch: "Golden Retriever",
      mischief: 5,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Very extroverted, with a need for emotional nourishment within close bonds. \u4E19 is the Yang Fire Day Master, like sunlight, while \u5BC5 represents Wood in the close relationship palace. Wood nourishes Fire; its primary hidden stem \u7532 (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet wakes up every morning convinced it has been chosen by destiny. Extremely confident. Greets strangers before you do. Attachment style is enthusiastic but not clingy. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength. Cat personality match: Bengal. Dog personality match: Golden Retriever. Mischief: 5/5. Attachment: 3/5."
    },
    \u4E01\u536F: {
      ganzhi: "\u4E01\u536F",
      summary: "Soft social introvert, with a need for emotional nourishment within close bonds.",
      interpretation: "\u4E01 is the Yin Fire Day Master, like a candle flame, while \u536F represents Wood in the close relationship palace. Wood nourishes Fire; its primary hidden stem \u4E59 (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet feels everything. The mood of the room changes and somehow it already knows. Sensitive, affectionate, and occasionally dramatic in a very artistic way. Needs reassurance, emotional consistency, and frequent proof that the world is not ending. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength.",
      catMatch: "Ragdoll",
      dogMatch: "Cavalier King Charles Spaniel",
      mischief: 2,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Soft social introvert, with a need for emotional nourishment within close bonds. \u4E01 is the Yin Fire Day Master, like a candle flame, while \u536F represents Wood in the close relationship palace. Wood nourishes Fire; its primary hidden stem \u4E59 (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet feels everything. The mood of the room changes and somehow it already knows. Sensitive, affectionate, and occasionally dramatic in a very artistic way. Needs reassurance, emotional consistency, and frequent proof that the world is not ending. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength. Cat personality match: Ragdoll. Dog personality match: Cavalier King Charles Spaniel. Mischief: 2/5. Attachment: 5/5."
    },
    \u620A\u8FB0: {
      ganzhi: "\u620A\u8FB0",
      summary: "Selective social, with a strong sense of identity within close bonds.",
      interpretation: "\u620A is the Yang Earth Day Master, like a mountain, while \u8FB0 represents Earth in the close relationship palace. Earth reinforces Earth; its primary hidden stem \u620A (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet acts like the landlord of the house. It knows where everything belongs. It knows who broke the rules. Attachment style is secure but supervisory. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength.",
      catMatch: "Maine Coon",
      dogMatch: "Bernese Mountain Dog",
      mischief: 2,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Selective social, with a strong sense of identity within close bonds. \u620A is the Yang Earth Day Master, like a mountain, while \u8FB0 represents Earth in the close relationship palace. Earth reinforces Earth; its primary hidden stem \u620A (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet acts like the landlord of the house. It knows where everything belongs. It knows who broke the rules. Attachment style is secure but supervisory. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength. Cat personality match: Maine Coon. Dog personality match: Bernese Mountain Dog. Mischief: 2/5. Attachment: 3/5."
    },
    \u5DF1\u5DF3: {
      ganzhi: "\u5DF1\u5DF3",
      summary: "Selective and observant, with a need for emotional nourishment within close bonds.",
      interpretation: "\u5DF1 is the Yin Earth Day Master, like cultivated soil, while \u5DF3 represents Fire in the close relationship palace. Fire nourishes Earth; its primary hidden stem \u4E19 (\u6B63\u5370) suggests a need for emotional nourishment within close bonds. It likes puzzles, hidden snacks, clever games, warm spots, and being treated like an intelligent creature. It dislikes being underestimated, bored, or handled without consent. Needs novelty, mental work, and humans who respect its little mastermind energy. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength.",
      catMatch: "Siamese",
      dogMatch: "Poodle",
      mischief: 4,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Selective and observant, with a need for emotional nourishment within close bonds. \u5DF1 is the Yin Earth Day Master, like cultivated soil, while \u5DF3 represents Fire in the close relationship palace. Fire nourishes Earth; its primary hidden stem \u4E19 (\u6B63\u5370) suggests a need for emotional nourishment within close bonds. It likes puzzles, hidden snacks, clever games, warm spots, and being treated like an intelligent creature. It dislikes being underestimated, bored, or handled without consent. Needs novelty, mental work, and humans who respect its little mastermind energy. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength. Cat personality match: Siamese. Dog personality match: Poodle. Mischief: 4/5. Attachment: 4/5."
    },
    \u5E9A\u5348: {
      ganzhi: "\u5E9A\u5348",
      summary: "Bold extrovert, with a tension between independence and the expectations of close companions.",
      interpretation: "\u5E9A is the Yang Metal Day Master, like forged steel, while \u5348 represents Fire in the close relationship palace. Fire restrains Metal; its primary hidden stem \u4E01 (\u6B63\u5B98) suggests a tension between independence and the expectations of close companions. This pet enters every room like an action movie protagonist. Bold. Competitive. Attachment style is fiercely protective. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength.",
      catMatch: "Abyssinian",
      dogMatch: "German Shepherd",
      mischief: 5,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Bold extrovert, with a tension between independence and the expectations of close companions. \u5E9A is the Yang Metal Day Master, like forged steel, while \u5348 represents Fire in the close relationship palace. Fire restrains Metal; its primary hidden stem \u4E01 (\u6B63\u5B98) suggests a tension between independence and the expectations of close companions. This pet enters every room like an action movie protagonist. Bold. Competitive. Attachment style is fiercely protective. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength. Cat personality match: Abyssinian. Dog personality match: German Shepherd. Mischief: 5/5. Attachment: 4/5."
    },
    \u8F9B\u672A: {
      ganzhi: "\u8F9B\u672A",
      summary: "Selective introvert, with a need for emotional nourishment within close bonds.",
      interpretation: "\u8F9B is the Yin Metal Day Master, like polished metal, while \u672A represents Earth in the close relationship palace. Earth nourishes Metal; its primary hidden stem \u5DF1 (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet has standards. Very high standards. Food standards. Needs autonomy more than control. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength.",
      catMatch: "Persian",
      dogMatch: "Whippet",
      mischief: 2,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Selective introvert, with a need for emotional nourishment within close bonds. \u8F9B is the Yin Metal Day Master, like polished metal, while \u672A represents Earth in the close relationship palace. Earth nourishes Metal; its primary hidden stem \u5DF1 (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet has standards. Very high standards. Food standards. Needs autonomy more than control. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength. Cat personality match: Persian. Dog personality match: Whippet. Mischief: 2/5. Attachment: 3/5."
    },
    \u58EC\u7533: {
      ganzhi: "\u58EC\u7533",
      summary: "Social trickster, with a need for emotional nourishment within close bonds.",
      interpretation: "\u58EC is the Yang Water Day Master, like the ocean, while \u7533 represents Metal in the close relationship palace. Metal nourishes Water; its primary hidden stem \u5E9A (\u504F\u5370) suggests a need for emotional nourishment within close bonds. It likes puzzles, climbing, doors, bags, trash cans, forbidden rooms, and testing the laws of physics. It dislikes boredom, repetition, and humans who panic too easily. Needs constant mental engagement, novelty, and owners willing to laugh instead of having a breakdown every time it invents a new problem. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength.",
      catMatch: "Savannah cat",
      dogMatch: "Border Collie",
      mischief: 5,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Social trickster, with a need for emotional nourishment within close bonds. \u58EC is the Yang Water Day Master, like the ocean, while \u7533 represents Metal in the close relationship palace. Metal nourishes Water; its primary hidden stem \u5E9A (\u504F\u5370) suggests a need for emotional nourishment within close bonds. It likes puzzles, climbing, doors, bags, trash cans, forbidden rooms, and testing the laws of physics. It dislikes boredom, repetition, and humans who panic too easily. Needs constant mental engagement, novelty, and owners willing to laugh instead of having a breakdown every time it invents a new problem. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength. Cat personality match: Savannah cat. Dog personality match: Border Collie. Mischief: 5/5. Attachment: 3/5."
    },
    \u7678\u9149: {
      ganzhi: "\u7678\u9149",
      summary: "Elegant ambivert, with a need for emotional nourishment within close bonds.",
      interpretation: "\u7678 is the Yin Water Day Master, like gentle rain, while \u9149 represents Metal in the close relationship palace. Metal nourishes Water; its primary hidden stem \u8F9B (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet is elegance hiding anxiety. Beautiful manners. Excellent social awareness. Attachment style tends toward sensitive but trusting. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength.",
      catMatch: "Birman",
      dogMatch: "Italian Greyhound",
      mischief: 1,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Elegant ambivert, with a need for emotional nourishment within close bonds. \u7678 is the Yin Water Day Master, like gentle rain, while \u9149 represents Metal in the close relationship palace. Metal nourishes Water; its primary hidden stem \u8F9B (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet is elegance hiding anxiety. Beautiful manners. Excellent social awareness. Attachment style tends toward sensitive but trusting. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength. Cat personality match: Birman. Dog personality match: Italian Greyhound. Mischief: 1/5. Attachment: 4/5."
    },
    \u7532\u620C: {
      ganzhi: "\u7532\u620C",
      summary: "Reserved protector, with a desire to shape the terms of companionship.",
      interpretation: "\u7532 is the Yang Wood Day Master, like a growing tree, while \u620C represents Earth in the close relationship palace. Wood regulates Earth; its primary hidden stem \u620A (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet acts like it was born with responsibilities. It patrols the house. Checks on family members. Attachment style is loyal guardian. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength.",
      catMatch: "Norwegian Forest Cat",
      dogMatch: "Akita",
      mischief: 2,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Reserved protector, with a desire to shape the terms of companionship. \u7532 is the Yang Wood Day Master, like a growing tree, while \u620C represents Earth in the close relationship palace. Wood regulates Earth; its primary hidden stem \u620A (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet acts like it was born with responsibilities. It patrols the house. Checks on family members. Attachment style is loyal guardian. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength. Cat personality match: Norwegian Forest Cat. Dog personality match: Akita. Mischief: 2/5. Attachment: 3/5."
    },
    \u4E59\u4EA5: {
      ganzhi: "\u4E59\u4EA5",
      summary: "Introverted empath, with a need for emotional nourishment within close bonds.",
      interpretation: "\u4E59 is the Yin Wood Day Master, like a flexible vine, while \u4EA5 represents Water in the close relationship palace. Water nourishes Wood; its primary hidden stem \u58EC (\u6B63\u5370) suggests a need for emotional nourishment within close bonds. This pet lives in feelings. It forms emotional connections before logical ones. It can sense your mood before you can. Attachment style is deeply bonded and highly intuitive. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength.",
      catMatch: "Ragdoll",
      dogMatch: "Great Pyrenees",
      mischief: 1,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Introverted empath, with a need for emotional nourishment within close bonds. \u4E59 is the Yin Wood Day Master, like a flexible vine, while \u4EA5 represents Water in the close relationship palace. Water nourishes Wood; its primary hidden stem \u58EC (\u6B63\u5370) suggests a need for emotional nourishment within close bonds. This pet lives in feelings. It forms emotional connections before logical ones. It can sense your mood before you can. Attachment style is deeply bonded and highly intuitive. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength. Cat personality match: Ragdoll. Dog personality match: Great Pyrenees. Mischief: 1/5. Attachment: 5/5."
    },
    \u4E19\u5B50: {
      ganzhi: "\u4E19\u5B50",
      summary: "Social butterfly with mysterious depths, with a tension between independence and the expectations of close companions.",
      interpretation: "\u4E19 is the Yang Fire Day Master, like sunlight, while \u5B50 represents Water in the close relationship palace. Water restrains Fire; its primary hidden stem \u7678 (\u6B63\u5B98) suggests a tension between independence and the expectations of close companions. It likes guests, adventures, new environments, and gathering information about everything. It dislikes boredom, restrictions, and repetitive routines. Needs stimulation, social interaction, and plenty of opportunities to investigate things that are definitely none of its business. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength.",
      catMatch: "Oriental Shorthair",
      dogMatch: "Labrador Retriever",
      mischief: 4,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Social butterfly with mysterious depths, with a tension between independence and the expectations of close companions. \u4E19 is the Yang Fire Day Master, like sunlight, while \u5B50 represents Water in the close relationship palace. Water restrains Fire; its primary hidden stem \u7678 (\u6B63\u5B98) suggests a tension between independence and the expectations of close companions. It likes guests, adventures, new environments, and gathering information about everything. It dislikes boredom, restrictions, and repetitive routines. Needs stimulation, social interaction, and plenty of opportunities to investigate things that are definitely none of its business. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength. Cat personality match: Oriental Shorthair. Dog personality match: Labrador Retriever. Mischief: 4/5. Attachment: 3/5."
    },
    \u4E01\u4E11: {
      ganzhi: "\u4E01\u4E11",
      summary: "Quiet introvert, with a tendency to express affection through action or attention.",
      interpretation: "\u4E01 is the Yin Fire Day Master, like a candle flame, while \u4E11 represents Earth in the close relationship palace. Fire nourishes Earth, directing energy outward; its primary hidden stem \u5DF1 (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet is a tiny old soul. Calm. Observant. Attachment style develops slowly but lasts forever. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength.",
      catMatch: "British Shorthair",
      dogMatch: "Saint Bernard",
      mischief: 1,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Quiet introvert, with a tendency to express affection through action or attention. \u4E01 is the Yin Fire Day Master, like a candle flame, while \u4E11 represents Earth in the close relationship palace. Fire nourishes Earth, directing energy outward; its primary hidden stem \u5DF1 (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet is a tiny old soul. Calm. Observant. Attachment style develops slowly but lasts forever. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength. Cat personality match: British Shorthair. Dog personality match: Saint Bernard. Mischief: 1/5. Attachment: 4/5."
    },
    \u620A\u5BC5: {
      ganzhi: "\u620A\u5BC5",
      summary: "Natural leader, with a tension between independence and the expectations of close companions.",
      interpretation: "\u620A is the Yang Earth Day Master, like a mountain, while \u5BC5 represents Wood in the close relationship palace. Wood restrains Earth; its primary hidden stem \u7532 (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet carries the energy of a king who accidentally got reincarnated as a dog or cat. Confident. Courageous. Attachment style is secure and leadership oriented. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength.",
      catMatch: "Maine Coon",
      dogMatch: "Rhodesian Ridgeback",
      mischief: 3,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Natural leader, with a tension between independence and the expectations of close companions. \u620A is the Yang Earth Day Master, like a mountain, while \u5BC5 represents Wood in the close relationship palace. Wood restrains Earth; its primary hidden stem \u7532 (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet carries the energy of a king who accidentally got reincarnated as a dog or cat. Confident. Courageous. Attachment style is secure and leadership oriented. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength. Cat personality match: Maine Coon. Dog personality match: Rhodesian Ridgeback. Mischief: 3/5. Attachment: 3/5."
    },
    \u5DF1\u536F: {
      ganzhi: "\u5DF1\u536F",
      summary: "Gentle ambivert, with a tension between independence and the expectations of close companions.",
      interpretation: "\u5DF1 is the Yin Earth Day Master, like cultivated soil, while \u536F represents Wood in the close relationship palace. Wood restrains Earth; its primary hidden stem \u4E59 (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet is gentle but surprisingly determined. It seems soft until it decides something is worth caring about. Then suddenly nothing can move it. Attachment style is nurturing and affectionate. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength.",
      catMatch: "Birman",
      dogMatch: "Cocker Spaniel",
      mischief: 2,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Gentle ambivert, with a tension between independence and the expectations of close companions. \u5DF1 is the Yin Earth Day Master, like cultivated soil, while \u536F represents Wood in the close relationship palace. Wood restrains Earth; its primary hidden stem \u4E59 (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet is gentle but surprisingly determined. It seems soft until it decides something matters. Then suddenly nothing can move it. Attachment style is nurturing and affectionate. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength. Cat personality match: Birman. Dog personality match: Cocker Spaniel. Mischief: 2/5. Attachment: 5/5."
    },
    \u5E9A\u8FB0: {
      ganzhi: "\u5E9A\u8FB0",
      summary: "Selective strategist, with a need for emotional nourishment within close bonds.",
      interpretation: "\u5E9A is the Yang Metal Day Master, like forged steel, while \u8FB0 represents Earth in the close relationship palace. Earth nourishes Metal; its primary hidden stem \u620A (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet is built like a strategist. Every action appears random until later when you realize it had a plan all along. Attachment style is selective secure. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength.",
      catMatch: "Bengal",
      dogMatch: "Belgian Malinois",
      mischief: 4,
      attachment: 2,
      ratingScale: 5,
      sourceText: "Summary: Selective strategist, with a need for emotional nourishment within close bonds. \u5E9A is the Yang Metal Day Master, like forged steel, while \u8FB0 represents Earth in the close relationship palace. Earth nourishes Metal; its primary hidden stem \u620A (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet is built like a strategist. Every action appears random until later when you realize it had a plan all along. Attachment style is selective secure. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength. Cat personality match: Bengal. Dog personality match: Belgian Malinois. Mischief: 4/5. Attachment: 2/5."
    },
    \u8F9B\u5DF3: {
      ganzhi: "\u8F9B\u5DF3",
      summary: "Social when admired, with a tension between independence and the expectations of close companions.",
      interpretation: "\u8F9B is the Yin Metal Day Master, like polished metal, while \u5DF3 represents Fire in the close relationship palace. Fire restrains Metal; its primary hidden stem \u4E19 (\u6B63\u5B98) suggests a tension between independence and the expectations of close companions. This pet is beautiful and fully aware of it. Strong main character energy. Attachment style is intimate but demanding. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength.",
      catMatch: "Siamese",
      dogMatch: "Afghan Hound",
      mischief: 3,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Social when admired, with a tension between independence and the expectations of close companions. \u8F9B is the Yin Metal Day Master, like polished metal, while \u5DF3 represents Fire in the close relationship palace. Fire restrains Metal; its primary hidden stem \u4E19 (\u6B63\u5B98) suggests a tension between independence and the expectations of close companions. This pet is beautiful and fully aware of it. Strong main character energy. Attachment style is intimate but demanding. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength. Cat personality match: Siamese. Dog personality match: Afghan Hound. Mischief: 3/5. Attachment: 4/5."
    },
    \u58EC\u5348: {
      ganzhi: "\u58EC\u5348",
      summary: "Maximum extrovert, with a desire to shape the terms of companionship.",
      interpretation: "\u58EC is the Yang Water Day Master, like the ocean, while \u5348 represents Fire in the close relationship palace. Water regulates Fire; its primary hidden stem \u4E01 (\u6B63\u8D22) suggests a desire to shape the terms of companionship. This pet contains approximately seventeen personalities at the same time. Wild enthusiasm. Sudden wisdom. Attachment style is passionate and expansive. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength.",
      catMatch: "Abyssinian",
      dogMatch: "Australian Shepherd",
      mischief: 5,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Maximum extrovert, with a desire to shape the terms of companionship. \u58EC is the Yang Water Day Master, like the ocean, while \u5348 represents Fire in the close relationship palace. Water regulates Fire; its primary hidden stem \u4E01 (\u6B63\u8D22) suggests a desire to shape the terms of companionship. This pet contains approximately seventeen personalities at the same time. Wild enthusiasm. Sudden wisdom. Attachment style is passionate and expansive. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength. Cat personality match: Abyssinian. Dog personality match: Australian Shepherd. Mischief: 5/5. Attachment: 4/5."
    },
    \u7678\u672A: {
      ganzhi: "\u7678\u672A",
      summary: "Soft social, with a tension between independence and the expectations of close companions.",
      interpretation: "\u7678 is the Yin Water Day Master, like gentle rain, while \u672A represents Earth in the close relationship palace. Earth restrains Water; its primary hidden stem \u5DF1 (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet is the comfort friend. The healer. The one that somehow knows exactly where to sit when someone feels bad. Attachment style is nurturing and quietly dependent. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength.",
      catMatch: "Scottish Fold",
      dogMatch: "Golden Retriever",
      mischief: 1,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Soft social, with a tension between independence and the expectations of close companions. \u7678 is the Yin Water Day Master, like gentle rain, while \u672A represents Earth in the close relationship palace. Earth restrains Water; its primary hidden stem \u5DF1 (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet is the comfort friend. The healer. The one that somehow knows exactly where to sit when someone feels bad. Attachment style is nurturing and quietly dependent. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength. Cat personality match: Scottish Fold. Dog personality match: Golden Retriever. Mischief: 1/5. Attachment: 5/5."
    },
    \u7532\u7533: {
      ganzhi: "\u7532\u7533",
      summary: "Clever ambivert, with a tension between independence and the expectations of close companions.",
      interpretation: "\u7532 is the Yang Wood Day Master, like a growing tree, while \u7533 represents Metal in the close relationship palace. Metal restrains Wood; its primary hidden stem \u5E9A (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet is permanently convinced there must be a smarter way to do everything. If a door exists, it should open. If a cabinet exists, it should be explored. Attachment style is playful but independent. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength.",
      catMatch: "Bengal",
      dogMatch: "Border Collie",
      mischief: 5,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Clever ambivert, with a tension between independence and the expectations of close companions. \u7532 is the Yang Wood Day Master, like a growing tree, while \u7533 represents Metal in the close relationship palace. Metal restrains Wood; its primary hidden stem \u5E9A (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet is permanently convinced there must be a smarter way to do everything. If a door exists, it should open. If a cabinet exists, it should be explored. Attachment style is playful but independent. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength. Cat personality match: Bengal. Dog personality match: Border Collie. Mischief: 5/5. Attachment: 3/5."
    },
    \u4E59\u9149: {
      ganzhi: "\u4E59\u9149",
      summary: "Selective socialite, with a tension between independence and the expectations of close companions.",
      interpretation: "\u4E59 is the Yin Wood Day Master, like a flexible vine, while \u9149 represents Metal in the close relationship palace. Metal restrains Wood; its primary hidden stem \u8F9B (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet has taste. Not preferences. Taste. Attachment style is elegant and selective. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength.",
      catMatch: "Persian",
      dogMatch: "Saluki",
      mischief: 1,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Selective socialite, with a tension between independence and the expectations of close companions. \u4E59 is the Yin Wood Day Master, like a flexible vine, while \u9149 represents Metal in the close relationship palace. Metal restrains Wood; its primary hidden stem \u8F9B (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet has taste. Not preferences. Taste. Attachment style is elegant and selective. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength. Cat personality match: Persian. Dog personality match: Saluki. Mischief: 1/5. Attachment: 3/5."
    },
    \u4E19\u620C: {
      ganzhi: "\u4E19\u620C",
      summary: "Warm extrovert, with a tendency to express affection through action or attention.",
      interpretation: "\u4E19 is the Yang Fire Day Master, like sunlight, while \u620C represents Earth in the close relationship palace. Fire nourishes Earth, directing energy outward; its primary hidden stem \u620A (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet loves with its whole chest. Attachment style is protective secure. It wants everyone safe, happy, and gathered together. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength.",
      catMatch: "Maine Coon",
      dogMatch: "Golden Retriever",
      mischief: 2,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Warm extrovert, with a tendency to express affection through action or attention. \u4E19 is the Yang Fire Day Master, like sunlight, while \u620C represents Earth in the close relationship palace. Fire nourishes Earth, directing energy outward; its primary hidden stem \u620A (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet loves with its whole chest. Attachment style is protective secure. It wants everyone safe, happy, and gathered together. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength. Cat personality match: Maine Coon. Dog personality match: Golden Retriever. Mischief: 2/5. Attachment: 4/5."
    },
    \u4E01\u4EA5: {
      ganzhi: "\u4E01\u4EA5",
      summary: "Introverted dreamer, with a tension between independence and the expectations of close companions.",
      interpretation: "\u4E01 is the Yin Fire Day Master, like a candle flame, while \u4EA5 represents Water in the close relationship palace. Water restrains Fire; its primary hidden stem \u58EC (\u6B63\u5B98) suggests a tension between independence and the expectations of close companions. This pet is basically a poet trapped in fur. Deeply sensitive. Deeply imaginative. Attachment style is anxious romantic. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength.",
      catMatch: "Ragdoll",
      dogMatch: "Shetland Sheepdog",
      mischief: 2,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Introverted dreamer, with a tension between independence and the expectations of close companions. \u4E01 is the Yin Fire Day Master, like a candle flame, while \u4EA5 represents Water in the close relationship palace. Water restrains Fire; its primary hidden stem \u58EC (\u6B63\u5B98) suggests a tension between independence and the expectations of close companions. This pet is basically a poet trapped in fur. Deeply sensitive. Deeply imaginative. Attachment style is anxious romantic. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength. Cat personality match: Ragdoll. Dog personality match: Shetland Sheepdog. Mischief: 2/5. Attachment: 5/5."
    },
    \u620A\u5B50: {
      ganzhi: "\u620A\u5B50",
      summary: "Calm ambivert, with a desire to shape the terms of companionship.",
      interpretation: "\u620A is the Yang Earth Day Master, like a mountain, while \u5B50 represents Water in the close relationship palace. Earth regulates Water; its primary hidden stem \u7678 (\u6B63\u8D22) suggests a desire to shape the terms of companionship. This pet appears calm but contains unexpected emotional depth. Attachment style is stable yet observant. It notices everything and remembers more than people assume. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength.",
      catMatch: "Siberian",
      dogMatch: "Labrador Retriever",
      mischief: 2,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Calm ambivert, with a desire to shape the terms of companionship. \u620A is the Yang Earth Day Master, like a mountain, while \u5B50 represents Water in the close relationship palace. Earth regulates Water; its primary hidden stem \u7678 (\u6B63\u8D22) suggests a desire to shape the terms of companionship. This pet appears calm but contains unexpected emotional depth. Attachment style is stable yet observant. It notices everything and remembers more than people assume. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength. Cat personality match: Siberian. Dog personality match: Labrador Retriever. Mischief: 2/5. Attachment: 4/5."
    },
    \u5DF1\u4E11: {
      ganzhi: "\u5DF1\u4E11",
      summary: "Introvert, with a strong sense of identity within close bonds.",
      interpretation: "\u5DF1 is the Yin Earth Day Master, like cultivated soil, while \u4E11 represents Earth in the close relationship palace. Earth reinforces Earth; its primary hidden stem \u5DF1 (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet is reliability in physical form. Same sleeping spot. Same routine. Attachment style is deeply committed. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength.",
      catMatch: "British Shorthair",
      dogMatch: "Newfoundland",
      mischief: 1,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Introvert, with a strong sense of identity within close bonds. \u5DF1 is the Yin Earth Day Master, like cultivated soil, while \u4E11 represents Earth in the close relationship palace. Earth reinforces Earth; its primary hidden stem \u5DF1 (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet is reliability in physical form. Same sleeping spot. Same routine. Attachment style is deeply committed. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength. Cat personality match: British Shorthair. Dog personality match: Newfoundland. Mischief: 1/5. Attachment: 5/5."
    },
    \u5E9A\u5BC5: {
      ganzhi: "\u5E9A\u5BC5",
      summary: "Bold and confident, with a desire to shape the terms of companionship.",
      interpretation: "\u5E9A is the Yang Metal Day Master, like forged steel, while \u5BC5 represents Wood in the close relationship palace. Metal regulates Wood; its primary hidden stem \u7532 (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet wakes up every morning ready to conquer reality. Attachment style is fiercely loyal but highly independent. Loves its humans while also maintaining several personal goals. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength.",
      catMatch: "Abyssinian",
      dogMatch: "Belgian Malinois",
      mischief: 4,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Bold and confident, with a desire to shape the terms of companionship. \u5E9A is the Yang Metal Day Master, like forged steel, while \u5BC5 represents Wood in the close relationship palace. Metal regulates Wood; its primary hidden stem \u7532 (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet wakes up every morning ready to conquer reality. Attachment style is fiercely loyal but highly independent. Loves its humans while also maintaining several personal goals. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength. Cat personality match: Abyssinian. Dog personality match: Belgian Malinois. Mischief: 4/5. Attachment: 3/5."
    },
    \u8F9B\u536F: {
      ganzhi: "\u8F9B\u536F",
      summary: "Gentle social introvert, with a desire to shape the terms of companionship.",
      interpretation: "\u8F9B is the Yin Metal Day Master, like polished metal, while \u536F represents Wood in the close relationship palace. Metal regulates Wood; its primary hidden stem \u4E59 (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet is graceful, intelligent, and slightly dramatic. Attachment style is affectionate but cautious. It wants connection but prefers a gentle approach. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength.",
      catMatch: "Birman",
      dogMatch: "Cavalier King Charles Spaniel",
      mischief: 1,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Gentle social introvert, with a desire to shape the terms of companionship. \u8F9B is the Yin Metal Day Master, like polished metal, while \u536F represents Wood in the close relationship palace. Metal regulates Wood; its primary hidden stem \u4E59 (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet is graceful, intelligent, and slightly dramatic. Attachment style is affectionate but cautious. It wants connection but prefers a gentle approach. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength. Cat personality match: Birman. Dog personality match: Cavalier King Charles Spaniel. Mischief: 1/5. Attachment: 4/5."
    },
    \u58EC\u8FB0: {
      ganzhi: "\u58EC\u8FB0",
      summary: "Independent explorer, with a tension between independence and the expectations of close companions.",
      interpretation: "\u58EC is the Yang Water Day Master, like the ocean, while \u8FB0 represents Earth in the close relationship palace. Earth restrains Water; its primary hidden stem \u620A (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet has big energy hidden inside a calm shell. Attachment style is secure but mysterious. It may disappear for hours and then return with the emotional confidence of someone who just completed a spiritual pilgrimage. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength.",
      catMatch: "Norwegian Forest Cat",
      dogMatch: "Siberian Husky",
      mischief: 3,
      attachment: 2,
      ratingScale: 5,
      sourceText: "Summary: Independent explorer, with a tension between independence and the expectations of close companions. \u58EC is the Yang Water Day Master, like the ocean, while \u8FB0 represents Earth in the close relationship palace. Earth restrains Water; its primary hidden stem \u620A (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet has big energy hidden inside a calm shell. Attachment style is secure but mysterious. It may disappear for hours and then return with the emotional confidence of someone who just completed a spiritual pilgrimage. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength. Cat personality match: Norwegian Forest Cat. Dog personality match: Siberian Husky. Mischief: 3/5. Attachment: 2/5."
    },
    \u7678\u5DF3: {
      ganzhi: "\u7678\u5DF3",
      summary: "Selective introvert, with a desire to shape the terms of companionship.",
      interpretation: "\u7678 is the Yin Water Day Master, like gentle rain, while \u5DF3 represents Fire in the close relationship palace. Water regulates Fire; its primary hidden stem \u4E19 (\u6B63\u8D22) suggests a desire to shape the terms of companionship. Troublemaking score: 3/5. Attachment level: 5/5. \u7678 is rainwater. Attachment style is deeply personal. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength.",
      catMatch: "Siamese",
      dogMatch: "Standard Poodle",
      mischief: 3,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Selective introvert, with a desire to shape the terms of companionship. \u7678 is the Yin Water Day Master, like gentle rain, while \u5DF3 represents Fire in the close relationship palace. Water regulates Fire; its primary hidden stem \u4E19 (\u6B63\u8D22) suggests a desire to shape the terms of companionship. Troublemaking score: 3/5. Attachment level: 5/5. \u7678 is rainwater. Attachment style is deeply personal. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength. Cat personality match: Siamese. Dog personality match: Standard Poodle. Mischief: 3/5. Attachment: 5/5."
    },
    \u7532\u5348: {
      ganzhi: "\u7532\u5348",
      summary: "Maximum extrovert, with a tendency to express affection through action or attention.",
      interpretation: "\u7532 is the Yang Wood Day Master, like a growing tree, while \u5348 represents Fire in the close relationship palace. Wood nourishes Fire, directing energy outward; its primary hidden stem \u4E01 (\u4F24\u5B98) suggests a tendency to express affection through action or attention. This pet was born convinced life is an adventure. Attachment style is enthusiastic secure. It loves its people but also loves literally everything else. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength.",
      catMatch: "Abyssinian",
      dogMatch: "Golden Retriever",
      mischief: 5,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Maximum extrovert, with a tendency to express affection through action or attention. \u7532 is the Yang Wood Day Master, like a growing tree, while \u5348 represents Fire in the close relationship palace. Wood nourishes Fire, directing energy outward; its primary hidden stem \u4E01 (\u4F24\u5B98) suggests a tendency to express affection through action or attention. This pet was born convinced life is an adventure. Attachment style is enthusiastic secure. It loves its people but also loves literally everything else. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength. Cat personality match: Abyssinian. Dog personality match: Golden Retriever. Mischief: 5/5. Attachment: 4/5."
    },
    \u4E59\u672A: {
      ganzhi: "\u4E59\u672A",
      summary: "Gentle ambivert, with a desire to shape the terms of companionship.",
      interpretation: "\u4E59 is the Yin Wood Day Master, like a flexible vine, while \u672A represents Earth in the close relationship palace. Wood regulates Earth; its primary hidden stem \u5DF1 (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet attaches through comfort. It wants shared naps, shared routines, shared existence. Attachment style is quietly dependent. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength.",
      catMatch: "Ragdoll",
      dogMatch: "Bernese Mountain Dog",
      mischief: 1,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Gentle ambivert, with a desire to shape the terms of companionship. \u4E59 is the Yin Wood Day Master, like a flexible vine, while \u672A represents Earth in the close relationship palace. Wood regulates Earth; its primary hidden stem \u5DF1 (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet attaches through comfort. It wants shared naps, shared routines, shared existence. Attachment style is quietly dependent. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength. Cat personality match: Ragdoll. Dog personality match: Bernese Mountain Dog. Mischief: 1/5. Attachment: 5/5."
    },
    \u4E19\u7533: {
      ganzhi: "\u4E19\u7533",
      summary: "Highly social, with a desire to shape the terms of companionship.",
      interpretation: "\u4E19 is the Yang Fire Day Master, like sunlight, while \u7533 represents Metal in the close relationship palace. Fire regulates Metal; its primary hidden stem \u5E9A (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet has ideas. Far too many ideas. Attachment style is playful and intellectual. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength.",
      catMatch: "Bengal",
      dogMatch: "Australian Shepherd",
      mischief: 5,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Highly social, with a desire to shape the terms of companionship. \u4E19 is the Yang Fire Day Master, like sunlight, while \u7533 represents Metal in the close relationship palace. Fire regulates Metal; its primary hidden stem \u5E9A (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet has ideas. Far too many ideas. Attachment style is playful and intellectual. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength. Cat personality match: Bengal. Dog personality match: Australian Shepherd. Mischief: 5/5. Attachment: 3/5."
    },
    \u4E01\u9149: {
      ganzhi: "\u4E01\u9149",
      summary: "Social when admired, with a desire to shape the terms of companionship.",
      interpretation: "\u4E01 is the Yin Fire Day Master, like a candle flame, while \u9149 represents Metal in the close relationship palace. Fire regulates Metal; its primary hidden stem \u8F9B (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet is refined chaos. Beautiful. Charming. Attachment style is affectionate but selective. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength.",
      catMatch: "Siamese",
      dogMatch: "Italian Greyhound",
      mischief: 2,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Social when admired, with a desire to shape the terms of companionship. \u4E01 is the Yin Fire Day Master, like a candle flame, while \u9149 represents Metal in the close relationship palace. Fire regulates Metal; its primary hidden stem \u8F9B (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet is refined chaos. Beautiful. Charming. Attachment style is affectionate but selective. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength. Cat personality match: Siamese. Dog personality match: Italian Greyhound. Mischief: 2/5. Attachment: 4/5."
    },
    \u620A\u620C: {
      ganzhi: "\u620A\u620C",
      summary: "Reserved protector, with a strong sense of identity within close bonds.",
      interpretation: "\u620A is the Yang Earth Day Master, like a mountain, while \u620C represents Earth in the close relationship palace. Earth reinforces Earth; its primary hidden stem \u620A (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet takes loyalty personally. Attachment style is protector secure. It watches over family members with suspicious dedication. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength.",
      catMatch: "Maine Coon",
      dogMatch: "German Shepherd",
      mischief: 2,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Reserved protector, with a strong sense of identity within close bonds. \u620A is the Yang Earth Day Master, like a mountain, while \u620C represents Earth in the close relationship palace. Earth reinforces Earth; its primary hidden stem \u620A (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet takes loyalty personally. Attachment style is protector secure. It watches over family members with suspicious dedication. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength. Cat personality match: Maine Coon. Dog personality match: German Shepherd. Mischief: 2/5. Attachment: 3/5."
    },
    \u5DF1\u4EA5: {
      ganzhi: "\u5DF1\u4EA5",
      summary: "Quiet empath, with a desire to shape the terms of companionship.",
      interpretation: "\u5DF1 is the Yin Earth Day Master, like cultivated soil, while \u4EA5 represents Water in the close relationship palace. Earth regulates Water; its primary hidden stem \u58EC (\u6B63\u8D22) suggests a desire to shape the terms of companionship. This pet is gentle wisdom. Attachment style is nurturing and deeply empathetic. It notices emotional shifts before anyone speaks. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength.",
      catMatch: "Birman",
      dogMatch: "Great Pyrenees",
      mischief: 1,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Quiet empath, with a desire to shape the terms of companionship. \u5DF1 is the Yin Earth Day Master, like cultivated soil, while \u4EA5 represents Water in the close relationship palace. Earth regulates Water; its primary hidden stem \u58EC (\u6B63\u8D22) suggests a desire to shape the terms of companionship. This pet is gentle wisdom. Attachment style is nurturing and deeply empathetic. It notices emotional shifts before anyone speaks. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength. Cat personality match: Birman. Dog personality match: Great Pyrenees. Mischief: 1/5. Attachment: 5/5."
    },
    \u5E9A\u5B50: {
      ganzhi: "\u5E9A\u5B50",
      summary: "Independent ambivert, with a tendency to express affection through action or attention.",
      interpretation: "\u5E9A is the Yang Metal Day Master, like forged steel, while \u5B50 represents Water in the close relationship palace. Metal nourishes Water, directing energy outward; its primary hidden stem \u7678 (\u4F24\u5B98) suggests a tendency to express affection through action or attention. This pet looks tougher than it actually is. Attachment style is avoidant secure. It acts independent until something scary happens, then suddenly it remembers exactly who its favorite human is. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength.",
      catMatch: "Russian Blue",
      dogMatch: "Shiba Inu",
      mischief: 2,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Independent ambivert, with a tendency to express affection through action or attention. \u5E9A is the Yang Metal Day Master, like forged steel, while \u5B50 represents Water in the close relationship palace. Metal nourishes Water, directing energy outward; its primary hidden stem \u7678 (\u4F24\u5B98) suggests a tendency to express affection through action or attention. This pet looks tougher than it actually is. Attachment style is avoidant secure. It acts independent until something scary happens, then suddenly it remembers exactly who its favorite human is. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength. Cat personality match: Russian Blue. Dog personality match: Shiba Inu. Mischief: 2/5. Attachment: 3/5."
    },
    \u8F9B\u4E11: {
      ganzhi: "\u8F9B\u4E11",
      summary: "Introvert, with a need for emotional nourishment within close bonds.",
      interpretation: "\u8F9B is the Yin Metal Day Master, like polished metal, while \u4E11 represents Earth in the close relationship palace. Earth nourishes Metal; its primary hidden stem \u5DF1 (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet has boundaries. Strong boundaries. Attachment style is slow burn attachment. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength.",
      catMatch: "British Shorthair",
      dogMatch: "Akita",
      mischief: 1,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Introvert, with a need for emotional nourishment within close bonds. \u8F9B is the Yin Metal Day Master, like polished metal, while \u4E11 represents Earth in the close relationship palace. Earth nourishes Metal; its primary hidden stem \u5DF1 (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet has boundaries. Strong boundaries. Attachment style is slow burn attachment. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength. Cat personality match: British Shorthair. Dog personality match: Akita. Mischief: 1/5. Attachment: 4/5."
    },
    \u58EC\u5BC5: {
      ganzhi: "\u58EC\u5BC5",
      summary: "Adventurous extrovert, with a tendency to express affection through action or attention.",
      interpretation: "\u58EC is the Yang Water Day Master, like the ocean, while \u5BC5 represents Wood in the close relationship palace. Water nourishes Wood, directing energy outward; its primary hidden stem \u7532 (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet has protagonist energy. Attachment style is adventurous secure. It loves its family but refuses to make them its entire identity. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength.",
      catMatch: "Savannah Cat",
      dogMatch: "Siberian Husky",
      mischief: 5,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Adventurous extrovert, with a tendency to express affection through action or attention. \u58EC is the Yang Water Day Master, like the ocean, while \u5BC5 represents Wood in the close relationship palace. Water nourishes Wood, directing energy outward; its primary hidden stem \u7532 (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet has protagonist energy. Attachment style is adventurous secure. It loves its family but refuses to make them its entire identity. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength. Cat personality match: Savannah Cat. Dog personality match: Siberian Husky. Mischief: 5/5. Attachment: 3/5."
    },
    \u7678\u536F: {
      ganzhi: "\u7678\u536F",
      summary: "Soft social, with a tendency to express affection through action or attention.",
      interpretation: "\u7678 is the Yin Water Day Master, like gentle rain, while \u536F represents Wood in the close relationship palace. Water nourishes Wood, directing energy outward; its primary hidden stem \u4E59 (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet is emotional intelligence wrapped in fur. Attachment style is affectionate and sensitive. It reads people exceptionally well. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength.",
      catMatch: "Scottish Fold",
      dogMatch: "Cavalier King Charles Spaniel",
      mischief: 1,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Soft social, with a tendency to express affection through action or attention. \u7678 is the Yin Water Day Master, like gentle rain, while \u536F represents Wood in the close relationship palace. Water nourishes Wood, directing energy outward; its primary hidden stem \u4E59 (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet is emotional intelligence wrapped in fur. Attachment style is affectionate and sensitive. It reads people exceptionally well. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength. Cat personality match: Scottish Fold. Dog personality match: Cavalier King Charles Spaniel. Mischief: 1/5. Attachment: 5/5."
    },
    \u7532\u8FB0: {
      ganzhi: "\u7532\u8FB0",
      summary: "Curious ambivert, with a desire to shape the terms of companionship.",
      interpretation: "\u7532 is the Yang Wood Day Master, like a growing tree, while \u8FB0 represents Earth in the close relationship palace. Wood regulates Earth; its primary hidden stem \u620A (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet grows toward mystery. Attachment style is secure but curious. It loves its people while maintaining a rich private life. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength.",
      catMatch: "Norwegian Forest Cat",
      dogMatch: "Australian Shepherd",
      mischief: 3,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Curious ambivert, with a desire to shape the terms of companionship. \u7532 is the Yang Wood Day Master, like a growing tree, while \u8FB0 represents Earth in the close relationship palace. Wood regulates Earth; its primary hidden stem \u620A (\u504F\u8D22) suggests a desire to shape the terms of companionship. This pet grows toward mystery. Attachment style is secure but curious. It loves its people while maintaining a rich private life. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength. Cat personality match: Norwegian Forest Cat. Dog personality match: Australian Shepherd. Mischief: 3/5. Attachment: 3/5."
    },
    \u4E59\u5DF3: {
      ganzhi: "\u4E59\u5DF3",
      summary: "Selectively social, with a tendency to express affection through action or attention.",
      interpretation: "\u4E59 is the Yin Wood Day Master, like a flexible vine, while \u5DF3 represents Fire in the close relationship palace. Wood nourishes Fire, directing energy outward; its primary hidden stem \u4E19 (\u4F24\u5B98) suggests a tendency to express affection through action or attention. This pet adapts faster than almost anything. Attachment style is selective and intuitive. It understands people remarkably well and often figures out exactly how to get what it wants. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength.",
      catMatch: "Siamese",
      dogMatch: "Standard Poodle",
      mischief: 3,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Selectively social, with a tendency to express affection through action or attention. \u4E59 is the Yin Wood Day Master, like a flexible vine, while \u5DF3 represents Fire in the close relationship palace. Wood nourishes Fire, directing energy outward; its primary hidden stem \u4E19 (\u4F24\u5B98) suggests a tendency to express affection through action or attention. This pet adapts faster than almost anything. Attachment style is selective and intuitive. It understands people remarkably well and often figures out exactly how to get what it wants. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength. Cat personality match: Siamese. Dog personality match: Standard Poodle. Mischief: 3/5. Attachment: 4/5."
    },
    \u4E19\u5348: {
      ganzhi: "\u4E19\u5348",
      summary: "Absolute extrovert, with a strong sense of identity within close bonds.",
      interpretation: "\u4E19 is the Yang Fire Day Master, like sunlight, while \u5348 represents Fire in the close relationship palace. Fire reinforces Fire; its primary hidden stem \u4E01 (\u52AB\u8D22) suggests a strong sense of identity within close bonds. This pet has absolutely no indoor voice. Attachment style is exuberant secure. It loves loudly. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength.",
      catMatch: "Abyssinian",
      dogMatch: "Labrador Retriever",
      mischief: 5,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Absolute extrovert, with a strong sense of identity within close bonds. \u4E19 is the Yang Fire Day Master, like sunlight, while \u5348 represents Fire in the close relationship palace. Fire reinforces Fire; its primary hidden stem \u4E01 (\u52AB\u8D22) suggests a strong sense of identity within close bonds. This pet has absolutely no indoor voice. Attachment style is exuberant secure. It loves loudly. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength. Cat personality match: Abyssinian. Dog personality match: Labrador Retriever. Mischief: 5/5. Attachment: 4/5."
    },
    \u4E01\u672A: {
      ganzhi: "\u4E01\u672A",
      summary: "Gentle social introvert, with a tendency to express affection through action or attention.",
      interpretation: "\u4E01 is the Yin Fire Day Master, like a candle flame, while \u672A represents Earth in the close relationship palace. Fire nourishes Earth, directing energy outward; its primary hidden stem \u5DF1 (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet radiates comfort. Attachment style is nurturing and deeply loyal. It bonds through presence rather than excitement. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength.",
      catMatch: "Ragdoll",
      dogMatch: "Golden Retriever",
      mischief: 1,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Gentle social introvert, with a tendency to express affection through action or attention. \u4E01 is the Yin Fire Day Master, like a candle flame, while \u672A represents Earth in the close relationship palace. Fire nourishes Earth, directing energy outward; its primary hidden stem \u5DF1 (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet radiates comfort. Attachment style is nurturing and deeply loyal. It bonds through presence rather than excitement. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength. Cat personality match: Ragdoll. Dog personality match: Golden Retriever. Mischief: 1/5. Attachment: 5/5."
    },
    \u620A\u7533: {
      ganzhi: "\u620A\u7533",
      summary: "Confident ambivert, with a tendency to express affection through action or attention.",
      interpretation: "\u620A is the Yang Earth Day Master, like a mountain, while \u7533 represents Metal in the close relationship palace. Earth nourishes Metal, directing energy outward; its primary hidden stem \u5E9A (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet combines stability with strategy. Attachment style is dependable but observant. It watches before acting and often understands situations before everyone else. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength.",
      catMatch: "Bengal",
      dogMatch: "German Shepherd",
      mischief: 4,
      attachment: 2,
      ratingScale: 5,
      sourceText: "Summary: Confident ambivert, with a tendency to express affection through action or attention. \u620A is the Yang Earth Day Master, like a mountain, while \u7533 represents Metal in the close relationship palace. Earth nourishes Metal, directing energy outward; its primary hidden stem \u5E9A (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet combines stability with strategy. Attachment style is dependable but observant. It watches before acting and often understands situations before everyone else. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength. Cat personality match: Bengal. Dog personality match: German Shepherd. Mischief: 4/5. Attachment: 2/5."
    },
    \u5DF1\u9149: {
      ganzhi: "\u5DF1\u9149",
      summary: "Selective socialite, with a tendency to express affection through action or attention.",
      interpretation: "\u5DF1 is the Yin Earth Day Master, like cultivated soil, while \u9149 represents Metal in the close relationship palace. Earth nourishes Metal, directing energy outward; its primary hidden stem \u8F9B (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet appreciates quality. Attachment style is affectionate but discerning. It loves deeply but refuses to waste emotional energy on bad relationships. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength.",
      catMatch: "Persian",
      dogMatch: "Whippet",
      mischief: 1,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Selective socialite, with a tendency to express affection through action or attention. \u5DF1 is the Yin Earth Day Master, like cultivated soil, while \u9149 represents Metal in the close relationship palace. Earth nourishes Metal, directing energy outward; its primary hidden stem \u8F9B (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet appreciates quality. Attachment style is affectionate but discerning. It loves deeply but refuses to waste emotional energy on bad relationships. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength. Cat personality match: Persian. Dog personality match: Whippet. Mischief: 1/5. Attachment: 3/5."
    },
    \u5E9A\u620C: {
      ganzhi: "\u5E9A\u620C",
      summary: "Reserved protector, with a need for emotional nourishment within close bonds.",
      interpretation: "\u5E9A is the Yang Metal Day Master, like forged steel, while \u620C represents Earth in the close relationship palace. Earth nourishes Metal; its primary hidden stem \u620A (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet is the bodyguard nobody hired. Attachment style is protective and committed. It forms powerful bonds and takes them seriously. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength.",
      catMatch: "Maine Coon",
      dogMatch: "Rottweiler",
      mischief: 2,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Reserved protector, with a need for emotional nourishment within close bonds. \u5E9A is the Yang Metal Day Master, like forged steel, while \u620C represents Earth in the close relationship palace. Earth nourishes Metal; its primary hidden stem \u620A (\u504F\u5370) suggests a need for emotional nourishment within close bonds. This pet is the bodyguard nobody hired. Attachment style is protective and committed. It forms powerful bonds and takes them seriously. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength. Cat personality match: Maine Coon. Dog personality match: Rottweiler. Mischief: 2/5. Attachment: 3/5."
    },
    \u8F9B\u4EA5: {
      ganzhi: "\u8F9B\u4EA5",
      summary: "Soft introvert, with a tendency to express affection through action or attention.",
      interpretation: "\u8F9B is the Yin Metal Day Master, like polished metal, while \u4EA5 represents Water in the close relationship palace. Metal nourishes Water, directing energy outward; its primary hidden stem \u58EC (\u4F24\u5B98) suggests a tendency to express affection through action or attention. This pet is sensitive beneath elegance. Attachment style is sensitive but trusting. It wants closeness but also worries about losing it. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength.",
      catMatch: "Birman",
      dogMatch: "Shetland Sheepdog",
      mischief: 1,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Soft introvert, with a tendency to express affection through action or attention. \u8F9B is the Yin Metal Day Master, like polished metal, while \u4EA5 represents Water in the close relationship palace. Metal nourishes Water, directing energy outward; its primary hidden stem \u58EC (\u4F24\u5B98) suggests a tendency to express affection through action or attention. This pet is sensitive beneath elegance. Attachment style is sensitive but trusting. It wants closeness but also worries about losing it. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength. Cat personality match: Birman. Dog personality match: Shetland Sheepdog. Mischief: 1/5. Attachment: 5/5."
    },
    \u58EC\u5B50: {
      ganzhi: "\u58EC\u5B50",
      summary: "Curious explorer, with a strong sense of identity within close bonds.",
      interpretation: "\u58EC is the Yang Water Day Master, like the ocean, while \u5B50 represents Water in the close relationship palace. Water reinforces Water; its primary hidden stem \u7678 (\u52AB\u8D22) suggests a strong sense of identity within close bonds. This pet is pure curiosity. Attachment style is flexible and exploratory. It loves people but also loves discovering the world. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength.",
      catMatch: "Savannah Cat",
      dogMatch: "Siberian Husky",
      mischief: 5,
      attachment: 2,
      ratingScale: 5,
      sourceText: "Summary: Curious explorer, with a strong sense of identity within close bonds. \u58EC is the Yang Water Day Master, like the ocean, while \u5B50 represents Water in the close relationship palace. Water reinforces Water; its primary hidden stem \u7678 (\u52AB\u8D22) suggests a strong sense of identity within close bonds. This pet is pure curiosity. Attachment style is flexible and exploratory. It loves people but also loves discovering the world. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength. Cat personality match: Savannah Cat. Dog personality match: Siberian Husky. Mischief: 5/5. Attachment: 2/5."
    },
    \u7678\u4E11: {
      ganzhi: "\u7678\u4E11",
      summary: "Quiet introvert, with a tension between independence and the expectations of close companions.",
      interpretation: "\u7678 is the Yin Water Day Master, like gentle rain, while \u4E11 represents Earth in the close relationship palace. Earth restrains Water; its primary hidden stem \u5DF1 (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet is quiet resilience. Attachment style is deeply attached but understated. It may not demand attention, but it feels every connection profoundly. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength.",
      catMatch: "British Shorthair",
      dogMatch: "Newfoundland",
      mischief: 1,
      attachment: 4,
      ratingScale: 5,
      sourceText: "Summary: Quiet introvert, with a tension between independence and the expectations of close companions. \u7678 is the Yin Water Day Master, like gentle rain, while \u4E11 represents Earth in the close relationship palace. Earth restrains Water; its primary hidden stem \u5DF1 (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet is quiet resilience. Attachment style is deeply attached but understated. It may not demand attention, but it feels every connection profoundly. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength. Cat personality match: British Shorthair. Dog personality match: Newfoundland. Mischief: 1/5. Attachment: 4/5."
    },
    \u7532\u5BC5: {
      ganzhi: "\u7532\u5BC5",
      summary: "Adventurous extrovert, with a strong sense of identity within close bonds.",
      interpretation: "\u7532 is the Yang Wood Day Master, like a growing tree, while \u5BC5 represents Wood in the close relationship palace. Wood reinforces Wood; its primary hidden stem \u7532 (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet believes every day is the first day of the rest of its life. Attachment style is confident secure. It bonds through shared adventures. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength.",
      catMatch: "Abyssinian",
      dogMatch: "Vizsla",
      mischief: 5,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Adventurous extrovert, with a strong sense of identity within close bonds. \u7532 is the Yang Wood Day Master, like a growing tree, while \u5BC5 represents Wood in the close relationship palace. Wood reinforces Wood; its primary hidden stem \u7532 (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet believes every day is the first day of the rest of its life. Attachment style is confident secure. It bonds through shared adventures. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength. Cat personality match: Abyssinian. Dog personality match: Vizsla. Mischief: 5/5. Attachment: 3/5."
    },
    \u4E59\u536F: {
      ganzhi: "\u4E59\u536F",
      summary: "Friendly social butterfly, with a strong sense of identity within close bonds.",
      interpretation: "\u4E59 is the Yin Wood Day Master, like a flexible vine, while \u536F represents Wood in the close relationship palace. Wood reinforces Wood; its primary hidden stem \u4E59 (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet is sweetness without weakness. Attachment style is affectionate, social, and emotionally aware. It likes companionship, affection, beautiful spaces, and positive social interactions. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength.",
      catMatch: "Turkish Angora",
      dogMatch: "Cavalier King Charles Spaniel",
      mischief: 2,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Friendly social butterfly, with a strong sense of identity within close bonds. \u4E59 is the Yin Wood Day Master, like a flexible vine, while \u536F represents Wood in the close relationship palace. Wood reinforces Wood; its primary hidden stem \u4E59 (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet is sweetness without weakness. Attachment style is affectionate, social, and emotionally aware. It likes companionship, affection, beautiful spaces, and positive social interactions. More Water elsewhere may reinforce its core, while Metal may introduce restraint, depending on seasonal strength. Cat personality match: Turkish Angora. Dog personality match: Cavalier King Charles Spaniel. Mischief: 2/5. Attachment: 5/5."
    },
    \u4E19\u8FB0: {
      ganzhi: "\u4E19\u8FB0",
      summary: "Charismatic ambivert, with a tendency to express affection through action or attention.",
      interpretation: "\u4E19 is the Yang Fire Day Master, like sunlight, while \u8FB0 represents Earth in the close relationship palace. Fire nourishes Earth, directing energy outward; its primary hidden stem \u620A (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet carries quiet charisma. Attachment style is confident but thoughtful. It likes being involved, learning new things, and occasionally reminding everyone that it is special. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength.",
      catMatch: "Maine Coon",
      dogMatch: "Samoyed",
      mischief: 3,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Charismatic ambivert, with a tendency to express affection through action or attention. \u4E19 is the Yang Fire Day Master, like sunlight, while \u8FB0 represents Earth in the close relationship palace. Fire nourishes Earth, directing energy outward; its primary hidden stem \u620A (\u98DF\u795E) suggests a tendency to express affection through action or attention. This pet carries quiet charisma. Attachment style is confident but thoughtful. It likes being involved, learning new things, and occasionally reminding everyone that it is special. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength. Cat personality match: Maine Coon. Dog personality match: Samoyed. Mischief: 3/5. Attachment: 3/5."
    },
    \u4E01\u5DF3: {
      ganzhi: "\u4E01\u5DF3",
      summary: "Selective social, with a strong sense of identity within close bonds.",
      interpretation: "\u4E01 is the Yin Fire Day Master, like a candle flame, while \u5DF3 represents Fire in the close relationship palace. Fire reinforces Fire; its primary hidden stem \u4E19 (\u52AB\u8D22) suggests a strong sense of identity within close bonds. This pet feels like a tiny magician. Attachment style is intense and personal. It chooses people carefully and bonds deeply. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength.",
      catMatch: "Siamese",
      dogMatch: "Belgian Tervuren",
      mischief: 3,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Selective social, with a strong sense of identity within close bonds. \u4E01 is the Yin Fire Day Master, like a candle flame, while \u5DF3 represents Fire in the close relationship palace. Fire reinforces Fire; its primary hidden stem \u4E19 (\u52AB\u8D22) suggests a strong sense of identity within close bonds. This pet feels like a tiny magician. Attachment style is intense and personal. It chooses people carefully and bonds deeply. More Wood elsewhere may reinforce its core, while Water may introduce restraint, depending on seasonal strength. Cat personality match: Siamese. Dog personality match: Belgian Tervuren. Mischief: 3/5. Attachment: 5/5."
    },
    \u620A\u5348: {
      ganzhi: "\u620A\u5348",
      summary: "Confident extrovert, with a need for emotional nourishment within close bonds.",
      interpretation: "\u620A is the Yang Earth Day Master, like a mountain, while \u5348 represents Fire in the close relationship palace. Fire nourishes Earth; its primary hidden stem \u4E01 (\u6B63\u5370) suggests a need for emotional nourishment within close bonds. This pet is confidence given physical form. Attachment style is secure and protective. It likes responsibility, action, challenges, and being useful. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength.",
      catMatch: "Bengal",
      dogMatch: "Doberman Pinscher",
      mischief: 4,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Confident extrovert, with a need for emotional nourishment within close bonds. \u620A is the Yang Earth Day Master, like a mountain, while \u5348 represents Fire in the close relationship palace. Fire nourishes Earth; its primary hidden stem \u4E01 (\u6B63\u5370) suggests a need for emotional nourishment within close bonds. This pet is confidence given physical form. Attachment style is secure and protective. It likes responsibility, action, challenges, and being useful. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength. Cat personality match: Bengal. Dog personality match: Doberman Pinscher. Mischief: 4/5. Attachment: 3/5."
    },
    \u5DF1\u672A: {
      ganzhi: "\u5DF1\u672A",
      summary: "Warm ambivert, with a strong sense of identity within close bonds.",
      interpretation: "\u5DF1 is the Yin Earth Day Master, like cultivated soil, while \u672A represents Earth in the close relationship palace. Earth reinforces Earth; its primary hidden stem \u5DF1 (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet exists to create comfort. Attachment style is deeply nurturing. It likes warmth, companionship, affection, and emotionally stable households. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength.",
      catMatch: "Ragdoll",
      dogMatch: "Bernese Mountain Dog",
      mischief: 1,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Warm ambivert, with a strong sense of identity within close bonds. \u5DF1 is the Yin Earth Day Master, like cultivated soil, while \u672A represents Earth in the close relationship palace. Earth reinforces Earth; its primary hidden stem \u5DF1 (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet exists to create comfort. Attachment style is deeply nurturing. It likes warmth, companionship, affection, and emotionally stable households. More Fire elsewhere may reinforce its core, while Wood may introduce restraint, depending on seasonal strength. Cat personality match: Ragdoll. Dog personality match: Bernese Mountain Dog. Mischief: 1/5. Attachment: 5/5."
    },
    \u5E9A\u7533: {
      ganzhi: "\u5E9A\u7533",
      summary: "Confident ambivert, with a strong sense of identity within close bonds.",
      interpretation: "\u5E9A is the Yang Metal Day Master, like forged steel, while \u7533 represents Metal in the close relationship palace. Metal reinforces Metal; its primary hidden stem \u5E9A (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet is terrifyingly competent. Attachment style is independent secure. It likes solving problems, learning systems, and mastering new skills. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength.",
      catMatch: "Bengal",
      dogMatch: "Border Collie",
      mischief: 5,
      attachment: 2,
      ratingScale: 5,
      sourceText: "Summary: Confident ambivert, with a strong sense of identity within close bonds. \u5E9A is the Yang Metal Day Master, like forged steel, while \u7533 represents Metal in the close relationship palace. Metal reinforces Metal; its primary hidden stem \u5E9A (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet is terrifyingly competent. Attachment style is independent secure. It likes solving problems, learning systems, and mastering new skills. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength. Cat personality match: Bengal. Dog personality match: Border Collie. Mischief: 5/5. Attachment: 2/5."
    },
    \u8F9B\u9149: {
      ganzhi: "\u8F9B\u9149",
      summary: "Elegant introvert, with a strong sense of identity within close bonds.",
      interpretation: "\u8F9B is the Yin Metal Day Master, like polished metal, while \u9149 represents Metal in the close relationship palace. Metal reinforces Metal; its primary hidden stem \u8F9B (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet is pure elegance. Attachment style is selective and sophisticated. It likes quality interactions, beauty, comfort, and emotionally mature relationships. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength.",
      catMatch: "Persian",
      dogMatch: "Saluki",
      mischief: 1,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Elegant introvert, with a strong sense of identity within close bonds. \u8F9B is the Yin Metal Day Master, like polished metal, while \u9149 represents Metal in the close relationship palace. Metal reinforces Metal; its primary hidden stem \u8F9B (\u6BD4\u80A9) suggests a strong sense of identity within close bonds. This pet is pure elegance. Attachment style is selective and sophisticated. It likes quality interactions, beauty, comfort, and emotionally mature relationships. More Earth elsewhere may reinforce its core, while Fire may introduce restraint, depending on seasonal strength. Cat personality match: Persian. Dog personality match: Saluki. Mischief: 1/5. Attachment: 3/5."
    },
    \u58EC\u620C: {
      ganzhi: "\u58EC\u620C",
      summary: "Social protector, with a tension between independence and the expectations of close companions.",
      interpretation: "\u58EC is the Yang Water Day Master, like the ocean, while \u620C represents Earth in the close relationship palace. Earth restrains Water; its primary hidden stem \u620A (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet balances freedom and loyalty. Attachment style is secure with strong protective instincts. It likes adventure, exploration, meaningful relationships, and having a home base to return to. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength.",
      catMatch: "Norwegian Forest Cat",
      dogMatch: "German Shepherd",
      mischief: 3,
      attachment: 3,
      ratingScale: 5,
      sourceText: "Summary: Social protector, with a tension between independence and the expectations of close companions. \u58EC is the Yang Water Day Master, like the ocean, while \u620C represents Earth in the close relationship palace. Earth restrains Water; its primary hidden stem \u620A (\u4E03\u6740) suggests a tension between independence and the expectations of close companions. This pet balances freedom and loyalty. Attachment style is secure with strong protective instincts. It likes adventure, exploration, meaningful relationships, and having a home base to return to. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength. Cat personality match: Norwegian Forest Cat. Dog personality match: German Shepherd. Mischief: 3/5. Attachment: 3/5."
    },
    \u7678\u4EA5: {
      ganzhi: "\u7678\u4EA5",
      summary: "Gentle introvert, with a strong sense of identity within close bonds.",
      interpretation: "\u7678 is the Yin Water Day Master, like gentle rain, while \u4EA5 represents Water in the close relationship palace. Water reinforces Water; its primary hidden stem \u58EC (\u52AB\u8D22) suggests a strong sense of identity within close bonds. This pet feels ancient. Attachment style is deeply soulful and intuitive. It forms bonds that seem older than this lifetime. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength.",
      catMatch: "Ragdoll",
      dogMatch: "Great Pyrenees",
      mischief: 1,
      attachment: 5,
      ratingScale: 5,
      sourceText: "Summary: Gentle introvert, with a strong sense of identity within close bonds. \u7678 is the Yin Water Day Master, like gentle rain, while \u4EA5 represents Water in the close relationship palace. Water reinforces Water; its primary hidden stem \u58EC (\u52AB\u8D22) suggests a strong sense of identity within close bonds. This pet feels ancient. Attachment style is deeply soulful and intuitive. It forms bonds that seem older than this lifetime. More Metal elsewhere may reinforce its core, while Earth may introduce restraint, depending on seasonal strength. Cat personality match: Ragdoll. Dog personality match: Great Pyrenees. Mischief: 1/5. Attachment: 5/5."
    }
  },
  ownerEdits: [
    {
      pillar: "\u5DF1\u536F",
      field: "interpretation",
      from: "It seems soft until it decides something matters.",
      to: "It seems soft until it decides something is worth caring about.",
      date: "2026-12-11",
      reason: 'owner asked to replace the word "matter" with warmer wording'
    }
  ]
};

// server/content/libraries/hour.json
var hour_default = {
  library: "hour",
  sourceFile: "Hachi_04_Hour_Inner_Self.docx",
  sourceSha256: "34ddf75fdf6c42847b5d5842d5d5ce8a654af8d54cfd5b0466e28ed2a37dbfd7",
  documentTitle: "Later life and inner self",
  introduction: [
    "The Hour Pillar symbolizes private aspirations, maturity and later life. These symbolic readings are for entertainment, not evidence of actual ancestry, breed, behavior or future events."
  ],
  count: 60,
  entries: {
    \u7532\u5B50: {
      ganzhi: "\u7532\u5B50",
      text: "\u7532 is Yang Wood, like a growing tree, while \u5B50 represents Yang Water, like winter water. Water nourishes Wood, suggesting a growing appreciation for comfort and inner renewal. With maturity, familiar company may become more rewarding than constant novelty. Its hidden strength is finding possibilities others overlook. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI understand the word no. Agreeing with the proposal is another story.\u201D"
    },
    \u4E59\u4E11: {
      ganzhi: "\u4E59\u4E11",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u4E11 represents Yin Earth, like cold winter soil. Wood regulates Earth, suggesting a private wish to retain agency as life changes. Later in life, it may prefer choosing its own pace and maintaining a sense of purpose. Its hidden strength is making quiet loyalty feel extraordinary. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI do not need to be the center of attention. Being part of your day is enough.\u201D"
    },
    \u4E19\u5BC5: {
      ganzhi: "\u4E19\u5BC5",
      text: "\u4E19 is Yang Fire, like sunlight, while \u5BC5 represents Yang Wood, like early spring growth. Wood nourishes Fire, suggesting a growing appreciation for comfort and inner renewal. With maturity, familiar company may become more rewarding than constant novelty. Its hidden strength is bringing enthusiasm to the smallest adventure. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI may get carried away. In my defense, life is very interesting.\u201D"
    },
    \u4E01\u536F: {
      ganzhi: "\u4E01\u536F",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u536F represents Yin Wood, like spring foliage. Wood nourishes Fire, suggesting a growing appreciation for comfort and inner renewal. With maturity, familiar company may become more rewarding than constant novelty. Its hidden strength is making affection feel natural. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI am not necessarily following you. We just have remarkably similar plans.\u201D"
    },
    \u620A\u8FB0: {
      ganzhi: "\u620A\u8FB0",
      text: "\u620A is Yang Earth, like a mountain, while \u8FB0 represents Yang Earth, like moist spring soil. Earth reinforces Earth, suggesting a lasting sense of identity, sometimes resistant to change. It may become more settled in its preferences and less inclined to explain itself. Its hidden strength is taking its place in the family seriously. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI consider household management an unpaid but highly important position.\u201D"
    },
    \u5DF1\u5DF3: {
      ganzhi: "\u5DF1\u5DF3",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u5DF3 represents Yin Fire, like early summer heat. Fire nourishes Earth, suggesting a growing appreciation for comfort and inner renewal. With maturity, familiar company may become more rewarding than constant novelty. Its hidden strength is noticing opportunities before anyone else. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI am more observant than I look. Please continue underestimating me.\u201D"
    },
    \u5E9A\u5348: {
      ganzhi: "\u5E9A\u5348",
      text: "\u5E9A is Yang Metal, like forged steel, while \u5348 represents Yang Fire, like noon sunlight. Fire restrains Metal, suggesting a gradual search for peace between inner desires and external limits. With age, it may become more selective about demands on its energy and more appreciative of reassurance. Its hidden strength is finding courage even when uncertain. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI like feeling brave. It helps when you are around.\u201D"
    },
    \u8F9B\u672A: {
      ganzhi: "\u8F9B\u672A",
      text: "\u8F9B is Yin Metal, like polished metal, while \u672A represents Yin Earth, like warm summer soil. Earth nourishes Metal, suggesting a growing appreciation for comfort and inner renewal. With maturity, familiar company may become more rewarding than constant novelty. Its hidden strength is knowing what makes life feel comfortable. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI have standards, obviously. Feeling safe with you is one of them.\u201D"
    },
    \u58EC\u7533: {
      ganzhi: "\u58EC\u7533",
      text: "\u58EC is Yang Water, like the ocean, while \u7533 represents Yang Metal, like early autumn metal. Metal nourishes Water, suggesting a growing appreciation for comfort and inner renewal. With maturity, familiar company may become more rewarding than constant novelty. Its hidden strength is turning curiosity into entertainment. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI am not causing trouble. I am conducting research.\u201D"
    },
    \u7678\u9149: {
      ganzhi: "\u7678\u9149",
      text: "\u7678 is Yin Water, like gentle rain, while \u9149 represents Yin Metal, like refined autumn metal. Metal nourishes Water, suggesting a growing appreciation for comfort and inner renewal. With maturity, familiar company may become more rewarding than constant novelty. Its hidden strength is balancing affection with dignity. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI notice the little things, including compliments. I simply have excellent composure.\u201D"
    },
    \u7532\u620C: {
      ganzhi: "\u7532\u620C",
      text: "\u7532 is Yang Wood, like a growing tree, while \u620C represents Yang Earth, like dry autumn soil. Wood regulates Earth, suggesting a private wish to retain agency as life changes. Later in life, it may prefer choosing its own pace and maintaining a sense of purpose. Its hidden strength is offering steady companionship through change. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI take being part of your family rather seriously.\u201D"
    },
    \u4E59\u4EA5: {
      ganzhi: "\u4E59\u4EA5",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u4EA5 represents Yin Water, like deep winter water. Water nourishes Wood, suggesting a growing appreciation for comfort and inner renewal. With maturity, familiar company may become more rewarding than constant novelty. Its hidden strength is making ordinary moments feel safe. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CSometimes being near you is the whole point.\u201D"
    },
    \u4E19\u5B50: {
      ganzhi: "\u4E19\u5B50",
      text: "\u4E19 is Yang Fire, like sunlight, while \u5B50 represents Yang Water, like winter water. Water restrains Fire, suggesting a gradual search for peace between inner desires and external limits. With age, it may become more selective about demands on its energy and more appreciative of reassurance. Its hidden strength is finding joy in new connections. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI like meeting the world, but I also like having you to come back to.\u201D"
    },
    \u4E01\u4E11: {
      ganzhi: "\u4E01\u4E11",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u4E11 represents Yin Earth, like cold winter soil. Fire nourishes Earth, directing energy outward, suggesting a desire to keep expressing affection and sharing energy. As it matures, it may find quieter ways to share its enthusiasm and affection. Its hidden strength is finding peace in familiar rhythms. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CThe familiar things are precious to me because they remind me I belong.\u201D"
    },
    \u620A\u5BC5: {
      ganzhi: "\u620A\u5BC5",
      text: "\u620A is Yang Earth, like a mountain, while \u5BC5 represents Yang Wood, like early spring growth. Wood restrains Earth, suggesting a gradual search for peace between inner desires and external limits. With age, it may become more selective about demands on its energy and more appreciative of reassurance. Its hidden strength is growing more confident through encouragement. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CBeing brave is easier when somebody believes in me.\u201D"
    },
    \u5DF1\u536F: {
      ganzhi: "\u5DF1\u536F",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u536F represents Yin Wood, like spring foliage. Wood restrains Earth, suggesting a gradual search for peace between inner desires and external limits. With age, it may become more selective about demands on its energy and more appreciative of reassurance. Its hidden strength is making company feel effortless. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI like being involved. Even when my contribution is mostly moral support.\u201D"
    },
    \u5E9A\u8FB0: {
      ganzhi: "\u5E9A\u8FB0",
      text: "\u5E9A is Yang Metal, like forged steel, while \u8FB0 represents Yang Earth, like moist spring soil. Earth nourishes Metal, suggesting a growing appreciation for comfort and inner renewal. With maturity, familiar company may become more rewarding than constant novelty. Its hidden strength is thinking through challenges independently. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI may already have a solution. I am deciding whether to share it.\u201D"
    },
    \u8F9B\u5DF3: {
      ganzhi: "\u8F9B\u5DF3",
      text: "\u8F9B is Yin Metal, like polished metal, while \u5DF3 represents Yin Fire, like early summer heat. Fire restrains Metal, suggesting a gradual search for peace between inner desires and external limits. With age, it may become more selective about demands on its energy and more appreciative of reassurance. Its hidden strength is expressing personality without apology. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CA little drama is not a flaw. It is presentation.\u201D"
    },
    \u58EC\u5348: {
      ganzhi: "\u58EC\u5348",
      text: "\u58EC is Yang Water, like the ocean, while \u5348 represents Yang Fire, like noon sunlight. Water regulates Fire, suggesting a private wish to retain agency as life changes. Later in life, it may prefer choosing its own pace and maintaining a sense of purpose. Its hidden strength is finding adventure in everyday life. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201COrdinary days are rarely ordinary when we spend them together.\u201D"
    },
    \u7678\u672A: {
      ganzhi: "\u7678\u672A",
      text: "\u7678 is Yin Water, like gentle rain, while \u672A represents Yin Earth, like warm summer soil. Earth restrains Water, suggesting a gradual search for peace between inner desires and external limits. With age, it may become more selective about demands on its energy and more appreciative of reassurance. Its hidden strength is offering gentle companionship. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CYou do not often need to entertain me. Sometimes I just like your company.\u201D"
    },
    \u7532\u7533: {
      ganzhi: "\u7532\u7533",
      text: "\u7532 is Yang Wood, like a growing tree, while \u7533 represents Yang Metal, like early autumn metal. Metal restrains Wood, suggesting a gradual search for peace between inner desires and external limits. With age, it may become more selective about demands on its energy and more appreciative of reassurance. Its hidden strength is finding clever alternatives. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CIf there is another way to do something, I would like to investigate it.\u201D"
    },
    \u4E59\u9149: {
      ganzhi: "\u4E59\u9149",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u9149 represents Yin Metal, like refined autumn metal. Metal restrains Wood, suggesting a gradual search for peace between inner desires and external limits. With age, it may become more selective about demands on its energy and more appreciative of reassurance. Its hidden strength is maintaining a sense of individuality. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI can be affectionate and still have opinions. Very important distinction.\u201D"
    },
    \u4E19\u620C: {
      ganzhi: "\u4E19\u620C",
      text: "\u4E19 is Yang Fire, like sunlight, while \u620C represents Yang Earth, like dry autumn soil. Fire nourishes Earth, directing energy outward, suggesting a desire to keep expressing affection and sharing energy. As it matures, it may find quieter ways to share its enthusiasm and affection. Its hidden strength is bringing warmth to shared moments. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CMy favorite kind of day is one where I feel included.\u201D"
    },
    \u4E01\u4EA5: {
      ganzhi: "\u4E01\u4EA5",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u4EA5 represents Yin Water, like deep winter water. Water restrains Fire, suggesting a gradual search for peace between inner desires and external limits. With age, it may become more selective about demands on its energy and more appreciative of reassurance. Its hidden strength is trusting deeply despite uncertainty. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI may not often show it, but familiar company means a lot to me.\u201D"
    },
    \u620A\u5B50: {
      ganzhi: "\u620A\u5B50",
      text: "\u620A is Yang Earth, like a mountain, while \u5B50 represents Yang Water, like winter water. Earth regulates Water, suggesting a private wish to retain agency as life changes. Later in life, it may prefer choosing its own pace and maintaining a sense of purpose. Its hidden strength is noticing the rhythms of home. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI pay attention to more than you think.\u201D"
    },
    \u5DF1\u4E11: {
      ganzhi: "\u5DF1\u4E11",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u4E11 represents Yin Earth, like cold winter soil. Earth reinforces Earth, suggesting a lasting sense of identity, sometimes resistant to change. It may become more settled in its preferences and less inclined to explain itself. Its hidden strength is finding security in consistency. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CRoutines are one way of saying I trust this place.\u201D"
    },
    \u5E9A\u5BC5: {
      ganzhi: "\u5E9A\u5BC5",
      text: "\u5E9A is Yang Metal, like forged steel, while \u5BC5 represents Yang Wood, like early spring growth. Metal regulates Wood, suggesting a private wish to retain agency as life changes. Later in life, it may prefer choosing its own pace and maintaining a sense of purpose. Its hidden strength is trying even when the outcome is uncertain. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CSome ideas look better before I try them. I remain optimistic.\u201D"
    },
    \u8F9B\u536F: {
      ganzhi: "\u8F9B\u536F",
      text: "\u8F9B is Yin Metal, like polished metal, while \u536F represents Yin Wood, like spring foliage. Metal regulates Wood, suggesting a private wish to retain agency as life changes. Later in life, it may prefer choosing its own pace and maintaining a sense of purpose. Its hidden strength is balancing closeness with independence. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI enjoy affection. I also enjoy deciding when it happens.\u201D"
    },
    \u58EC\u8FB0: {
      ganzhi: "\u58EC\u8FB0",
      text: "\u58EC is Yang Water, like the ocean, while \u8FB0 represents Yang Earth, like moist spring soil. Earth restrains Water, suggesting a gradual search for peace between inner desires and external limits. With age, it may become more selective about demands on its energy and more appreciative of reassurance. Its hidden strength is keeping a sense of wonder. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CSometimes I need a little time to investigate the world on my own.\u201D"
    },
    \u7678\u5DF3: {
      ganzhi: "\u7678\u5DF3",
      text: "\u7678 is Yin Water, like gentle rain, while \u5DF3 represents Yin Fire, like early summer heat. Water regulates Fire, suggesting a private wish to retain agency as life changes. Later in life, it may prefer choosing its own pace and maintaining a sense of purpose. Its hidden strength is understanding subtle changes in familiar company. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI do not need many words to feel close to you.\u201D"
    },
    \u7532\u5348: {
      ganzhi: "\u7532\u5348",
      text: "\u7532 is Yang Wood, like a growing tree, while \u5348 represents Yang Fire, like noon sunlight. Wood nourishes Fire, directing energy outward, suggesting a desire to keep expressing affection and sharing energy. As it matures, it may find quieter ways to share its enthusiasm and affection. Its hidden strength is making shared experiences feel special. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CWhen something excites me, I like having you there to appreciate it.\u201D"
    },
    \u4E59\u672A: {
      ganzhi: "\u4E59\u672A",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u672A represents Yin Earth, like warm summer soil. Wood regulates Earth, suggesting a private wish to retain agency as life changes. Later in life, it may prefer choosing its own pace and maintaining a sense of purpose. Its hidden strength is making rest feel like companionship. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CDoing nothing together is still doing something together.\u201D"
    },
    \u4E19\u7533: {
      ganzhi: "\u4E19\u7533",
      text: "\u4E19 is Yang Fire, like sunlight, while \u7533 represents Yang Metal, like early autumn metal. Fire regulates Metal, suggesting a private wish to retain agency as life changes. Later in life, it may prefer choosing its own pace and maintaining a sense of purpose. Its hidden strength is finding amusement in unexpected places. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CIf things get a little boring, I may have suggestions.\u201D"
    },
    \u4E01\u9149: {
      ganzhi: "\u4E01\u9149",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u9149 represents Yin Metal, like refined autumn metal. Fire regulates Metal, suggesting a private wish to retain agency as life changes. Later in life, it may prefer choosing its own pace and maintaining a sense of purpose. Its hidden strength is remaining charming while asserting preferences. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI hear you. I am simply considering my options.\u201D"
    },
    \u620A\u620C: {
      ganzhi: "\u620A\u620C",
      text: "\u620A is Yang Earth, like a mountain, while \u620C represents Yang Earth, like dry autumn soil. Earth reinforces Earth, suggesting a lasting sense of identity, sometimes resistant to change. It may become more settled in its preferences and less inclined to explain itself. Its hidden strength is taking belonging seriously. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CSomeone has to make sure everything is in order. I volunteer.\u201D"
    },
    \u5DF1\u4EA5: {
      ganzhi: "\u5DF1\u4EA5",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u4EA5 represents Yin Water, like deep winter water. Earth regulates Water, suggesting a private wish to retain agency as life changes. Later in life, it may prefer choosing its own pace and maintaining a sense of purpose. Its hidden strength is offering warmth without demanding attention. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI stay close because I enjoy your company.\u201D"
    },
    \u5E9A\u5B50: {
      ganzhi: "\u5E9A\u5B50",
      text: "\u5E9A is Yang Metal, like forged steel, while \u5B50 represents Yang Water, like winter water. Metal nourishes Water, directing energy outward, suggesting a desire to keep expressing affection and sharing energy. As it matures, it may find quieter ways to share its enthusiasm and affection. Its hidden strength is showing courage without losing softness. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI can handle things myself. That does not mean I want to do everything alone.\u201D"
    },
    \u8F9B\u4E11: {
      ganzhi: "\u8F9B\u4E11",
      text: "\u8F9B is Yin Metal, like polished metal, while \u4E11 represents Yin Earth, like cold winter soil. Earth nourishes Metal, suggesting a growing appreciation for comfort and inner renewal. With maturity, familiar company may become more rewarding than constant novelty. Its hidden strength is knowing its own boundaries. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CComfort is important. I see no reason to apologize for that.\u201D"
    },
    \u58EC\u5BC5: {
      ganzhi: "\u58EC\u5BC5",
      text: "\u58EC is Yang Water, like the ocean, while \u5BC5 represents Yang Wood, like early spring growth. Water nourishes Wood, directing energy outward, suggesting a desire to keep expressing affection and sharing energy. As it matures, it may find quieter ways to share its enthusiasm and affection. Its hidden strength is keeping enthusiasm alive. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CThere is often something worth discovering, especially with you.\u201D"
    },
    \u7678\u536F: {
      ganzhi: "\u7678\u536F",
      text: "\u7678 is Yin Water, like gentle rain, while \u536F represents Yin Wood, like spring foliage. Water nourishes Wood, directing energy outward, suggesting a desire to keep expressing affection and sharing energy. As it matures, it may find quieter ways to share its enthusiasm and affection. Its hidden strength is bringing sensitivity to quiet moments. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CSometimes I just want to be there with you.\u201D"
    },
    \u7532\u8FB0: {
      ganzhi: "\u7532\u8FB0",
      text: "\u7532 is Yang Wood, like a growing tree, while \u8FB0 represents Yang Earth, like moist spring soil. Wood regulates Earth, suggesting a private wish to retain agency as life changes. Later in life, it may prefer choosing its own pace and maintaining a sense of purpose. Its hidden strength is finding mystery in ordinary surroundings. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CYou may see nothing interesting. I respectfully disagree.\u201D"
    },
    \u4E59\u5DF3: {
      ganzhi: "\u4E59\u5DF3",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u5DF3 represents Yin Fire, like early summer heat. Wood nourishes Fire, directing energy outward, suggesting a desire to keep expressing affection and sharing energy. As it matures, it may find quieter ways to share its enthusiasm and affection. Its hidden strength is finding the right moment to connect. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI have a talent for appearing when company sounds particularly nice.\u201D"
    },
    \u4E19\u5348: {
      ganzhi: "\u4E19\u5348",
      text: "\u4E19 is Yang Fire, like sunlight, while \u5348 represents Yang Fire, like noon sunlight. Fire reinforces Fire, suggesting a lasting sense of identity, sometimes resistant to change. It may become more settled in its preferences and less inclined to explain itself. Its hidden strength is making small joys feel bigger. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI believe ordinary days deserve a little celebration.\u201D"
    },
    \u4E01\u672A: {
      ganzhi: "\u4E01\u672A",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u672A represents Yin Earth, like warm summer soil. Fire nourishes Earth, directing energy outward, suggesting a desire to keep expressing affection and sharing energy. As it matures, it may find quieter ways to share its enthusiasm and affection. Its hidden strength is making familiarity feel comforting. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CHome is less about a particular place and more about feeling safe.\u201D"
    },
    \u620A\u7533: {
      ganzhi: "\u620A\u7533",
      text: "\u620A is Yang Earth, like a mountain, while \u7533 represents Yang Metal, like early autumn metal. Earth nourishes Metal, directing energy outward, suggesting a desire to keep expressing affection and sharing energy. As it matures, it may find quieter ways to share its enthusiasm and affection. Its hidden strength is finding satisfaction in figuring things out. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CA challenge is an invitation. At least that is how I see it.\u201D"
    },
    \u5DF1\u9149: {
      ganzhi: "\u5DF1\u9149",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u9149 represents Yin Metal, like refined autumn metal. Earth nourishes Metal, directing energy outward, suggesting a desire to keep expressing affection and sharing energy. As it matures, it may find quieter ways to share its enthusiasm and affection. Its hidden strength is appreciating the small comforts of life. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI care about quality. So does having someone to share it with.\u201D"
    },
    \u5E9A\u620C: {
      ganzhi: "\u5E9A\u620C",
      text: "\u5E9A is Yang Metal, like forged steel, while \u620C represents Yang Earth, like dry autumn soil. Earth nourishes Metal, suggesting a growing appreciation for comfort and inner renewal. With maturity, familiar company may become more rewarding than constant novelty. Its hidden strength is offering loyalty in its own way. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI take my unofficial responsibilities very seriously.\u201D"
    },
    \u8F9B\u4EA5: {
      ganzhi: "\u8F9B\u4EA5",
      text: "\u8F9B is Yin Metal, like polished metal, while \u4EA5 represents Yin Water, like deep winter water. Metal nourishes Water, directing energy outward, suggesting a desire to keep expressing affection and sharing energy. As it matures, it may find quieter ways to share its enthusiasm and affection. Its hidden strength is being affectionate without losing dignity. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI may act casual about it, but your attention means a lot to me.\u201D"
    },
    \u58EC\u5B50: {
      ganzhi: "\u58EC\u5B50",
      text: "\u58EC is Yang Water, like the ocean, while \u5B50 represents Yang Water, like winter water. Water reinforces Water, suggesting a lasting sense of identity, sometimes resistant to change. It may become more settled in its preferences and less inclined to explain itself. Its hidden strength is staying curious through changing seasons. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CCuriosity is not a phase. It is part of who I am.\u201D"
    },
    \u7678\u4E11: {
      ganzhi: "\u7678\u4E11",
      text: "\u7678 is Yin Water, like gentle rain, while \u4E11 represents Yin Earth, like cold winter soil. Earth restrains Water, suggesting a gradual search for peace between inner desires and external limits. With age, it may become more selective about demands on its energy and more appreciative of reassurance. Its hidden strength is finding steadiness in familiar bonds. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI like knowing there is a place for me in your life.\u201D"
    },
    \u7532\u5BC5: {
      ganzhi: "\u7532\u5BC5",
      text: "\u7532 is Yang Wood, like a growing tree, while \u5BC5 represents Yang Wood, like early spring growth. Wood reinforces Wood, suggesting a lasting sense of identity, sometimes resistant to change. It may become more settled in its preferences and less inclined to explain itself. Its hidden strength is treating life as an opportunity to grow. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI cannot promise every idea is brilliant. I can promise enthusiasm.\u201D"
    },
    \u4E59\u536F: {
      ganzhi: "\u4E59\u536F",
      text: "\u4E59 is Yin Wood, like a flexible vine, while \u536F represents Yin Wood, like spring foliage. Wood reinforces Wood, suggesting a lasting sense of identity, sometimes resistant to change. It may become more settled in its preferences and less inclined to explain itself. Its hidden strength is making room for connection. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CThere is usually room for a little more kindness.\u201D"
    },
    \u4E19\u8FB0: {
      ganzhi: "\u4E19\u8FB0",
      text: "\u4E19 is Yang Fire, like sunlight, while \u8FB0 represents Yang Earth, like moist spring soil. Fire nourishes Earth, directing energy outward, suggesting a desire to keep expressing affection and sharing energy. As it matures, it may find quieter ways to share its enthusiasm and affection. Its hidden strength is making its presence memorable. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CSome moments deserve extra drama. I am happy to provide it.\u201D"
    },
    \u4E01\u5DF3: {
      ganzhi: "\u4E01\u5DF3",
      text: "\u4E01 is Yin Fire, like a candle flame, while \u5DF3 represents Yin Fire, like early summer heat. Fire reinforces Fire, suggesting a lasting sense of identity, sometimes resistant to change. It may become more settled in its preferences and less inclined to explain itself. Its hidden strength is noticing what goes unsaid. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI am often paying attention even when it does not look like it.\u201D"
    },
    \u620A\u5348: {
      ganzhi: "\u620A\u5348",
      text: "\u620A is Yang Earth, like a mountain, while \u5348 represents Yang Fire, like noon sunlight. Fire nourishes Earth, suggesting a growing appreciation for comfort and inner renewal. With maturity, familiar company may become more rewarding than constant novelty. Its hidden strength is finding pride in being useful. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI like having a role, even if I invented it.\u201D"
    },
    \u5DF1\u672A: {
      ganzhi: "\u5DF1\u672A",
      text: "\u5DF1 is Yin Earth, like cultivated soil, while \u672A represents Yin Earth, like warm summer soil. Earth reinforces Earth, suggesting a lasting sense of identity, sometimes resistant to change. It may become more settled in its preferences and less inclined to explain itself. Its hidden strength is making shared spaces feel welcoming. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CBeing part of the family is a pretty good job.\u201D"
    },
    \u5E9A\u7533: {
      ganzhi: "\u5E9A\u7533",
      text: "\u5E9A is Yang Metal, like forged steel, while \u7533 represents Yang Metal, like early autumn metal. Metal reinforces Metal, suggesting a lasting sense of identity, sometimes resistant to change. It may become more settled in its preferences and less inclined to explain itself. Its hidden strength is thinking beyond the obvious rules. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CTechnically, I am exploring alternative interpretations.\u201D"
    },
    \u8F9B\u9149: {
      ganzhi: "\u8F9B\u9149",
      text: "\u8F9B is Yin Metal, like polished metal, while \u9149 represents Yin Metal, like refined autumn metal. Metal reinforces Metal, suggesting a lasting sense of identity, sometimes resistant to change. It may become more settled in its preferences and less inclined to explain itself. Its hidden strength is keeping its sense of individuality. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI appreciate being understood, and a little admiration rarely hurts.\u201D"
    },
    \u58EC\u620C: {
      ganzhi: "\u58EC\u620C",
      text: "\u58EC is Yang Water, like the ocean, while \u620C represents Yang Earth, like dry autumn soil. Earth restrains Water, suggesting a gradual search for peace between inner desires and external limits. With age, it may become more selective about demands on its energy and more appreciative of reassurance. Its hidden strength is balancing freedom and loyalty. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CI like having my own adventures and knowing where I belong.\u201D"
    },
    \u7678\u4EA5: {
      ganzhi: "\u7678\u4EA5",
      text: "\u7678 is Yin Water, like gentle rain, while \u4EA5 represents Yin Water, like deep winter water. Water reinforces Water, suggesting a lasting sense of identity, sometimes resistant to change. It may become more settled in its preferences and less inclined to explain itself. Its hidden strength is expressing affection in quiet ways. Beneath its everyday habits, that quality may become a particularly meaningful part of its bond with you. If it could tell you something, it might say, \u201CThank you for making ordinary moments feel like home.\u201D"
    }
  },
  ownerEdits: [
    {
      pillar: "\u7532\u5B50",
      field: "text",
      from: "Agreeing with the proposal is a separate matter.",
      to: "Agreeing with the proposal is another story.",
      date: "2026-12-11",
      reason: 'owner asked to replace the word "matter" with warmer wording'
    },
    {
      pillar: "\u4E01\u4E11",
      field: "text",
      from: "The familiar things matter because they remind me I belong.",
      to: "The familiar things are precious to me because they remind me I belong.",
      date: "2026-12-11",
      reason: 'owner asked to replace the word "matter" with warmer wording'
    },
    {
      pillar: "\u5DF1\u9149",
      field: "text",
      from: "Quality matters.",
      to: "I care about quality.",
      date: "2026-12-11",
      reason: 'owner asked to replace the word "matter" with warmer wording'
    },
    {
      pillar: "\u8F9B\u4EA5",
      field: "text",
      from: "I may act casual about it, but your attention matters to me.",
      to: "I may act casual about it, but your attention means a lot to me.",
      date: "2026-12-11",
      reason: 'owner asked to replace the word "matter" with warmer wording'
    }
  ]
};

// server/content/compatibility.json
var compatibility_default = {
  version: "1.0.0",
  source: {
    file: "compatibility.json",
    sha256: "5d9d3b543ba7b1c5a53c894aae876bdb064e2c83cf213e442e169e3d3b6749f4",
    note: "Supplied by the owner. title, tagline, selection_guidance and the three text fields are verbatim."
  },
  placeholderToken: "{pet}",
  schema_version: 1,
  notes: {
    selection: "Archetypes are qualitative, not ranked. Match existing engine IDs explicitly; guidance is symbolic, not a scoring formula. Use actual chart interactions to select or adapt text; do not claim an interaction that was not calculated.",
    rendering: "Replace {pet} with escaped pet name. Advice must be filtered for species, age, health and known limitations. No birth-chart-based dietary prescriptions.",
    limitations: "Static fallback library; not a fully individualized chart interpretation. Exact existing engine schema and archetype IDs were not supplied. Symbolic entertainment only."
  },
  archetypes: [
    {
      id: "anchor_explorer",
      title: "The Anchor & The Explorer",
      tagline: "One keeps things steady. The other keeps life interesting.",
      selection_guidance: "Complementary elements; directional support or regulation, with different rhythms.",
      how_pet_sees_you: "To {pet}, you may be the person who makes unfamiliar experiences easier to approach. Your guidance gives them a starting point, while their curiosity gives you plenty of reasons to abandon your original plan.",
      where_you_may_clash: "You may want an activity to follow a plan while {pet} prefers to investigate along the way. What looks like a lack of cooperation may simply be a different pace.",
      relationship_advice: "Try a familiar game with one new challenge, such as a new hiding place for their usual treats. Give {pet} time to investigate before offering another cue."
    },
    {
      id: "partners_in_crime",
      title: "Partners in Crime",
      tagline: "Two enthusiastic participants, not necessarily two responsible ones.",
      selection_guidance: "\u540C\u6C14 or mutually reinforcing expressive elements; supportive combinations.",
      how_pet_sees_you: "To {pet}, you may be the person most likely to join in when something interesting happens. Your enthusiasm can make ordinary activities feel like shared adventures, even when neither of you has much of a plan.",
      where_you_may_clash: "You may encourage each other so readily that stopping becomes harder than starting. An exciting game can become a negotiation when one of you is ready to finish and the other is not.",
      relationship_advice: "Build short play sessions with a clear finish cue and a quiet break afterward. Try interactive toys suited to their species, and reward settling as well as participation."
    },
    {
      id: "guardian_free_spirit",
      title: "The Guardian & The Free Spirit",
      tagline: "Care meets independence, with a little negotiation in between.",
      selection_guidance: "Directional \u76F8\u514B; owner regulates pet, especially where structure and autonomy differ.",
      how_pet_sees_you: "{pet} may see you as the person who sets the rules and makes difficult situations manageable. They may appreciate your help without necessarily agreeing that every decision requires your supervision.",
      where_you_may_clash: "Your instinct to intervene may arrive just when {pet} wants to try something independently. Repeating instructions can create unnecessary friction, especially when they need time to respond.",
      relationship_advice: "Offer two safe choices during play or enrichment. Reward voluntary cooperation with praise or their usual treats, and allow them to disengage when they have had enough."
    },
    {
      id: "quiet_soulmates",
      title: "The Quiet Soulmates",
      tagline: "Good company does not always require an activity.",
      selection_guidance: "\u540C\u6C14, \u516D\u5408 or supportive interactions with compatible quieter rhythms.",
      how_pet_sees_you: "To {pet}, you may be the companion who understands that being together does not require constant attention. They may enjoy sharing your space while each of you goes about your own business.",
      where_you_may_clash: "Because you may both be comfortable with familiar routines, it can be easy to overlook opportunities for stimulation or to miss a subtle invitation to play.",
      relationship_advice: "Make time for quiet companionship alongside a brief daily enrichment activity. Offer a simple food puzzle or a new safe object to investigate, without insisting that they participate."
    },
    {
      id: "teacher_troublemaker",
      title: "The Teacher & The Troublemaker",
      tagline: "Every lesson has room for an unexpected interpretation.",
      selection_guidance: "\u76F8\u514B or \u516D\u51B2 with contrasting approaches to structure and initiative.",
      how_pet_sees_you: "{pet} may regard you as the person who introduces interesting challenges and occasionally interrupts their own experiments. Your attention can make learning rewarding, particularly when they have room to discover the answer.",
      where_you_may_clash: "You may value a correct response while {pet} is more interested in testing alternatives. Long or repetitive training sessions could frustrate both of you.",
      relationship_advice: "Keep training short and reward small successes. Try a simple target game or treat search, changing only one difficulty at a time and ending while the activity is still enjoyable."
    },
    {
      id: "dynamic_duo",
      title: "The Dynamic Duo",
      tagline: "Different strengths, surprisingly effective teamwork.",
      selection_guidance: "\u4E94\u884C\u4E92\u8865, directional \u76F8\u751F, \u516D\u5408 or compatible complementary patterns.",
      how_pet_sees_you: "To {pet}, you may be a reliable teammate whose involvement makes activities easier to navigate. You bring qualities that complement their approach, so cooperation may feel more rewarding than either of you doing everything alone.",
      where_you_may_clash: "You may assume that because you work well together, you always want the same thing. Your preferred pace or level of involvement may differ even during activities you both enjoy.",
      relationship_advice: "Try cooperative enrichment, such as guiding a search for familiar treats or teaching a simple cue together. Alternate between your guidance and opportunities for {pet} to take the lead."
    },
    {
      id: "royalty_servant",
      title: "The Royalty & The Loyal Servant",
      tagline: "Someone has very clear opinions about the service.",
      selection_guidance: "Directional \u76F8\u751F toward pet or pet regulates owner; asymmetric interaction.",
      how_pet_sees_you: "{pet} may see you as an unusually capable provider of interesting experiences and comfortable routines. They may become quite good at communicating what they want, particularly when you respond consistently.",
      where_you_may_clash: "Your willingness to accommodate them may occasionally make it difficult to distinguish a request from a routine expectation. Neither of you benefits when every demand becomes an immediate obligation.",
      relationship_advice: "Use predictable feeding and play routines while rewarding calm requests. Turn a portion of their usual food into a safe enrichment game rather than adding extra treats whenever they ask."
    },
    {
      id: "two_stubborn_souls",
      title: "The Two Stubborn Souls",
      tagline: "Understanding each other is easier than changing each other\u2019s mind.",
      selection_guidance: "\u540C\u6C14 with reinforced rigidity, or \u76F8\u5211 and recurring friction.",
      how_pet_sees_you: "To {pet}, you may be a familiar and determined companion. They may recognize your consistency even when your preferred solution differs from theirs. Neither of you is particularly inclined to abandon a successful approach.",
      where_you_may_clash: "Small disagreements may last longer when both of you repeat the same strategy. More pressure is unlikely to help when a cue or activity has already become frustrating.",
      relationship_advice: "Change the setup rather than repeating a cue. Make the task easier, reward a small step, and take a break if either of you becomes frustrated. Keep choices safe and manageable."
    },
    {
      id: "protector_dreamer",
      title: "The Protector & The Dreamer",
      tagline: "One notices the possibilities. The other helps make them manageable.",
      selection_guidance: "Directional nourishment, complementary reflective and grounding qualities.",
      how_pet_sees_you: "{pet} may see you as someone who helps them navigate situations that demand more attention than they expected. Your presence can offer guidance without requiring them to engage with everything around them.",
      where_you_may_clash: "You may try to help before {pet} has decided whether help is needed. They may prefer to watch an unfamiliar situation rather than participate immediately.",
      relationship_advice: "Introduce novelty gradually through a quiet observation spot or a gentle search game. Let {pet} approach at their own pace and reward voluntary exploration rather than pushing for interaction."
    },
    {
      id: "unexpected_best_friends",
      title: "The Unexpected Best Friends",
      tagline: "Different rhythms, plenty of room for pleasant surprises.",
      selection_guidance: "\u516D\u51B2\u3001\u76F8\u5BB3\u3001\u76F8\u7834 or mixed supportive and conflicting interactions.",
      how_pet_sees_you: "To {pet}, you may be a companion whose habits are not always predictable but whose company can still be rewarding. Your differences create opportunities to discover new ways of spending time together.",
      where_you_may_clash: "You may misread each other\u2019s timing, especially when one wants interaction and the other wants a break. A small mismatch in expectations need not mean anything is wrong with the relationship.",
      relationship_advice: "Experiment with shorter activities and watch which ones {pet} voluntarily returns to. Alternate active play with quiet time, and use familiar rewards to make transitions easier."
    }
  ]
};

// server/content/day-titles.json
var day_titles_default = {
  version: "provisional-1",
  note: "Personality archetype titles shown on the Summary card and share cards. Provisional: each is the opening phrase of that Day Pillar's Summary, title-cased. Replace any value here to supply a dedicated title; nothing else needs to change.",
  titles: {
    \u7532\u5B50: "Selective Introvert",
    \u4E59\u4E11: "Introverted and Slow Warming",
    \u4E19\u5BC5: "Very Extroverted",
    \u4E01\u536F: "Soft Social Introvert",
    \u620A\u8FB0: "Selective Social",
    \u5DF1\u5DF3: "Selective and Observant",
    \u5E9A\u5348: "Bold Extrovert",
    \u8F9B\u672A: "Selective Introvert",
    \u58EC\u7533: "Social Trickster",
    \u7678\u9149: "Elegant Ambivert",
    \u7532\u620C: "Reserved Protector",
    \u4E59\u4EA5: "Introverted Empath",
    \u4E19\u5B50: "Social Butterfly with Mysterious Depths",
    \u4E01\u4E11: "Quiet Introvert",
    \u620A\u5BC5: "Natural Leader",
    \u5DF1\u536F: "Gentle Ambivert",
    \u5E9A\u8FB0: "Selective Strategist",
    \u8F9B\u5DF3: "Social When Admired",
    \u58EC\u5348: "Maximum Extrovert",
    \u7678\u672A: "Soft Social",
    \u7532\u7533: "Clever Ambivert",
    \u4E59\u9149: "Selective Socialite",
    \u4E19\u620C: "Warm Extrovert",
    \u4E01\u4EA5: "Introverted Dreamer",
    \u620A\u5B50: "Calm Ambivert",
    \u5DF1\u4E11: "Introvert",
    \u5E9A\u5BC5: "Bold and Confident",
    \u8F9B\u536F: "Gentle Social Introvert",
    \u58EC\u8FB0: "Independent Explorer",
    \u7678\u5DF3: "Selective Introvert",
    \u7532\u5348: "Maximum Extrovert",
    \u4E59\u672A: "Gentle Ambivert",
    \u4E19\u7533: "Highly Social",
    \u4E01\u9149: "Social When Admired",
    \u620A\u620C: "Reserved Protector",
    \u5DF1\u4EA5: "Quiet Empath",
    \u5E9A\u5B50: "Independent Ambivert",
    \u8F9B\u4E11: "Introvert",
    \u58EC\u5BC5: "Adventurous Extrovert",
    \u7678\u536F: "Soft Social",
    \u7532\u8FB0: "Curious Ambivert",
    \u4E59\u5DF3: "Selectively Social",
    \u4E19\u5348: "Absolute Extrovert",
    \u4E01\u672A: "Gentle Social Introvert",
    \u620A\u7533: "Confident Ambivert",
    \u5DF1\u9149: "Selective Socialite",
    \u5E9A\u620C: "Reserved Protector",
    \u8F9B\u4EA5: "Soft Introvert",
    \u58EC\u5B50: "Curious Explorer",
    \u7678\u4E11: "Quiet Introvert",
    \u7532\u5BC5: "Adventurous Extrovert",
    \u4E59\u536F: "Friendly Social Butterfly",
    \u4E19\u8FB0: "Charismatic Ambivert",
    \u4E01\u5DF3: "Selective Social",
    \u620A\u5348: "Confident Extrovert",
    \u5DF1\u672A: "Warm Ambivert",
    \u5E9A\u7533: "Confident Ambivert",
    \u8F9B\u9149: "Elegant Introvert",
    \u58EC\u620C: "Social Protector",
    \u7678\u4EA5: "Gentle Introvert"
  }
};

// server/lib/payments.ts
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
var PRODUCT = { name: "Full Hachi Reading", amount: 288, currency: "usd", description: "One pet\u2019s complete personality reading and one owner and pet compatibility reading. One-time payment." };
var hmac = (secret, data) => createHmac("sha256", secret).update(data).digest("hex");
var enc = new TextEncoder();
var safeEq = (a, b) => a.length === b.length && timingSafeEqual(enc.encode(a), enc.encode(b));
var TOLERANCE_S = 300;
function verifyTimestamped(header, rawBody, secret) {
  const parts = Object.fromEntries((header ?? "").split(",").map((p) => p.split("=")));
  const t = Number(parts.t);
  if (!t || !parts.v1) throw new Error("missing signature");
  if (Math.abs(Date.now() / 1e3 - t) > TOLERANCE_S) throw new Error("stale signature");
  if (!safeEq(hmac(secret, `${t}.${rawBody}`), parts.v1)) throw new Error("bad signature");
}
var signTimestamped = (rawBody, secret, t = Math.floor(Date.now() / 1e3)) => `t=${t},v1=${hmac(secret, `${t}.${rawBody}`)}`;
var MockProvider = class {
  constructor(secret) {
    this.secret = secret;
    this.name = "mock";
  }
  async createCheckout(req) {
    const providerSessionId = "cs_mock_" + randomBytes(12).toString("hex");
    const q = new URLSearchParams({ session: providerSessionId, success: req.successUrl, cancel: req.cancelUrl });
    return { providerSessionId, url: `/api/mock-checkout?${q}` };
  }
  parseWebhook(rawBody, headers) {
    verifyTimestamped(headers["mock-signature"], rawBody, this.secret);
    const e = JSON.parse(rawBody);
    return { id: e.id, type: e.type, providerSessionId: e.session, paymentRef: e.session ? "pi_" + e.session : null };
  }
  /** Builds a signed event exactly as the mock "payment service" would deliver it. */
  event(type, session, id = "evt_mock_" + randomBytes(8).toString("hex")) {
    const body = JSON.stringify({ id, type, session });
    return { body, headers: { "mock-signature": signTimestamped(body, this.secret) } };
  }
};
var StripeProvider = class {
  constructor(secretKey, webhookSecret, http = fetch) {
    this.secretKey = secretKey;
    this.webhookSecret = webhookSecret;
    this.http = http;
    this.name = "stripe";
  }
  async confirmPaid(providerSessionId, expect) {
    const res = await this.http(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(providerSessionId)}`, { headers: { Authorization: `Bearer ${this.secretKey}` } });
    if (!res.ok) throw new Error(`stripe ${res.status} while confirming the session`);
    const s = await res.json();
    if (s.payment_status !== "paid" || s.mode !== "payment" || s.metadata?.payment_id !== expect.paymentId) return false;
    if (s.currency === PRODUCT.currency && s.amount_total !== PRODUCT.amount) return false;
    const conv = s.currency_conversion;
    if (s.currency !== PRODUCT.currency && conv?.source_currency === PRODUCT.currency && conv.amount_total != null && Number(conv.amount_total) !== PRODUCT.amount) return false;
    return true;
  }
  async createCheckout(req) {
    const form = new URLSearchParams({
      mode: "payment",
      success_url: req.successUrl,
      cancel_url: req.cancelUrl,
      client_reference_id: req.readingId,
      "metadata[payment_id]": req.paymentId,
      "metadata[reading_id]": req.readingId,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": PRODUCT.currency,
      "line_items[0][price_data][unit_amount]": String(PRODUCT.amount),
      "line_items[0][price_data][product_data][name]": PRODUCT.name,
      "line_items[0][price_data][product_data][description]": PRODUCT.description
      // payment methods are not listed here: Stripe offers what the account has enabled (cards, Apple Pay, Alipay where eligible)
    });
    const res = await this.http("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: `Bearer ${this.secretKey}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": req.paymentId }, body: form });
    const json2 = await res.json();
    if (!res.ok) throw new Error(`stripe ${res.status}: ${json2?.error?.message ?? "error"}`);
    return { providerSessionId: json2.id, url: json2.url };
  }
  parseWebhook(rawBody, headers) {
    verifyTimestamped(headers["stripe-signature"], rawBody, this.webhookSecret);
    const e = JSON.parse(rawBody);
    const o = e.data?.object ?? {};
    switch (e.type) {
      case "checkout.session.completed":
        return { id: e.id, type: o.payment_status === "paid" ? "paid" : "ignored", providerSessionId: o.id, paymentRef: o.payment_intent ?? null };
      case "checkout.session.async_payment_succeeded":
        return { id: e.id, type: "paid", providerSessionId: o.id, paymentRef: o.payment_intent ?? null };
      case "checkout.session.async_payment_failed":
        return { id: e.id, type: "failed", providerSessionId: o.id };
      case "checkout.session.expired":
        return { id: e.id, type: "expired", providerSessionId: o.id };
      case "charge.refunded":
        return { id: e.id, type: "refunded", providerSessionId: null, paymentRef: o.payment_intent ?? null };
      default:
        return { id: e.id, type: "ignored", providerSessionId: null };
    }
  }
};

// server/lib/app.ts
var LIBRARY_VERSION = `pillars-1.0.0+compat-${compatibility_default.version}+titles-${day_titles_default.version}`;
var MAX_CORRECTIONS = 3;
var GAN2 = "\u7532\u4E59\u4E19\u4E01\u620A\u5DF1\u5E9A\u8F9B\u58EC\u7678";
var ZHI = "\u5B50\u4E11\u5BC5\u536F\u8FB0\u5DF3\u5348\u672A\u7533\u9149\u620C\u4EA5";
var SIXTY = new Set(Array.from({ length: 60 }, (_, i) => GAN2[i % 10] + ZHI[i % 12]));
var KEYS = ["year", "month", "day", "hour"];
var LIBS = { year: year_default, month: month_default, day: day_default, hour: hour_default };
var PILLAR_INFO = {
  year: { title: "Childhood and family roots", reveals: "Early temperament, first attachments and what made your pet feel secure as a baby." },
  month: { title: "Talents & Social Role", reveals: "The role your pet takes on at home, what it is naturally good at and how it learns." },
  day: { title: "Core self and close relationships", reveals: "Core personality and how your pet bonds with the people closest to it." },
  hour: { title: "Later life and inner self", reveals: "Private wishes, hidden strengths and what matters more with age." }
};
var sha = (s) => createHash("sha256").update(s).digest("hex");
var json = (status, body) => ({ status, body });
var err = (status, code, message) => json(status, { error: { code, message } });
var cleanName = (v) => typeof v === "string" ? v.replace(/[\u0000-\u001f<>{}]/g, "").trim().slice(0, 40) : "";
function validChart(c, requireDay = true) {
  if (!c || typeof c !== "object") return false;
  for (const k of KEYS) {
    const p = c[k];
    if (!p || typeof p !== "object") return false;
    if (p.status === "ok") {
      if (!SIXTY.has(p.ganzhi ?? "")) return false;
    } else if (p.status === "uncertain") {
      if (k === "day" || !Array.isArray(p.candidates) || p.candidates.length !== 2 || !p.candidates.every((g) => SIXTY.has(g))) return false;
    } else if (p.status === "unavailable") {
      if (k !== "hour") return false;
    } else return false;
  }
  return !requireDay || c.day.status === "ok";
}
var slim = (c) => Object.fromEntries(KEYS.map((k) => [k, c[k].status === "ok" ? { status: "ok", ganzhi: c[k].ganzhi } : c[k].status === "uncertain" ? { status: "uncertain", candidates: c[k].candidates } : { status: "unavailable" }]));
var sameChart = (a, b) => !!a && JSON.stringify(slim(a)) === JSON.stringify(slim(b));
var pillarsOf = (c) => ({ year: c.year.status === "ok" ? c.year.ganzhi : null, month: c.month.status === "ok" ? c.month.ganzhi : null, day: c.day.ganzhi, hour: c.hour.status === "ok" ? c.hour.ganzhi : null });
function recoveryCodeFor(readingId, secret) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = createHmac2("sha256", secret).update("recovery:" + readingId).digest();
  let out = "";
  for (let i = 0; i < 16; i++) out += alphabet[bytes[i] % 32];
  return `HACHI-${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8, 12)}-${out.slice(12, 16)}`;
}
var normCode = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^HACHI/, "");
var attempts = /* @__PURE__ */ new Map();
function limited(key, max, windowMs, now) {
  const list = (attempts.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  attempts.set(key, list);
  return list.length > max;
}
function entryView(key, ganzhi) {
  const e = LIBS[key].entries[ganzhi];
  if (key === "day") return { ganzhi, summary: e.summary, interpretation: e.interpretation, catMatch: e.catMatch, dogMatch: e.dogMatch, mischief: e.mischief, attachment: e.attachment };
  if (key === "month") return { ganzhi, archetypeTitle: e.archetypeTitle, text: e.text };
  return { ganzhi, text: e.text };
}
function readingView(r, premium, ent, env) {
  const chart = r.pet_chart;
  const view = { species: r.species, petName: r.pet_name, ownerName: r.owner_name, premium, product: { name: PRODUCT.name, price: "$2.88", currency: "USD" }, libraryVersion: LIBRARY_VERSION, chart, pillars: null, summary: null, compatibility: null };
  if (premium && ent) {
    view.recoveryCode = recoveryCodeFor(r.id, env.recoverySecret);
    view.correctionsLeft = { pet: MAX_CORRECTIONS - r.pet_corrections, owner: MAX_CORRECTIONS - r.owner_corrections };
  }
  if (!chart) return view;
  const dayGz = chart.day.ganzhi;
  const day = LIBS.day.entries[dayGz];
  const match = r.species === "dog" ? day.dogMatch : r.species === "cat" ? day.catMatch : null;
  view.summary = { ganzhi: dayGz, archetypeTitle: day_titles_default.titles[dayGz], summary: day.summary, personalityMatch: match, portrait: match ? portraitFor(r.species, match) : null };
  view.pillars = {};
  for (const k of KEYS) {
    const p = chart[k];
    const free = k === "day";
    const open = free || premium;
    const base = { ...PILLAR_INFO[k], status: p.status, premiumOnly: !free, locked: !open && p.status !== "unavailable" };
    if (open && p.status === "ok") base.entry = entryView(k, p.ganzhi);
    if (open && p.status === "uncertain") base.candidates = p.candidates.map((g) => entryView(k, g));
    view.pillars[k] = base;
  }
  const e = r.owner_chart && r.compat_archetype ? compatibility_default.archetypes.find((x) => x.id === r.compat_archetype) : null;
  if (e) {
    view.compatibility = {
      percent: r.compat_score,
      archetypeTitle: e.title,
      tagline: e.tagline,
      locked: !premium,
      placeholderToken: compatibility_default.placeholderToken,
      sections: premium ? { howPetSeesYou: e.how_pet_sees_you, whereYouMayClash: e.where_you_may_clash, relationshipAdvice: e.relationship_advice } : null
    };
  }
  return view;
}
async function auth(req, env) {
  const m = /^Bearer ([A-Za-z0-9_-]{20,})$/.exec(req.headers.authorization ?? "");
  if (!m) return null;
  const session = await env.store.getSession(sha(m[1]));
  if (!session) return null;
  const reading = await env.store.getReading(session.reading_id);
  if (!reading) return null;
  const ent = await env.store.getEntitlement(reading.id);
  return { reading, ent, premium: ent?.status === "active" };
}
async function newSession(env, readingId, now) {
  const token = randomBytes2(32).toString("base64url");
  await env.store.putSession({ token_hash: sha(token), reading_id: readingId, created_at: now });
  return token;
}
async function applyPaymentEvent(ev, env) {
  if (ev.type === "ignored") return "ignored";
  if (!await env.store.claimEvent(ev.id)) return "duplicate";
  const now = (env.now?.() ?? /* @__PURE__ */ new Date()).toISOString();
  const pay = ev.providerSessionId && await env.store.getPaymentBySession(ev.providerSessionId) || ev.paymentRef && await env.store.getPaymentByRef(ev.paymentRef) || null;
  if (!pay) return "unknown-payment";
  if (ev.type === "paid") {
    await env.store.putPayment({ ...pay, status: "paid", provider_payment_ref: ev.paymentRef ?? pay.provider_payment_ref, updated_at: now });
    const existing = await env.store.getEntitlement(pay.reading_id);
    if (!existing || existing.status !== "active") {
      await env.store.putEntitlement({ reading_id: pay.reading_id, status: "active", payment_id: pay.id, recovery_hash: sha(normCode(recoveryCodeFor(pay.reading_id, env.recoverySecret))), granted_at: now, revoked_at: null });
    }
  } else if (ev.type === "refunded") {
    await env.store.putPayment({ ...pay, status: "refunded", updated_at: now });
    const ent = await env.store.getEntitlement(pay.reading_id);
    if (ent && ent.payment_id === pay.id) await env.store.putEntitlement({ ...ent, status: "revoked", revoked_at: now });
  } else if (pay.status === "pending") {
    await env.store.putPayment({ ...pay, status: ev.type, updated_at: now });
  }
  return "applied";
}
var esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var sameOrigin = (url, origin) => {
  try {
    return new URL(url, origin).origin === origin;
  } catch {
    return false;
  }
};
async function handleApi(req, env) {
  const now = env.now?.() ?? /* @__PURE__ */ new Date();
  const iso = now.toISOString();
  const body = () => {
    try {
      return req.rawBody ? JSON.parse(req.rawBody) : {};
    } catch {
      return null;
    }
  };
  const route = `${req.method} ${req.path}`;
  if (route === "GET /api/health") return json(200, { ok: true, payments: env.payments.name, store: env.store.kind, libraryVersion: LIBRARY_VERSION, methodVersion: SELECTION_VERSION });
  if (route === "POST /api/session") {
    const reading2 = { id: randomUUID(), species: "dog", pet_name: "", owner_name: "", pet_chart: null, owner_chart: null, compat_archetype: null, compat_score: null, method_version: null, library_version: null, pet_corrections: 0, owner_corrections: 0, created_at: iso, updated_at: iso };
    await env.store.putReading(reading2);
    return json(201, { token: await newSession(env, reading2.id, iso) });
  }
  if (req.method === "POST" && (req.path === "/api/webhooks/stripe" || req.path === "/api/webhooks/mock")) {
    const want = req.path.endsWith("stripe") ? "stripe" : "mock";
    if (env.payments.name !== want) return err(404, "not_found", "This payment provider is not active.");
    let ev;
    try {
      ev = env.payments.parseWebhook(req.rawBody, req.headers);
    } catch {
      return err(400, "bad_signature", "Signature check failed.");
    }
    if (ev.type === "paid" && ev.providerSessionId && env.payments.confirmPaid) {
      const pay = await env.store.getPaymentBySession(ev.providerSessionId);
      if (pay) {
        let ok;
        try {
          ok = await env.payments.confirmPaid(ev.providerSessionId, { paymentId: pay.id });
        } catch {
          return err(502, "provider_unreachable", "Could not confirm the payment with the provider. It will be retried.");
        }
        if (!ok) return json(200, { received: true, result: "unconfirmed" });
      }
    }
    return json(200, { received: true, result: await applyPaymentEvent(ev, env) });
  }
  if (req.path.startsWith("/api/mock-checkout")) {
    if (env.payments.name !== "mock" || !env.allowMock) return err(404, "not_found", "Mock checkout is disabled.");
    const mock = env.payments;
    if (route === "GET /api/mock-checkout") {
      const { session = "", success = "", cancel = "" } = req.query;
      if (!sameOrigin(success, req.origin) || !sameOrigin(cancel, req.origin)) return err(400, "bad_request", "Bad return address.");
      const btn = (outcome, label, cls = "") => `<form method="post" action="/api/mock-checkout/complete"><input type="hidden" name="session" value="${esc(session)}"><input type="hidden" name="success" value="${esc(success)}"><input type="hidden" name="cancel" value="${esc(cancel)}"><input type="hidden" name="outcome" value="${outcome}"><button class="${cls}">${label}</button></form>`;
      return { status: 200, html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mock checkout</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#eef0f6;font:16px/1.5 system-ui,sans-serif;color:#1d1f33}main{background:#fff;border-radius:16px;padding:28px;max-width:380px;width:calc(100% - 32px);box-shadow:0 10px 40px rgba(0,0,0,.08)}h1{font-size:20px;margin:0 0 4px}.tag{display:inline-block;background:#fff3cd;color:#664d03;border-radius:6px;padding:2px 8px;font-size:12px;font-weight:700;margin-bottom:12px}.price{font-size:32px;font-weight:700;margin:12px 0}button{width:100%;padding:12px;margin-top:10px;border-radius:10px;border:1px solid #c9cce0;background:#fff;font:inherit;cursor:pointer}button.pay{background:#4b3f8f;color:#fff;border-color:#4b3f8f;font-weight:700}p{color:#55597a;font-size:14px}</style></head><body><main><span class="tag">TEST MODE \xB7 MOCK PAYMENT PAGE</span><h1>${esc(PRODUCT.name)}</h1><p>${esc(PRODUCT.description)}</p><div class="price">$${(PRODUCT.amount / 100).toFixed(2)}</div><p>No money moves here. This page stands in for Stripe Checkout so the full flow can be tested.</p>${btn("paid", "Pay (test)", "pay")}${btn("delayed", "Pay, confirm after 4 seconds")}${btn("failed", "Simulate a failed payment")}${btn("cancel", "Cancel and go back")}</main></body></html>` };
    }
    if (route === "POST /api/mock-checkout/complete") {
      const f = Object.fromEntries(new URLSearchParams(req.rawBody));
      if (!sameOrigin(f.success ?? "", req.origin) || !sameOrigin(f.cancel ?? "", req.origin)) return err(400, "bad_request", "Bad return address.");
      const deliver = async (type) => {
        const e = mock.event(type, f.session);
        await handleApi({ ...req, method: "POST", path: "/api/webhooks/mock", rawBody: e.body, headers: e.headers }, env);
      };
      if (f.outcome === "paid") await deliver("paid");
      else if (f.outcome === "delayed") (env.delay ?? ((fn, ms) => setTimeout(fn, ms)))(() => void deliver("paid"), 4e3);
      else if (f.outcome === "failed") await deliver("failed");
      else await deliver("expired");
      const paidish = f.outcome === "paid" || f.outcome === "delayed";
      return { status: 303, headers: { Location: paidish ? f.success : f.cancel + (f.outcome === "failed" ? "&reason=failed" : "") } };
    }
    if (route === "POST /api/mock-checkout/refund") {
      const b = body();
      const e = mock.event("refunded", String(b?.session ?? ""));
      return handleApi({ ...req, path: "/api/webhooks/mock", rawBody: e.body, headers: e.headers }, env);
    }
    return err(404, "not_found", "Not found.");
  }
  if (route === "POST /api/restore") {
    if (limited("restore:" + (req.ip ?? "unknown"), 8, 10 * 6e4, now.getTime())) return err(429, "slow_down", "Too many attempts. Try again in a few minutes.");
    const code = normCode(String(body()?.code ?? ""));
    if (code.length !== 16) return err(400, "bad_code", "That does not look like a recovery code.");
    const ent2 = await env.store.getEntitlementByRecoveryHash(sha(code));
    if (!ent2 || ent2.status !== "active") return err(404, "not_found", "No active purchase matches that code.");
    return json(200, { token: await newSession(env, ent2.reading_id, iso) });
  }
  const s = await auth(req, env);
  if (!s) return err(401, "no_session", "Start a reading first.");
  const { reading, ent, premium } = s;
  if (route === "GET /api/reading") return json(200, readingView(reading, premium, ent, env));
  if (route === "PUT /api/reading") {
    const b = body();
    if (!b || !validChart(b.chart) || !["dog", "cat", "other"].includes(b.species)) return err(400, "bad_request", "That chart could not be read.");
    const chart = slim(b.chart);
    const changed = !sameChart(reading.pet_chart, chart);
    if (premium && changed && reading.pet_chart) {
      if (reading.pet_corrections >= MAX_CORRECTIONS) return err(409, "corrections_used", "This purchased reading has used its birth-detail corrections. Contact support to change it again.");
      reading.pet_corrections += 1;
    }
    reading.species = b.species;
    reading.pet_name = cleanName(b.petName);
    reading.pet_chart = chart;
    reading.updated_at = iso;
    reading.library_version = LIBRARY_VERSION;
    if (changed && reading.owner_chart) {
      const a = analyze(pillarsOf(reading.owner_chart), pillarsOf(chart));
      reading.compat_archetype = selectArchetype(a).id;
      reading.compat_score = a.score;
      reading.method_version = SELECTION_VERSION;
    }
    await env.store.putReading(reading);
    return json(200, readingView(reading, premium, ent, env));
  }
  if (route === "PUT /api/compatibility") {
    const b = body();
    if (!reading.pet_chart) return err(409, "no_reading", "Create the pet reading first.");
    if (!b || !validChart(b.ownerChart)) return err(400, "bad_request", "That chart could not be read.");
    const chart = slim(b.ownerChart);
    const changed = !sameChart(reading.owner_chart, chart);
    if (premium && changed && reading.owner_chart) {
      if (reading.owner_corrections >= MAX_CORRECTIONS) return err(409, "corrections_used", "This purchase covers one owner and pet pairing, and its corrections are used. Contact support to change it again.");
      reading.owner_corrections += 1;
    }
    const a = analyze(pillarsOf(chart), pillarsOf(reading.pet_chart));
    Object.assign(reading, { owner_chart: chart, owner_name: cleanName(b.ownerName), compat_archetype: selectArchetype(a).id, compat_score: a.score, method_version: SELECTION_VERSION, library_version: LIBRARY_VERSION, updated_at: iso });
    await env.store.putReading(reading);
    return json(200, readingView(reading, premium, ent, env));
  }
  if (route === "POST /api/checkout") {
    if (premium) return err(409, "already_unlocked", "This reading is already unlocked.");
    if (!reading.pet_chart) return err(409, "no_reading", "Create the pet reading first.");
    const back = body()?.returnPath === "/bond/result" ? "/bond/result" : "/reading";
    const paymentId = randomUUID();
    const out = await env.payments.createCheckout({ readingId: reading.id, paymentId, successUrl: `${req.origin}${back}?checkout=success`, cancelUrl: `${req.origin}${back}?checkout=cancelled` });
    await env.store.putPayment({ id: paymentId, reading_id: reading.id, provider: env.payments.name, provider_session_id: out.providerSessionId, provider_payment_ref: null, status: "pending", amount: PRODUCT.amount, currency: PRODUCT.currency, created_at: iso, updated_at: iso });
    return json(200, { url: out.url, provider: env.payments.name });
  }
  return err(404, "not_found", "Not found.");
}

// server/lib/store.ts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
var MemoryStore = class {
  constructor(file) {
    this.file = file;
    this.kind = "memory";
    this.d = { sessions: {}, readings: {}, payments: {}, events: [], entitlements: {} };
    if (file && existsSync(file)) {
      try {
        this.d = JSON.parse(readFileSync(file, "utf8"));
      } catch {
      }
    }
  }
  save() {
    if (this.file) {
      mkdirSync(dirname(this.file), { recursive: true });
      writeFileSync(this.file, JSON.stringify(this.d));
    }
  }
  async putSession(s) {
    this.d.sessions[s.token_hash] = s;
    this.save();
  }
  async getSession(h) {
    return this.d.sessions[h] ?? null;
  }
  async putReading(r) {
    this.d.readings[r.id] = structuredClone(r);
    this.save();
  }
  async getReading(id) {
    const r = this.d.readings[id];
    return r ? structuredClone(r) : null;
  }
  async putPayment(p) {
    this.d.payments[p.id] = { ...p };
    this.save();
  }
  async getPaymentBySession(sid) {
    return Object.values(this.d.payments).find((p) => p.provider_session_id === sid) ?? null;
  }
  async getPaymentByRef(ref) {
    return Object.values(this.d.payments).find((p) => p.provider_payment_ref === ref) ?? null;
  }
  async claimEvent(id) {
    if (this.d.events.includes(id)) return false;
    this.d.events.push(id);
    this.save();
    return true;
  }
  async putEntitlement(e) {
    this.d.entitlements[e.reading_id] = { ...e };
    this.save();
  }
  async getEntitlement(id) {
    return this.d.entitlements[id] ?? null;
  }
  async getEntitlementByRecoveryHash(h) {
    return Object.values(this.d.entitlements).find((e) => e.recovery_hash === h) ?? null;
  }
};
var SupabaseStore = class {
  constructor(url, key) {
    this.url = url;
    this.key = key;
    this.kind = "supabase";
  }
  // New secret keys (sb_secret_...) go in the apikey header alone; legacy service_role JWTs are also sent as a bearer token.
  async q(path, init = {}) {
    const res = await fetch(`${this.url}/rest/v1/${path}`, { ...init, headers: { apikey: this.key, ...this.key.startsWith("eyJ") ? { Authorization: `Bearer ${this.key}` } : {}, "Content-Type": "application/json", ...init.headers ?? {} } });
    if (!res.ok && res.status !== 409) throw new Error(`store ${res.status}: ${await res.text()}`);
    return res;
  }
  async one(table, col, val) {
    const r = await (await this.q(`${table}?${col}=eq.${encodeURIComponent(val)}&limit=1`)).json();
    return r[0] ?? null;
  }
  upsert(table, row, conflict) {
    return this.q(`${table}?on_conflict=${conflict}`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(row) }).then(() => void 0);
  }
  putSession(s) {
    return this.upsert("reading_sessions", s, "token_hash");
  }
  getSession(h) {
    return this.one("reading_sessions", "token_hash", h);
  }
  putReading(r) {
    return this.upsert("readings", r, "id");
  }
  getReading(id) {
    return this.one("readings", "id", id);
  }
  putPayment(p) {
    return this.upsert("payments", p, "id");
  }
  getPaymentBySession(sid) {
    return this.one("payments", "provider_session_id", sid);
  }
  getPaymentByRef(ref) {
    return this.one("payments", "provider_payment_ref", ref);
  }
  async claimEvent(id) {
    const res = await this.q("webhook_events", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ event_id: id }) });
    return res.status !== 409;
  }
  putEntitlement(e) {
    return this.upsert("entitlements", e, "reading_id");
  }
  getEntitlement(id) {
    return this.one("entitlements", "reading_id", id);
  }
  getEntitlementByRecoveryHash(h) {
    return this.one("entitlements", "recovery_hash", h);
  }
};

// server/lib/env.ts
var cached = null;
function getEnv() {
  if (cached) return cached;
  const e = process.env;
  const production = e.VERCEL_ENV === "production" || e.HACHI_ENV === "production";
  const store = e.SUPABASE_URL && (e.SUPABASE_SECRET_KEY || e.SUPABASE_SERVICE_ROLE_KEY) ? new SupabaseStore(e.SUPABASE_URL, e.SUPABASE_SECRET_KEY || e.SUPABASE_SERVICE_ROLE_KEY) : new MemoryStore(e.HACHI_DATA_FILE || void 0);
  let payments;
  if (e.PAYMENT_PROVIDER === "stripe") {
    if (!e.STRIPE_SECRET_KEY || !e.STRIPE_WEBHOOK_SECRET) throw new Error("PAYMENT_PROVIDER=stripe needs STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET");
    if (e.STRIPE_SECRET_KEY.startsWith("sk_live_") && e.STRIPE_LIVE_APPROVED !== "yes") throw new Error('Live Stripe key found but STRIPE_LIVE_APPROVED is not "yes". Live payments stay off until explicitly approved.');
    payments = new StripeProvider(e.STRIPE_SECRET_KEY, e.STRIPE_WEBHOOK_SECRET);
  } else payments = new MockProvider(e.MOCK_WEBHOOK_SECRET || "dev-only-mock-webhook-secret");
  if (production && !e.RECOVERY_CODE_SECRET) throw new Error("RECOVERY_CODE_SECRET is required in production");
  if (production && !(store instanceof SupabaseStore)) throw new Error("A persistent database (SUPABASE_URL, SUPABASE_SECRET_KEY) is required in production");
  cached = { store, payments, recoverySecret: e.RECOVERY_CODE_SECRET || "dev-only-recovery-secret", allowMock: !production };
  return cached;
}

// server/vercel-entry.ts
var config = { api: { bodyParser: false } };
async function handler(req, res) {
  try {
    const chunks = [];
    for await (const c of req) chunks.push(typeof c === "string" ? Buffer.from(c) : c);
    const proto = req.headers["x-forwarded-proto"] || "https";
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    const url = new URL(req.url ?? "/", `${proto}://${host}`);
    const path = "/api/" + (url.searchParams.get("__path") ?? "").replace(/^\/+/, "");
    url.searchParams.delete("__path");
    const out = await handleApi({ method: req.method ?? "GET", path, query: Object.fromEntries(url.searchParams), headers: req.headers, rawBody: Buffer.concat(chunks).toString("utf8"), ip: (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || void 0, origin: process.env.APP_URL || url.origin }, getEnv());
    res.statusCode = out.status;
    res.setHeader("Cache-Control", "no-store");
    for (const [k, v] of Object.entries(out.headers ?? {})) res.setHeader(k, v);
    if (out.html != null) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(out.html);
    } else {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(out.body == null ? "" : JSON.stringify(out.body));
    }
  } catch (e) {
    console.error(e);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: { code: "server_error", message: "Something went wrong." } }));
  }
}
export {
  config,
  handler as default
};
