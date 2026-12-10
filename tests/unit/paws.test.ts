import { test, expect } from 'vitest';
import { existsSync } from 'node:fs';
import day from '../../server/content/libraries/day.json';
import { PAWS, pawFor, pawsFor, DOG_BREED_PAW, CAT_BREED_PAW } from '../../src/bond/paws';
import { DOG_ASSETS, CAT_ASSETS } from '../../src/breeds/manifest';

test('twelve paws, six per species, every file present and stored at its native size', () => {
  expect(PAWS).toHaveLength(12); expect(pawsFor('dog')).toHaveLength(6); expect(pawsFor('cat')).toHaveLength(6); expect(pawsFor('other')).toHaveLength(12);
  for (const p of PAWS) { expect(existsSync(new URL(`../../public/assets/scenes/bond/${p.file}`, import.meta.url)), p.file).toBe(true); expect(p.px[0]).toBeGreaterThan(200); }
});
test('every Day Pillar breed, and every breed with a portrait, has an explicit default paw of its own species', () => {
  const entries = Object.values((day as any).entries) as any[];
  for (const e of entries) {
    expect(DOG_BREED_PAW[e.dogMatch.toLowerCase()], e.dogMatch).toBeTruthy(); expect(pawFor('dog', e.dogMatch)).toMatch(/^dog-/);
    expect(CAT_BREED_PAW[e.catMatch.toLowerCase()], e.catMatch).toBeTruthy(); expect(pawFor('cat', e.catMatch)).toMatch(/^cat-/);
  }
  for (const k of Object.keys(DOG_ASSETS)) expect(DOG_BREED_PAW[k], k).toBeTruthy();
  for (const k of Object.keys(CAT_ASSETS)) expect(CAT_BREED_PAW[k.replace(/-/g, ' ')] ?? CAT_BREED_PAW[k], k).toBeTruthy();
  expect(pawFor('dog', 'Unknown breed')).toBe('dog-golden'); expect(pawFor('cat', null)).toBe('cat-cream'); expect(pawFor('other', null)).toBe('dog-cream');
});
