/**
 * Paw selection for the compatibility scene. The twelve paws are the owner's watercolour paw library, cut from
 * design/source/paw-library.png by scripts/build-bond-art.py and stored at their original pixel size.
 *
 * The paw is chosen automatically from the species and the Day Pillar breed match. It is an illustration, not a claim
 * about the real pet, and it has no effect on the calculation. There is no manual picker.
 */
import layers from './layers.json';

export type PawId = keyof typeof layers.paws;
export type PawSpecies = 'dog' | 'cat';
export interface Paw { id: PawId; species: PawSpecies; label: string; file: string; box: number[]; px: number[] }
export const PAWS: Paw[] = Object.entries(layers.paws).map(([id, p]) => ({ id: id as PawId, species: p.species as PawSpecies, label: p.label, file: p.file, box: p.box, px: p.px }));
export const PAW: Record<PawId, Paw> = Object.fromEntries(PAWS.map((p) => [p.id, p])) as Record<PawId, Paw>;
export const LAYERS = { canvas: layers.canvas as [number, number], hand: layers.hand as { file: string; box: number[] } };
/** The six paws offered for a species. "Other" pets may choose from all twelve. */
export const pawsFor = (species: string): Paw[] => (species === 'dog' || species === 'cat' ? PAWS.filter((p) => p.species === species) : PAWS);

const DEFAULT: Record<string, PawId> = { dog: 'dog-golden', cat: 'cat-cream', other: 'dog-cream' };
/** Every dog breed named by the Day Pillar library (and the other portraits in the project) -> default paw. */
export const DOG_BREED_PAW: Record<string, PawId> = {
  'afghan hound': 'dog-cream', akita: 'dog-golden', 'australian shepherd': 'dog-multicolored', 'basset hound': 'dog-multicolored', 'belgian malinois': 'dog-chocolate',
  'belgian tervuren': 'dog-chocolate', 'bernese mountain dog': 'dog-multicolored', 'border collie': 'dog-black', 'cavalier king charles spaniel': 'dog-golden',
  'cocker spaniel': 'dog-golden', 'doberman pinscher': 'dog-black', doberman: 'dog-black', 'german shepherd': 'dog-chocolate', 'golden retriever': 'dog-golden',
  'great pyrenees': 'dog-cream', 'italian greyhound': 'dog-silver', 'labrador retriever': 'dog-golden', newfoundland: 'dog-black', poodle: 'dog-cream', 'standard poodle': 'dog-cream',
  'rhodesian ridgeback': 'dog-chocolate', rottweiler: 'dog-black', 'saint bernard': 'dog-multicolored', saluki: 'dog-cream', samoyed: 'dog-cream', 'shetland sheepdog': 'dog-multicolored',
  'shiba inu': 'dog-golden', 'siberian husky': 'dog-silver', vizsla: 'dog-chocolate', whippet: 'dog-silver',
  // portraits in the project that no Day Pillar entry names today
  beagle: 'dog-multicolored', 'bichon frise': 'dog-cream', boxer: 'dog-chocolate', chihuahua: 'dog-golden', corgi: 'dog-golden', dachshund: 'dog-chocolate', dalmatian: 'dog-multicolored',
  'french bulldog': 'dog-cream', maltese: 'dog-cream', 'miniature schnauzer': 'dog-silver', pomeranian: 'dog-golden', pug: 'dog-cream', 'yorkshire terrier': 'dog-chocolate',
};
export const CAT_BREED_PAW: Record<string, PawId> = {
  abyssinian: 'cat-golden-tabby', bengal: 'cat-brown-tabby', birman: 'cat-cream', 'british shorthair': 'cat-silver', 'maine coon': 'cat-brown-tabby', 'norwegian forest cat': 'cat-brown-tabby',
  'oriental shorthair': 'cat-black', persian: 'cat-cream', ragdoll: 'cat-cream', 'russian blue': 'cat-silver', 'savannah cat': 'cat-golden-tabby', savannah: 'cat-golden-tabby',
  'scottish fold': 'cat-silver', siamese: 'cat-cream', siberian: 'cat-brown-tabby', 'turkish angora': 'cat-cream',
  // coat-type portraits in the project
  'american shorthair': 'cat-silver', 'black cat': 'cat-black', calico: 'cat-calico', 'cream longhair': 'cat-cream', 'gray tabby': 'cat-silver', 'gray white bicolor': 'cat-silver',
  'orange tabby': 'cat-golden-tabby', 'orange white bicolor': 'cat-golden-tabby', tuxedo: 'cat-black', 'white cat': 'cat-cream',
};
export function pawFor(species: string, breedMatch: string | null | undefined): PawId {
  const key = (breedMatch ?? '').trim().toLowerCase();
  if (species === 'dog') return DOG_BREED_PAW[key] ?? DEFAULT.dog;
  if (species === 'cat') return CAT_BREED_PAW[key] ?? DEFAULT.cat;
  return DEFAULT.other;
}
export const pawFile = (id: PawId) => `scenes/bond/${layers.paws[id].file}`;
