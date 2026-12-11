/**
 * Hachi compatibility engine.
 *
 * A line-for-line reconstruction of the compatibility module in the deployed app
 * (hachi-iota.vercel.app, bundle module 617/619), recovered from the minified bundle because
 * the source repository was not available. Scores, labels and copy are unchanged.
 *
 * IMPORTANT: this algorithm does not read a BaZi chart. Its inputs are the Gregorian
 * month, day of month, year and clock hour of each birth date. It is kept separate from
 * src/engine/bazi.ts on purpose; see docs/VALIDATION_REPORT.md, "Compatibility".
 */
export type El = 'Wood' | 'Fire' | 'Earth' | 'Metal' | 'Water';
export type Relationship = 'same' | 'generating' | 'generated' | 'controlling' | 'controlled' | 'neutral';
const ORDER: El[] = ['Wood', 'Fire', 'Earth', 'Metal', 'Water'];
const GENERATING: Record<El, El> = { Wood: 'Fire', Fire: 'Earth', Earth: 'Metal', Metal: 'Water', Water: 'Wood' };
const CONTROLS: Record<El, El> = { Wood: 'Earth', Earth: 'Water', Water: 'Fire', Fire: 'Metal', Metal: 'Wood' };
const ANIMALS = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig'];
const TRINES = [[0, 4, 8], [1, 5, 9], [2, 6, 10], [3, 7, 11]];
const MONTH_ELEMENT: El[] = ['Wood', 'Wood', 'Fire', 'Fire', 'Earth', 'Earth', 'Metal', 'Metal', 'Water', 'Water', 'Wood', 'Wood'];
const BOND_HOURS: { style: string; hours: number[] }[] = [
  { style: 'water', hours: [0, 1, 2, 3, 4, 5, 22, 23] }, { style: 'wood', hours: [6, 7, 8] }, { style: 'fire', hours: [9, 10, 11, 12, 13] },
  { style: 'earth', hours: [14, 15, 16, 17] }, { style: 'metal', hours: [18, 19, 20, 21] },
];
const BOND_LABEL: Record<string, string> = { water: 'Sensitive & Observant', wood: 'Curious & Exploratory', fire: 'Expressive & Affectionate', earth: 'Loyal & Grounding', metal: 'Selective & Watchful' };
const BOND_DESC: Record<string, string> = { water: 'sensitive, observant, quietly attached', wood: 'curious, social, exploratory', fire: 'expressive, playful, affectionate', earth: 'loyal, stable, grounding', metal: 'selective, watchful, disciplined' };
const BASE: Record<Relationship, number> = { same: 88, generating: 85, generated: 83, controlling: 67, controlled: 65, neutral: 74 };
const SECONDARY: Record<Relationship, number> = { same: 3, generating: 2, generated: 2, controlling: -2, controlled: -2, neutral: 0 };
const YEAR: Record<Relationship, number> = { same: 2, generating: 1, generated: 1, controlling: -1, controlled: -1, neutral: 0 };
const LABELS: Record<Relationship, string[]> = {
  same: ['Familiar soul bond', 'Kindred spirit bond'], generating: ['Nurturing connection', 'Protective companion bond'],
  generated: ['Inspiring bond', 'Playful emotional match'], controlling: ['Grounding soul bond', 'Steady anchor bond'],
  controlled: ['Balancing connection', 'Curious but balancing connection'], neutral: ['Harmonious match', 'Gentle harmony'],
};
export const SCORE_MIN = 52;
export const SCORE_MAX = 97;

export interface CivilDate { year: number; month: number; day: number }
export interface PetProfile { mainElement: El; secondaryElement: El; bondingStyle: string; bondingLabel: string; bondingDescription: string; zodiacAnimal: string; yearElement: El }

