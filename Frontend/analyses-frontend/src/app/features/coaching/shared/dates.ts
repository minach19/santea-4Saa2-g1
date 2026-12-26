import { DateHeureIso, DateIso } from '../coaching.models';

/*
 * Les dates du backend n'ont pas de fuseau : elles sont traitées comme du texte.
 * Passer par Date afficherait 03:30 pour une séance à 02:30 la nuit du passage à l'heure d'été.
 */

/** 2026-12-10 ou 2026-12-10T18:30:00 -> 10/12/2026 */
export function dateFr(iso: DateIso | DateHeureIso): string {
  return iso.slice(0, 10).split('-').reverse().join('/');
}

/** 2026-12-10T18:30:00 -> 18:30 (secondes affichées si elles ne sont pas nulles). */
export function heureFr(iso: DateHeureIso): string {
  const heure = iso.slice(11, 19);
  return heure.endsWith(':00') && heure.length === 8 ? heure.slice(0, 5) : heure;
}

/** Valeur d'un champ datetime-local : 2026-12-10T18:30:00 -> 2026-12-10T18:30 */
export function versChampDateHeure(iso: DateHeureIso): string {
  return `${iso.slice(0, 10)}T${heureFr(iso)}`;
}

/** Valeur d'un champ datetime-local vers le format du backend, ou null si elle est incomplète. */
export function depuisChampDateHeure(texte: string): DateHeureIso | null {
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(:\d{2})?$/.exec(texte);
  return m ? m[1] + (m[2] ?? ':00') : null;
}

/** Même règle que le backend : jour compris dans [début, fin], bornes incluses ; fin absente = ouverte. */
export function estDansLaPeriode(
  dateHeure: DateHeureIso,
  debut: DateIso,
  fin: DateIso | null,
): boolean {
  const jour = dateHeure.slice(0, 10);
  return jour >= debut && (fin === null || jour <= fin);
}

export function periodeFr(debut: DateIso, fin: DateIso | null): string {
  return fin === null
    ? `à partir du ${dateFr(debut)}, sans date de fin`
    : `du ${dateFr(debut)} au ${dateFr(fin)}`;
}
