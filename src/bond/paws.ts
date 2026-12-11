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
export const LAYERS = { canvas: layers.canvas as [number, number], hand: layers.hand as { file: string; box: number[] }, mist: layers.mist as { file: string; box: number[] } };
/** The six paws offered for a species. "Other" pets may choose from all twelve. */
export const pawsFor = (species: string): Paw[] => (species === 'dog' || species === 'cat' ? PAWS.filter((p) => p.species === species) : PAWS);

const DEFAULT: Record<string, PawId> = { dog: 'dog-golden', cat: 'cat-cream', other: 'dog-cream' };
/** Every dog breed named by the Day Pillar library (and the other portraits in the project) -> default paw. */
export const DOG_BREED_PAW: Record<string, PawId> = {
  'afghan hound': 'dog-cream', akita: 'dog-golden', 'australian shepherd': 'dog-multicolored', 'basset hound': 'dog-multicolored', 'belgian malinois': 'dog-chocolate',
  'belgian tervuren': 'dog-chocolate', 'bernese mountain dog': 'dog-multicolored', 'bichon frise': 'dog-cream', 'border collie': 'dog-black', 'cavalier king charles spaniel': 'dog-golden',
  'cocker spaniel': 'dog-golden', 'doberman pinscher': 'dog-black', doberman: 'dog-black', 'german shepherd': 'dog-chocolate', 'golden retriever': 'dog-golden',
  'great pyrenees': 'dog-cream', 'italian greyhound': 'dog-silver', 'labrador retriever': 'dog-golden', newfoundland: 'dog-chocolate', poodle: 'dog-cream', 'standard poodle': 'dog-silver',
  'rhodesian ridgeback': 'dog-chocolate', rottweiler: 'dog-black', 'saint bernard': 'dog-multicolored', saluki: 'dog-cream', samoyed: 'dog-cream', 'shetland sheepdog': 'dog-multicolored',
  'shiba inu': 'dog-golden', 'siberian husky': 'dog-silver', vizsla: 'dog-chocolate', whippet: 'dog-silver',
};
export const CAT_BREED_PAW: Record<string, PawId> = {
  abyssinian: 'cat-golden-tabby', 'american shorthair': 'cat-silver', balinese: 'cat-cream', bengal: 'cat-golden-tabby', birman: 'cat-cream', bombay: 'cat-black',
  'british shorthair': 'cat-silver', burmese: 'cat-brown-tabby', chartreux: 'cat-silver', 'cornish rex': 'cat-cream', 'egyptian mau': 'cat-silver', himalayan: 'cat-cream',
  'japanese bobtail': 'cat-calico', 'kurilian bobtail': 'cat-brown-tabby', 'maine coon': 'cat-brown-tabby', nebelung: 'cat-silver', 'norwegian forest cat': 'cat-brown-tabby', ocicat: 'cat-golden-tabby',
  'oriental shorthair': 'cat-black', persian: 'cat-cream', ragamuffin: 'cat-cream', ragdoll: 'cat-cream', 'russian blue': 'cat-silver', 'savannah cat': 'cat-golden-tabby', savannah: 'cat-golden-tabby',
  'scottish fold': 'cat-silver', siamese: 'cat-cream', siberian: 'cat-brown-tabby', somali: 'cat-golden-tabby', tonkinese: 'cat-cream', 'turkish angora': 'cat-cream',
};
export function pawFor(species: string, breedMatch: string | null | undefined): PawId {
  const key = (breedMatch ?? '').trim().toLowerCase();
  if (species === 'dog') return DOG_BREED_PAW[key] ?? DEFAULT.dog;
  if (species === 'cat') return CAT_BREED_PAW[key] ?? DEFAULT.cat;
  return DEFAULT.other;
}
export const pawFile = (id: PawId) => `scenes/bond/${layers.paws[id].file}`;