export const yearElement = (year: number): El => (['Metal', 'Water', 'Wood', 'Fire', 'Earth'] as El[])[((Math.floor((Math.floor(year) - 2020) / 2) % 5) + 5) % 5];
export const zodiacAnimal = (year: number) => ANIMALS[(((Math.floor(year) - 2020) % 12) + 12) % 12];
export const mainElementFromMonth = (month: number): El => MONTH_ELEMENT[Math.max(1, Math.min(12, Math.floor(month))) - 1];
export const secondaryElementFromDay = (day: number): El => ORDER[(Math.max(1, Math.min(31, Math.floor(day))) - 1) % 5];
const idx = (e: El) => Math.max(0, ORDER.indexOf(e));
const blend = (a: El, b: El): El => ORDER[(idx(a) + idx(b)) % 5];
function pick(parts: string[], n: number): number {
  const s = parts.join('|');
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h) % n;
}
/** Relationship of the pet's element (first) to the owner's element (second). */
export function relationship(pet: El, owner: El): Relationship {
  if (pet === owner) return 'same';
  if (GENERATING[owner] === pet) return 'generating';
  if (GENERATING[pet] === owner) return 'generated';
  if (CONTROLS[owner] === pet) return 'controlling';
  if (CONTROLS[pet] === owner) return 'controlled';
  return 'neutral';
}
function zodiacBonus(a: string, b: string): number {
  const i = ANIMALS.indexOf(a), j = ANIMALS.indexOf(b);
  if (i < 0 || j < 0) return 0;
  if (i === j) return 4;
  if (Math.abs(i - j) === 6) return -4;
  for (const t of TRINES) if (t.includes(i) && t.includes(j)) return 3;
  return 0;
}
export function bondingStyleFromHour(hour: number | null | undefined) {
  if (hour == null || hour < 0 || hour > 23) return { style: 'earth', label: BOND_LABEL.earth, description: BOND_DESC.earth };
  const h = Math.floor(hour);
  for (const b of BOND_HOURS) if (b.hours.includes(h)) return { style: b.style, label: BOND_LABEL[b.style], description: BOND_DESC[b.style] };
  return { style: 'earth', label: BOND_LABEL.earth, description: BOND_DESC.earth };
}
export function computePetProfile(birth: CivilDate, hour: number | null): PetProfile {
  const b = bondingStyleFromHour(hour);
  return { mainElement: mainElementFromMonth(birth.month), secondaryElement: secondaryElementFromDay(birth.day), bondingStyle: b.style, bondingLabel: b.label, bondingDescription: b.description, zodiacAnimal: zodiacAnimal(birth.year), yearElement: yearElement(birth.year) };
}
export function ownerElements(birth: CivilDate) {
  const ye = yearElement(birth.year);
  return { main: blend(mainElementFromMonth(birth.month), ye), secondary: blend(secondaryElementFromDay(birth.day), ye), yearElement: ye, zodiacAnimal: zodiacAnimal(birth.year) };
}
export function computeCompatibility(pet: PetProfile, ownerBirth: CivilDate) {
  const o = ownerElements(ownerBirth);
  const rel = relationship(pet.mainElement, o.main);
  let score = BASE[rel];
  score += SECONDARY[relationship(pet.secondaryElement, o.secondary)];
  score += YEAR[relationship(pet.yearElement, o.yearElement)];
  score += zodiacBonus(pet.zodiacAnimal, o.zodiacAnimal);
  score = Math.min(SCORE_MAX, Math.max(SCORE_MIN, score));
  const options = LABELS[rel];
  const label = options[pick([pet.mainElement, o.main, pet.secondaryElement, o.secondary, pet.zodiacAnimal || '', o.zodiacAnimal || '', String(score), rel], options.length)];
  return { score, relationship: rel, label, ownerElement: o.main };
}

// Result copy, verbatim from the deployed app.
const EXPLANATION: Record<Relationship, (pet: string, owner: string) => string> = {
  same: (t, n) => `You and ${t} share similar energetic roots. ${n}, your steady presence mirrors what ${t} needs — a sense of familiarity and "home" that makes your bond feel natural and easy.`,
  generating: (t, n) => `Your energy nurtures ${t}'s spirit. ${n}, you provide the kind of support that helps ${t} feel safe to be themselves, creating a bond where your pet feels both excited by you and emotionally protected by your presence.`,
  generated: (t, n) => `${t}'s energy inspires and uplifts yours. ${n}, this bond is one where your pet often seeks you out not just for comfort but for connection — they feel alive in your company.`,
  controlling: (t, n) => `Your steady energy gives ${t}'s spirit a place to settle. ${n}, you offer the grounding that helps your pet feel secure. This can create a bond where ${t} may follow you around and become calm near you.`,
  controlled: (t, n) => `${t} brings a balancing energy to your life. ${n}, your pet may react to your mood and seek to be close when you need them most — a curious but balancing connection.`,
  neutral: (t, n) => `You and ${t} share a harmonious match. ${n}, your energies complement each other without conflict, creating a bond where your pet feels attached to you and seeks routine with you.`,
};
const ADVICE: Record<Relationship, (pet: string) => string> = {
  same: (t) => `Keep offering ${t} the consistency they love. Small rituals — same walk time, same cozy spot — deepen your natural fit.`,
  generating: (t) => `Continue to be the calm, supportive presence ${t} relies on. Your patience and attention are what make this bond strong.`,
  generated: (t) => `Let ${t} lead sometimes — play when they want to play, and give them space when they need to recharge. They'll come back to you.`,
  controlling: (t) => `Your stability is a gift to ${t}. Keep boundaries gentle but clear so they feel safe and grounded with you.`,
  controlled: (t) => `Notice how ${t} responds to your emotions. They're tuned in; your calm and your joy both mean a lot to them.`,
  neutral: (t) => `Nurture the daily moments — feeding, walks, quiet time. ${t} thrives on the simple, steady connection you share.`,
};
const ATTACHED: Record<Relationship, (pet: string) => string> = {
  same: (t) => `${t} feels at home with you because your energy feels familiar. They may stick close because you represent safety and routine.`,
  generating: (t) => `${t} is attached to you because you make them feel seen and safe. Your presence is where they can be themselves.`,
  generated: (t) => `${t} is drawn to you because you bring out their playful, connected side. They feel more like themselves when you're near.`,
  controlling: (t) => `${t} may feel attached to you because you provide the grounding they need. You're their anchor.`,
  controlled: (t) => `${t} stays close because they're tuned into you — they sense your mood and want to be part of your world.`,
  neutral: (t) => `${t} bonds with you because your energies align without pressure. They choose to be with you.`,
};
export const compatibilityExplanation = (pet: string, owner: string, rel: Relationship) => (EXPLANATION[rel] ?? EXPLANATION.neutral)(pet, owner);
export const relationshipAdvice = (pet: string, rel: Relationship) => (ADVICE[rel] ?? ADVICE.neutral)(pet);
export const whyAttached = (pet: string, rel: Relationship) => (ATTACHED[rel] ?? ATTACHED.neutral)(pet);
export const shareQuotes = (pet: string, label: string) => [`${pet} — a bond that speaks in moments.`, `Your connection with ${pet} is one of a kind.`, `${pet} & you: ${label}.`];
