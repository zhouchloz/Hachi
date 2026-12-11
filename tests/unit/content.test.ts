// @ts-nocheck -- ported from the validated node:test suite
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeChart, GAN, ZHI } from '../../src/engine/bazi';
import { readingsFor, summaryFor } from '../../server/lib/readings';
import { portraitFor, normalizeBreed, DOG_ASSETS, CAT_ASSETS } from '../../src/breeds/manifest';
import * as compat from '../../src/compatibility/compatibility';
const here = new URL('../', import.meta.url);
const load = (k) => JSON.parse(readFileSync(new URL(`../server/content/libraries/${k}.json`, here), 'utf8'));
const libs = { year: load('year'), month: load('month'), day: load('day'), hour: load('hour') };
const SIXTY = Array.from({ length: 60 }, (_, i) => GAN[i % 10] + ZHI[i % 12]);

test('each library has exactly the 60 valid combinations, in order, with its own key inside each entry', () => {
  for (const k of ['year', 'month', 'day', 'hour']) {
    assert.equal(libs[k].library, k); assert.deepEqual(Object.keys(libs[k].entries), SIXTY);
    for (const key of SIXTY) { const e = libs[k].entries[key]; assert.equal(e.ganzhi, key); const t = e.sourceText ?? e.text; assert.ok(t.includes(key[0] + ' is ') && t.includes(key[1] + ' represents'), `${k} ${key}`); }
  }
});
test('240 entries, no body text repeated anywhere', () => { const all = ['year', 'month', 'day', 'hour'].flatMap((k) => Object.values(libs[k].entries).map((e) => e.sourceText ?? e.text)); assert.equal(all.length, 240); assert.equal(new Set(all).size, 240); });
test('day entries: fields recompose to the source text exactly, apart from the owner\'s recorded wording edits; ratings are 1–5', () => {
  const edits: { field: string; from: string; to: string }[] = (libs.day as any).ownerEdits ?? [];
  for (const e of Object.values(libs.day.entries)) {
    const original = edits.reduce((t, x) => t.replace(x.to, x.from), e.interpretation); // undo the owner's edits to compare with the supplied document
    // the breed matches now follow the owner's 30-breed tables (tests below); the source record keeps the document's own
    const [, cat0, dog0] = /Cat personality match: (.+?)\. Dog personality match: (.+?)\. Mischief/.exec(e.sourceText)!;
    assert.equal(`Summary: ${e.summary} ${original} Cat personality match: ${cat0}. Dog personality match: ${dog0}. Mischief: ${e.mischief}/5. Attachment: ${e.attachment}/5.`, e.sourceText);
    assert.ok(e.mischief >= 1 && e.mischief <= 5 && e.attachment >= 1 && e.attachment <= 5);
  }
});
test('month entries keep 60 distinct archetype titles', () => assert.equal(new Set(Object.values(libs.month.entries).map((e) => e.archetypeTitle)).size, 60));
test('your examples: 甲子 → Shiba Inu / Russian Blue, 丁卯 → Cavalier King Charles Spaniel / Ragdoll', () => {
  assert.deepEqual([libs.day.entries['甲子'].dogMatch, libs.day.entries['甲子'].catMatch], ['Shiba Inu', 'Russian Blue']);
  assert.deepEqual([libs.day.entries['丁卯'].dogMatch, libs.day.entries['丁卯'].catMatch], ['Cavalier King Charles Spaniel', 'Ragdoll']);
});

