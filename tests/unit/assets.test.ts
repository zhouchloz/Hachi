import { test, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { CAT_ASSETS, DOG_ASSETS, portraitFor } from '../../src/breeds/manifest';
import day from '../../server/content/libraries/day.json';

const root = new URL('../../public/', import.meta.url);
const files = (dir: string) => readdirSync(new URL(`assets/breeds/${dir}/`, root)).filter((f) => f.endsWith('.webp')).map((f) => f.replace('.webp', '')).sort();

test('every mapped portrait exists on disk as a non-empty WebP', () => {
  for (const [species, table] of [['dogs', DOG_ASSETS], ['cats', CAT_ASSETS]] as const) {
    for (const id of Object.values(table)) {
      if (!id) continue;
      const url = new URL(`assets/breeds/${species}/${id}.webp`, root);
      expect(existsSync(url), `${species}/${id}`).toBe(true);
      const head = readFileSync(url).subarray(0, 12).toString('latin1');
      expect(head.startsWith('RIFF') && head.endsWith('WEBP'), `${id} is WebP`).toBe(true);
      expect(statSync(url).size).toBeGreaterThan(5000);
    }
  }
});
test('every dog portrait on disk is in the manifest', () => {
  const mapped = new Set(Object.values(DOG_ASSETS).filter(Boolean));
  for (const f of files('dogs')) expect(mapped.has(f), f).toBe(true);
});
test('cat portraits on disk: 4 mapped, 10 held back until their breeds are confirmed', () => {
  const mapped = new Set(Object.values(CAT_ASSETS).filter(Boolean));
  const onDisk = files('cats');
  expect(onDisk.filter((f) => mapped.has(f)).sort()).toEqual(['british-shorthair', 'maine-coon', 'ragdoll', 'siamese']);
  expect(onDisk.length).toBe(14);
});
test('all 120 Day Pillar matches resolve to an existing file or to nothing', () => {
  let withArt = 0;
  for (const e of Object.values(day.entries) as any[]) {
    for (const [species, label] of [['dog', e.dogMatch], ['cat', e.catMatch]] as const) {
      const p = portraitFor(species, label);
      expect(p.known, label).toBe(true);
      if (p.path) { withArt++; expect(existsSync(new URL(p.path, root)), p.path).toBe(true); }
    }
  }
  expect(withArt).toBe(38 + 24);
});
test('scene and element art used by the screens exists', () => {
  for (const f of ['scenes/hero.webp', 'scenes/sleeping.webp', 'scenes/bond/background.webp', 'scenes/bond/hand.webp', 'scenes/bond/paw-dog-golden.webp', 'scenes/bond/paw-cat-calico.webp', 'scenes/mountains.png', 'scenes/wordmark.svg',
    'elements/orb-wood-mu.png', 'elements/orb-fire-huo.png', 'elements/orb-earth-tu.png', 'elements/orb-metal-jin.png', 'elements/orb-water-shui.png'])
    expect(existsSync(new URL('assets/' + f, root)), f).toBe(true);
});
