/** Entier strictement positif écrit en chiffres (« 7 »), ou null. Refuse « 1.9 », « 1e3 » et « -2 ». */
export function lireEntierPositif(texte: string | null | undefined): number | null {
  const valeur = (texte ?? '').trim();
  if (!/^\d+$/.test(valeur)) return null;
  const nombre = Number(valeur);
  return Number.isSafeInteger(nombre) && nombre > 0 ? nombre : null;
}
