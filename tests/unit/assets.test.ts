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
test('every cat portrait on disk is in the manifest; 30 dogs and 30 cats, nothing left over', () => {
  const mapped = new Set(Object.values(CAT_ASSETS).filter(Boolean));
  for (const f of files('cats')) expect(mapped.has(f), f).toBe(true);
  expect(files('dogs').length).toBe(30); expect(files('cats').length).toBe(30);
});
const lossless = (b: Buffer) => { const bits = b.readUInt32LE(21); return { ok: b.toString('ascii', 12, 16) === 'VP8L' && b[20] === 0x2f, size: [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)], alpha: (bits >> 28) & 1 }; };
test('every served portrait is a 1024 x 1024 WebP with transparency, well under 300 KB', () => {
  for (const species of ['dogs', 'cats']) for (const f of files(species)) {
    const b = readFileSync(new URL(`assets/breeds/${species}/${f}.webp`, root));
    expect(b.toString('ascii', 12, 16), f).toBe('VP8X');           // extended format: canvas size and the alpha flag
    expect(b[20] & 0x10, f).toBe(0x10);
    expect([1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)], f).toEqual([1024, 1024]);
    expect(b.length, f).toBeLessThan(300_000);
  }
});
test('every portrait has a lossless 1024 x 1024 master outside the deployed folder', () => {
  for (const species of ['dogs', 'cats']) for (const f of files(species)) {
    const m = lossless(readFileSync(new URL(`../design/source/portraits-lossless/${species}/${f}.webp`, root)));
    expect(m.ok, f).toBe(true); expect(m.size, f).toEqual([1024, 1024]); expect(m.alpha, f).toBe(1);
  }
});
test('all 120 Day Pillar matches resolve to an existing file', () => {
  let withArt = 0;
  for (const e of Object.values(day.entries) as any[]) {
    for (const [species, label] of [['dog', e.dogMatch], ['cat', e.catMatch]] as const) {
      const p = portraitFor(species, label);
      expect(p.known, label).toBe(true);
      if (p.path) { withArt++; expect(existsSync(new URL(p.path, root)), p.path).toBe(true); }
    }
  }
  expect(withArt).toBe(120);
});
test('scene and element art used by the screens exists', () => {
  for (const f of ['scenes/hero.webp', 'scenes/sleeping.webp', 'scenes/bond/background.webp', 'scenes/bond/hand.webp', 'scenes/bond/paw-dog-golden.webp', 'scenes/bond/paw-cat-calico.webp', 'scenes/mountains.png', 'scenes/wordmark.svg',
    'elements/orb-wood-mu.png', 'elements/orb-fire-huo.png', 'elements/orb-earth-tu.png', 'elements/orb-metal-jin.png', 'elements/orb-water-shui.png'])
    expect(existsSync(new URL('assets/' + f, root)), f).toBe(true);
});
