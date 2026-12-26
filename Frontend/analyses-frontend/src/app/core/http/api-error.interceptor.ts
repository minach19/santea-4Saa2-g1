import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { ApiError } from './api-error';

const MESSAGES_CHAMP: Record<string, string> = {
  'must not be blank': 'est obligatoire',
  'must not be null': 'est obligatoire',
  'must not be empty': 'est obligatoire',
};

const OFFLINE_DETAIL = 'Impossible de joindre le serveur. Vérifiez votre connexion et que les services sont démarrés.';

/**
 * Convertit toute erreur HTTP en ApiError. Formats rencontrés dans le backend :
 * - analyse-service : Problem Details (`title`, `detail`) ;
 * - user-service et appointment-service : `{ erreur }` (+ `status`, `date` pour user-service) ;
 * - erreur Spring par défaut (`{ status, error, path }`) sans message : 500 des règles métier, validations d'appointment ;
 * - corps vide ou texte : le proxy n'a pas joint le service.
 */
export const apiErrorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(catchError((err: unknown) => throwError(() => toApiError(err))));

function toApiError(err: unknown): ApiError {
  if (!(err instanceof HttpErrorResponse)) {
    return { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' };
  }
  if (err.status === 0) return offline(err);

  const isObject = typeof err.error === 'object' && err.error !== null;
  const body = (isObject ? err.error : {}) as Record<string, unknown>;
  const title = typeof body['title'] === 'string' ? body['title'] : err.statusText || 'Erreur';
  // `message` : erreurs Spring par défaut qui en contiennent un
  const rawDetail = firstString(body, ['detail', 'erreur', 'message']);
  const hasKnownShape = 'title' in body || 'erreur' in body || 'error' in body || 'status' in body;

  // Réponse de serveur sans corps JSON reconnaissable (proxy, service arrêté) : même message que hors ligne
  if (err.status >= 500 && !hasKnownShape) return offline(err);

  switch (err.status) {
    case 400: {
      const fieldErrors = parseFieldErrors(rawDetail);
      const detail = Object.keys(fieldErrors).length
        ? 'Certains champs sont invalides : ' + Object.entries(fieldErrors).map(([c, m]) => `${c} ${m}`).join(', ') + '.'
        : rawDetail || 'Les informations envoyées sont invalides ou refusées par le serveur.';
      return { status: 400, title, detail, fieldErrors, body: err.error };
    }
    case 401:
      return { status: 401, title, detail: 'Vous n’êtes pas connecté ou votre session a expiré.', body: err.error };
    case 403:
      return { status: 403, title, detail: 'Vous n’avez pas le droit d’effectuer cette action.', body: err.error };
    case 404:
      return { status: 404, title, detail: rawDetail || 'Ressource introuvable.', body: err.error };
    case 409:
      return { status: 409, title, detail: rawDetail || 'Conflit : opération impossible dans l’état actuel.', body: err.error };
    case 503:
      return { status: 503, title, detail: rawDetail || 'Un service est momentanément indisponible, réessayez dans un instant.', body: err.error };
    default:
      return {
        status: err.status,
        title,
        detail: err.status >= 500
          ? rawDetail || 'Le serveur a refusé ou n’a pas pu traiter la demande, sans préciser pourquoi. Vérifiez les informations saisies, puis réessayez.'
          : rawDetail || 'Requête refusée.',
        body: err.error,
      };
  }
}

function offline(err: HttpErrorResponse): ApiError {
  return { status: 0, title: 'Hors ligne', detail: OFFLINE_DETAIL, body: err.error };
}

function firstString(body: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const v = body[k];
    if (typeof v === 'string' && v) return v;
  }
  return '';
}

/** Le backend renvoie « champ : message, champ2 : message2 ». */
function parseFieldErrors(detail: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of detail.split(', ')) {
    const i = part.indexOf(' : ');
    if (i > 0) {
      const msg = part.slice(i + 3).trim();
      out[part.slice(0, i).trim()] = MESSAGES_CHAMP[msg] ?? msg;
    }
  }
  return out;
}
