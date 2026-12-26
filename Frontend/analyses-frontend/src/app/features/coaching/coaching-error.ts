import { HttpErrorResponse } from '@angular/common/http';

import { isApiError } from '../../core/http/api-error';

export type TypeErreurCoaching =
  | 'validation' // 400 : données refusées
  | 'introuvable' // 404
  | 'indisponible' // 503, ou passerelle injoignable
  | 'reseau' // aucune réponse reçue
  | 'inconnue';

/** Erreur d'un appel à Coaching Service, prête à être affichée. */
export class CoachingError extends Error {
  override readonly name = 'CoachingError';

  constructor(
    readonly type: TypeErreurCoaching,
    /** Code HTTP, 0 si aucune réponse n'a été reçue. */
    readonly status: number,
    readonly titre: string,
    message: string,
    /** Message par champ (ex. patientId, dateFin) ; vide si l'erreur est générale. */
    readonly champs: Readonly<Record<string, string>> = {},
  ) {
    super(message);
  }
}

/** Corps d'erreur de Coaching (ProblemDetail, RFC 9457), avec `erreurs` par champ. */
interface ProblemeCoaching {
  title?: string;
  detail: string;
  erreurs?: unknown;
}

export function versCoachingError(erreur: unknown): CoachingError {
  if (erreur instanceof CoachingError) return erreur;
  // L'intercepteur de l'application convertit les erreurs HTTP en ApiError : on retrouve ici le statut et le corps d'origine.
  if (isApiError(erreur) && !(erreur instanceof HttpErrorResponse) && erreur.status >= 0) {
    return versCoachingError(new HttpErrorResponse({ status: erreur.status, error: erreur.body }));
  }
  if (!(erreur instanceof HttpErrorResponse)) {
    return new CoachingError('inconnue', 0, 'Erreur', 'Une erreur inattendue est survenue.');
  }

  const status = erreur.status;
  // Une page d'erreur de la Gateway ou du proxy n'a pas de `detail` : on garde alors un message général.
  const probleme = lireProbleme(erreur.error);
  const champs = lireChamps(probleme?.erreurs);
  const creer = (type: TypeErreurCoaching, titre: string, message: string) =>
    new CoachingError(type, status, probleme?.title ?? titre, probleme?.detail ?? message, champs);

  switch (status === 500 && estErreurPasserelle(erreur.error) ? 503 : status) {
    case 0:
      return creer('reseau', 'Connexion impossible', 'Impossible de joindre le serveur.');
    case 400:
      return creer('validation', 'Données invalides', 'Les données envoyées sont invalides.');
    case 404:
      return creer('introuvable', 'Introuvable', 'L’élément demandé n’existe pas.');
    case 502:
    case 503:
    case 504:
      return creer(
        'indisponible',
        'Service indisponible',
        'Le service Coaching est momentanément indisponible. Réessayez plus tard.',
      );
    default:
      return creer('inconnue', 'Erreur', `Le serveur a répondu par une erreur (${status}).`);
  }
}

/**
 * Erreur 500 produite avant d'atteindre Coaching : Gateway arrêtée (réponse sans corps),
 * ou Coaching arrêté mais encore inscrit dans Eureka (la Gateway ajoute un `requestId`).
 */
function estErreurPasserelle(corps: unknown): boolean {
  if (corps === null || corps === '') return true;
  return typeof corps === 'object' && 'requestId' in corps;
}

function lireProbleme(corps: unknown): ProblemeCoaching | null {
  if (typeof corps !== 'object' || corps === null) return null;
  const { title, detail, erreurs } = corps as Record<string, unknown>;
  if (typeof detail !== 'string' || detail === '') return null;
  return { title: typeof title === 'string' ? title : undefined, detail, erreurs };
}

function lireChamps(erreurs: unknown): Record<string, string> {
  if (typeof erreurs !== 'object' || erreurs === null) return {};
  return Object.fromEntries(
    Object.entries(erreurs).filter((e): e is [string, string] => typeof e[1] === 'string'),
  );
}
