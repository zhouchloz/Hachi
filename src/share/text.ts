/** Puts the pet's name into library text. The result is only ever rendered as plain text, never as HTML. */
export function fillName(text: string, petName: string, token = '{pet}'): string {
  const safe = petName.replace(/[\u0000-\u001f<>{}]/g, '').trim().slice(0, 40) || 'your pet';
  return text.split(token).join(safe);
}
