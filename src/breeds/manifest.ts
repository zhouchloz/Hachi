/**
 * Breed label -> portrait asset. Labels come from the Day Pillar library's
 * "Cat personality match" / "Dog personality match" fields. These are personality
 * archetype illustrations, not a statement about the pet's actual breed.
 * A label with no confirmed art resolves to null. Nothing is substituted.
 */
export type Species = 'dog' | 'cat';
/** canonical key -> asset id under breeds/<species>s/<id>.webp, or null when no art exists. */
export const DOG_ASSETS: Record<string, string | null> = {
  'akita': 'akita', 'australian shepherd': 'australian-shepherd', 'border collie': 'border-collie',
  'cavalier king charles spaniel': 'cavalier-king-charles-spaniel', 'cocker spaniel': 'cocker-spaniel', 'doberman': 'doberman',
  'german shepherd': 'german-shepherd', 'golden retriever': 'golden-retriever', 'labrador retriever': 'labrador-retriever',
  'poodle': 'poodle', 'rottweiler': 'rottweiler', 'samoyed': 'samoyed', 'shetland sheepdog': 'shetland-sheepdog',
  'shiba inu': 'shiba-inu', 'siberian husky': 'siberian-husky',
  // in the sheet but not referenced by any Day Pillar entry
  'corgi': 'corgi', 'bichon frise': 'bichon-frise', 'miniature schnauzer': 'miniature-schnauzer', 'french bulldog': 'french-bulldog', 'pug': 'pug',
  'boxer': 'boxer', 'dalmatian': 'dalmatian', 'beagle': 'beagle', 'dachshund': 'dachshund', 'pomeranian': 'pomeranian', 'chihuahua': 'chihuahua',
  'maltese': 'maltese', 'yorkshire terrier': 'yorkshire-terrier',
  // referenced by the Day Pillar library, no art supplied
  'afghan hound': null, 'basset hound': null, 'belgian malinois': null, 'belgian tervuren': null, 'bernese mountain dog': null,
  'great pyrenees': null, 'italian greyhound': null, 'newfoundland': null, 'rhodesian ridgeback': null, 'saint bernard': null,
  'saluki': null, 'vizsla': null, 'whippet': null,
};
export const CAT_ASSETS: Record<string, string | null> = {
  'ragdoll': 'ragdoll', 'siamese': 'siamese', 'british shorthair': 'british-shorthair', 'maine coon': 'maine-coon',
  // referenced by the Day Pillar library, no confirmed art
  'abyssinian': null, 'bengal': null, 'birman': null, 'norwegian forest cat': null, 'oriental shorthair': null, 'persian': null,
  'russian blue': null, 'savannah': null, 'scottish fold': null, 'siberian': null, 'turkish angora': null,
};
const ALIASES: Record<string, string> = {
  'standard poodle': 'poodle', 'toy poodle': 'poodle', 'miniature poodle': 'poodle',
  'japanese akita': 'akita', 'akita inu': 'akita', 'american akita': 'akita',
  'doberman pinscher': 'doberman', 'dobermann': 'doberman',
  'labrador': 'labrador retriever', 'lab': 'labrador retriever', 'golden': 'golden retriever',
  'husky': 'siberian husky', 'sheltie': 'shetland sheepdog', 'shiba': 'shiba inu', 'aussie': 'australian shepherd',
  'cavalier': 'cavalier king charles spaniel', 'german shepherd dog': 'german shepherd', 'alsatian': 'german shepherd',
  'st bernard': 'saint bernard', 'st. bernard': 'saint bernard', 'pyrenean mountain dog': 'great pyrenees',
  'pembroke welsh corgi': 'corgi', 'welsh corgi': 'corgi', 'schnauzer': 'miniature schnauzer', 'yorkie': 'yorkshire terrier', 'frenchie': 'french bulldog',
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
