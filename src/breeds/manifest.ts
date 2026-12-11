/**
 * Breed label -> portrait asset. Labels come from the Day Pillar library's
 * "Cat personality match" / "Dog personality match" fields. These are personality
 * archetype illustrations, not a statement about the pet's actual breed.
 * A label with no art resolves to null. Nothing is substituted.
 */
export type Species = 'dog' | 'cat';
/** canonical key -> asset id under breeds/<species>s/<id>.webp, or null when no art exists. */
export const DOG_ASSETS: Record<string, string | null> = {
  // the 30 dog portraits on design/source/sheets/dogs-1..3.png; each stands for two Day Pillars
  'afghan hound': 'afghan-hound', 'akita': 'akita', 'australian shepherd': 'australian-shepherd', 'basset hound': 'basset-hound',
  'belgian malinois': 'belgian-malinois', 'belgian tervuren': 'belgian-tervuren', 'bernese mountain dog': 'bernese-mountain-dog', 'bichon frise': 'bichon-frise',
  'border collie': 'border-collie', 'cavalier king charles spaniel': 'cavalier-king-charles-spaniel', 'cocker spaniel': 'cocker-spaniel', 'doberman': 'doberman',
  'german shepherd': 'german-shepherd', 'golden retriever': 'golden-retriever', 'great pyrenees': 'great-pyrenees', 'italian greyhound': 'italian-greyhound',
  'labrador retriever': 'labrador-retriever', 'newfoundland': 'newfoundland', 'poodle': 'poodle', 'rhodesian ridgeback': 'rhodesian-ridgeback',
  'rottweiler': 'rottweiler', 'saint bernard': 'saint-bernard', 'saluki': 'saluki', 'samoyed': 'samoyed',
  'shetland sheepdog': 'shetland-sheepdog', 'shiba inu': 'shiba-inu', 'siberian husky': 'siberian-husky', 'standard poodle': 'standard-poodle',
  'vizsla': 'vizsla', 'whippet': 'whippet',
};
export const CAT_ASSETS: Record<string, string | null> = {
  // the 30 cat portraits on design/source/sheets/cats-1..3.png; each stands for two Day Pillars
  'abyssinian': 'abyssinian', 'american shorthair': 'american-shorthair', 'balinese': 'balinese', 'bengal': 'bengal',
  'birman': 'birman', 'bombay': 'bombay', 'british shorthair': 'british-shorthair', 'burmese': 'burmese',
  'chartreux': 'chartreux', 'cornish rex': 'cornish-rex', 'egyptian mau': 'egyptian-mau', 'himalayan': 'himalayan',
  'japanese bobtail': 'japanese-bobtail', 'kurilian bobtail': 'kurilian-bobtail', 'maine coon': 'maine-coon', 'nebelung': 'nebelung',
  'norwegian forest cat': 'norwegian-forest-cat', 'ocicat': 'ocicat', 'oriental shorthair': 'oriental-shorthair', 'persian': 'persian',
  'ragamuffin': 'ragamuffin', 'ragdoll': 'ragdoll', 'russian blue': 'russian-blue', 'savannah': 'savannah',
  'scottish fold': 'scottish-fold', 'siamese': 'siamese', 'siberian': 'siberian', 'somali': 'somali',
  'tonkinese': 'tonkinese', 'turkish angora': 'turkish-angora',
};
const ALIASES: Record<string, string> = {
  'toy poodle': 'poodle', 'miniature poodle': 'poodle',
  'japanese akita': 'akita', 'akita inu': 'akita', 'american akita': 'akita',
  'doberman pinscher': 'doberman', 'dobermann': 'doberman',
  'labrador': 'labrador retriever', 'lab': 'labrador retriever', 'golden': 'golden retriever',
  'husky': 'siberian husky', 'sheltie': 'shetland sheepdog', 'shiba': 'shiba inu', 'aussie': 'australian shepherd',
  'cavalier': 'cavalier king charles spaniel', 'german shepherd dog': 'german shepherd', 'alsatian': 'german shepherd',
  'st bernard': 'saint bernard', 'st. bernard': 'saint bernard', 'pyrenean mountain dog': 'great pyrenees',
  'savannah cat': 'savannah', 'siberian cat': 'siberian', 'norwegian forest': 'norwegian forest cat', 'british blue': 'british shorthair',
};
export function normalizeBreed(label: string): string {
  const key = label.normalize('NFKC').toLowerCase().replace(/[’']/g, '').replace(/[^a-z. ]+/g, ' ').replace(/\s+/g, ' ').trim();
  return ALIASES[key] ?? key;
}
export interface PortraitLookup { label: string; canonical: string; assetId: string | null; path: string | null; known: boolean }
export function portraitFor(species: Species, label: string): PortraitLookup {
  const canonical = normalizeBreed(label);
  const table = species === 'dog' ? DOG_ASSETS : CAT_ASSETS;
  const known = Object.prototype.hasOwnProperty.call(table, canonical);
  const assetId = known ? table[canonical] : null;
  return { label, canonical, assetId, path: assetId ? `assets/breeds/${species}s/${assetId}.webp` : null, known };
}
