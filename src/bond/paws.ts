/**
 * Paw selection for the compatibility scene. Assets are pre-rendered files in public/assets/scenes/bond/
 * (built by scripts/build-bond-art.py). The paw is chosen from the species and the Day Pillar breed match;
 * the user can override it, and that choice is remembered on this device only.
 *
 * To add real paw artwork (other shapes, fur textures, pad colours): draw it on the same 1560 x 848 canvas
 * position as the existing paw, save it as paw-<id>.webp, add it to layers.json and map breeds to it here.
 */
import layers from './layers.json';

export type PawId = keyof typeof layers.paws;
export const PAWS = Object.entries(layers.paws).map(([id, p]) => ({ id: id as PawId, label: p.label, file: p.file }));
export const LAYERS = { canvas: layers.canvas as [number, number], hand: layers.hand as { file: string; box: number[] }, pawBox: layers.pawBox as number[] };
/** Swatch shown in the picker: [fur, pad]. */
export const SWATCH: Record<PawId, [string, string]> = {
  'ginger-white': ['#f2b56a', '#7a4f45'], white: ['#fdf8f1', '#eeb0b8'], cream: ['#f6e6c8', '#dea0a2'], golden: ['#e8b068', '#5c3e36'], 'brown-white': ['#96623e', '#5c3e36'],
  'grey-white': ['#9698a6', '#eeb0b8'], 'black-white': ['#3e3a46', '#463a42'], grey: ['#babcca', '#686070'], brown: ['#b0805c', '#563a34'], black: ['#54505e', '#3c323a'],
};
const DEFAULT: Record<string, PawId> = { dog: 'ginger-white', cat: 'white', other: 'cream' };
/** Day Pillar breed match (lower case) -> paw. Coat colours follow the breed portraits. */
const BY_BREED: Record<string, PawId> = {
  // dogs
  akita: 'ginger-white', 'shiba inu': 'ginger-white', corgi: 'ginger-white',
  samoyed: 'white', maltese: 'white', 'bichon frise': 'white', 'great pyrenees': 'white',
  'golden retriever': 'golden', 'labrador retriever': 'golden', 'cocker spaniel': 'golden', vizsla: 'golden', pomeranian: 'golden',
  poodle: 'cream', 'standard poodle': 'cream', 'afghan hound': 'cream', saluki: 'cream', pug: 'cream', 'french bulldog': 'cream',
  'siberian husky': 'grey-white', 'australian shepherd': 'grey-white', 'miniature schnauzer': 'grey-white', 'italian greyhound': 'grey-white', whippet: 'grey-white',
  'border collie': 'black-white', 'bernese mountain dog': 'black-white', dalmatian: 'black-white', 'shetland sheepdog': 'brown-white',
  'cavalier king charles spaniel': 'brown-white', beagle: 'brown-white', 'saint bernard': 'brown-white', 'basset hound': 'brown-white',
  'german shepherd': 'brown', 'belgian malinois': 'brown', 'belgian tervuren': 'brown', 'rhodesian ridgeback': 'brown', dachshund: 'brown', boxer: 'brown', chihuahua: 'brown', 'yorkshire terrier': 'brown',
  rottweiler: 'black', doberman: 'black', 'doberman pinscher': 'black', newfoundland: 'black',
  // cats
  ragdoll: 'cream', birman: 'cream', persian: 'white', 'turkish angora': 'white',
  siamese: 'brown', 'maine coon': 'brown', bengal: 'golden', abyssinian: 'golden', 'savannah cat': 'golden', savannah: 'golden', siberian: 'brown', 'norwegian forest cat': 'brown',
  'british shorthair': 'grey', 'russian blue': 'grey', 'scottish fold': 'grey-white', 'oriental shorthair': 'black',
};
export function pawFor(species: string, breedMatch: string | null | undefined): PawId {
  return BY_BREED[(breedMatch ?? '').trim().toLowerCase()] ?? DEFAULT[species] ?? 'cream';
}
const KEY = 'hachi.paw.v1';
export function loadPawChoice(): PawId | null { try { const v = localStorage.getItem(KEY); return v && v in layers.paws ? (v as PawId) : null; } catch { return null; } }
export function savePawChoice(id: PawId | null) { try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch { /* private mode: the choice lasts for this visit only */ } }
export const pawFile = (id: PawId) => `scenes/bond/${layers.paws[id].file}`;
