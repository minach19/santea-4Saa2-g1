/** Erreur typée produite par l'intercepteur à partir d'un Problem Details (RFC 9457). */
export interface ApiError {
  status: number;
  title: string;
  /** Message prêt à afficher, en français. */
  detail: string;
  /** Erreurs par champ pour les 400 (nom du champ -> message). */
  fieldErrors?: Record<string, string>;
  /** Corps brut (utile pour /actuator/health qui répond 503 avec un corps). */
  body?: unknown;
}

export function isApiError(e: unknown): e is ApiError {
  return typeof e === 'object' && e !== null && 'status' in e && 'detail' in e && 'title' in e;
}