test('each pillar reads only from its own library', () => {
  const chart = computeChart({ date: '2022-03-15', time: '14:00', utcOffsetMinutes: 480 }); // 壬寅 癸卯 丁卯 丁未
  const r = readingsFor(chart, libs);
  assert.equal(r.year.entry, libs.year.entries['壬寅']); assert.equal(r.month.entry, libs.month.entries['癸卯']);
  assert.equal(r.day.entry, libs.day.entries['丁卯']); assert.equal(r.hour.entry, libs.hour.entries['丁未']);
  assert.equal(r.month.entry.archetypeTitle, libs.month.entries['癸卯'].archetypeTitle);
  for (const k of ['year', 'month', 'hour']) assert.ok(!('dogMatch' in r[k].entry), `${k} must not carry day-library fields`);
});
test('a chart whose pillars share one combination still reads four different texts', () => {
  // find a chart where year and day are the same ganzhi
  let found = null;
  for (let t = Date.UTC(2020, 1, 10); !found && t < Date.UTC(2021, 0, 20); t += 86400000) { const d = new Date(t); const c = computeChart({ date: d.toISOString().slice(0, 10), time: '12:00', utcOffsetMinutes: 480 }); if (c.pillars.year.pillar.ganzhi === c.pillars.day.pillar.ganzhi) found = c; }
  assert.ok(found); const r = readingsFor(found, libs);
  assert.notEqual(r.year.entry.text, r.day.entry.sourceText); assert.equal(r.year.entry, libs.year.entries[found.pillars.year.pillar.ganzhi]);
});
test('no time: the hour reading is absent, not borrowed', () => { const r = readingsFor(computeChart({ date: '2022-03-15', utcOffsetMinutes: 480 }), libs); assert.equal(r.hour.entry, null); assert.equal(r.hour.status, 'unavailable'); });
test('uncertain pillar: both candidate readings are offered separately', () => { const r = readingsFor(computeChart({ date: '2024-02-04', utcOffsetMinutes: 480 }), libs); assert.equal(r.year.entry, null); assert.deepEqual(r.year.candidates.map((c) => c.ganzhi), ['癸卯', '甲辰']); assert.equal(r.year.candidates[1].entry, libs.year.entries['甲辰']); });
test('summary card comes from the Day Pillar Summary field', () => {
  const s = summaryFor(computeChart({ date: '2022-03-15', time: '14:00', utcOffsetMinutes: 480 }), libs, 'dog');
  assert.equal(s.summary, libs.day.entries['丁卯'].summary); assert.equal(s.personalityMatch, 'Cavalier King Charles Spaniel'); assert.equal(s.portrait.assetId, 'cavalier-king-charles-spaniel');
  assert.equal(summaryFor(computeChart({ date: '2022-03-15', time: '14:00', utcOffsetMinutes: 480 }), libs, 'cat').portrait.assetId, 'ragdoll');
  assert.equal(summaryFor(computeChart({ date: '2022-03-15', time: '14:00', utcOffsetMinutes: 480 }), libs, 'other').portrait, null);
});

test('breed aliases normalise', () => {
  assert.equal(normalizeBreed('Standard Poodle'), 'standard poodle'); assert.equal(normalizeBreed('Japanese Akita'), 'akita'); assert.equal(normalizeBreed('Doberman Pinscher'), 'doberman');
  assert.equal(normalizeBreed('Savannah cat'), normalizeBreed('Savannah Cat')); assert.equal(portraitFor('dog', 'Standard Poodle').assetId, 'standard-poodle'); assert.equal(portraitFor('dog', 'Poodle').assetId, 'poodle'); assert.equal(portraitFor('cat', 'Savannah cat').assetId, 'savannah'); assert.equal(portraitFor('dog', 'Doberman Pinscher').assetId, 'doberman'); assert.equal(portraitFor('dog', 'Akita').assetId, 'akita');
});
test('every Day Pillar match label has its own portrait; an unknown label resolves to nothing, never to another breed', () => {
  for (const e of Object.values(libs.day.entries)) { const d = portraitFor('dog', e.dogMatch), c = portraitFor('cat', e.catMatch); assert.ok(d.assetId, e.dogMatch); assert.ok(c.assetId, e.catMatch); }
  assert.equal(portraitFor('dog', 'Whippet').assetId, 'whippet'); assert.equal(portraitFor('cat', 'Russian Blue').assetId, 'russian-blue'); assert.equal(portraitFor('dog', 'Xoloitzcuintli').known, false); assert.equal(portraitFor('dog', 'Corgi').assetId, null);
  assert.equal(Object.keys(DOG_ASSETS).length, 30); assert.equal(Object.keys(CAT_ASSETS).length, 30);
  for (const [k, v] of [...Object.entries(DOG_ASSETS), ...Object.entries(CAT_ASSETS)]) if (v) assert.equal(v, k.replace(/ /g, '-'));
});

test('compatibility port reproduces 40 results captured from the live app', () => {
  const rows = readFileSync(new URL('fixtures/live-app-compatibility-oracle.txt', here), 'utf8').trim().split(';');
  assert.equal(rows.length, 40);
  for (const row of rows) {
    const [py, pm, pd, ph, oy, om, od, sig, score, rel, label, ownerEl] = row.split(',');
    const pet = compat.computePetProfile({ year: +py, month: +pm, day: +pd }, ph === '' ? null : +ph);
    assert.equal(pet.mainElement[0] + pet.secondaryElement[0] + pet.bondingStyle[0] + pet.zodiacAnimal.slice(0, 3) + pet.yearElement[0], sig, row);
    const c = compat.computeCompatibility(pet, { year: +oy, month: +om, day: +od });
    assert.deepEqual([String(c.score), c.relationship, c.label, c.ownerElement], [score, rel, label, ownerEl], row);
  }
});
test('live sample Luna (2022-03-15 14:00) and Alex (1990-07-20): scores stay inside 52–97', () => {
  const c = compat.computeCompatibility(compat.computePetProfile({ year: 2022, month: 3, day: 15 }, 14), { year: 1990, month: 7, day: 20 });
  console.log('      Luna + Alex sample:', c.score, c.label);
  assert.ok(c.score >= 52 && c.score <= 97);
});

test('owner wording edits: "matter" appears only in the one sentence the owner chose to keep, and every edit is recorded', () => {
  const KEPT = 'Agreeing with the proposal is a separate matter.'; // Hour 甲子, kept as written at the owner's request
  for (const k of ['year', 'month', 'day', 'hour'] as const) for (const e of Object.values(libs[k].entries) as any[]) for (const f of ['text', 'interpretation', 'summary', 'archetypeTitle']) if (typeof e[f] === 'string') assert.ok(!/matter/i.test(e[f].replace(KEPT, '')), `${k} ${f}`);
  assert.ok(libs.hour.entries['甲子'].text.includes(KEPT));
  assert.equal(((libs.day as any).ownerEdits ?? []).length + ((libs.hour as any).ownerEdits ?? []).length, 4);
});

test('breed table: 30 dog and 30 cat breeds, each matched to exactly two Day Pillars, as in the owner\'s tables', () => {
  const table = JSON.parse(readFileSync(new URL('fixtures/breed-table.json', here), 'utf8')) as Record<'dog' | 'cat', Record<string, string>>;
  for (const [sp, field] of [['dog', 'dogMatch'], ['cat', 'catMatch']] as const) {
    const count: Record<string, number> = {};
    for (const [g, e] of Object.entries(libs.day.entries) as [string, any][]) { assert.equal(e[field], table[sp][g], `${sp} ${g}`); count[e[field]] = (count[e[field]] ?? 0) + 1; assert.ok(portraitFor(sp, e[field]).assetId, e[field]); }
    assert.equal(Object.keys(count).length, 30); for (const [b, n] of Object.entries(count)) assert.equal(n, 2, b);
  }
  assert.equal(libs.day.entries['癸卯'].dogMatch, 'Bichon Frise'); assert.equal(libs.day.entries['癸巳'].dogMatch, 'Standard Poodle'); assert.equal(libs.day.entries['己巳'].dogMatch, 'Poodle');
});
