import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthSession } from '../session/auth-session';
import { isApiError } from './api-error';

/**
 * Ajoute le jeton Bearer (renouvelé s'il expire bientôt) aux appels /api. Sur un 401 : une tentative de renouvellement puis
 * rejeu de la requête ; si Keycloak refuse, la session est terminée et l'utilisateur est renvoyé vers la connexion.
 * À placer AVANT l'intercepteur d'erreurs (il reçoit ainsi des ApiError).
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  const auth = inject(AuthSession);
  return from(auth.freshToken()).pipe(
    switchMap((token) => {
      const authorized = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
      return next(authorized).pipe(
        catchError((e: unknown) => {
          if (!token || !isApiError(e) || e.status !== 401) return throwError(() => e);
          return from(auth.refresh()).pipe(
            switchMap((ok) => {
              const fresh = auth.token();
              if (!ok || !fresh) {
                void auth.expire();
                return throwError(() => e);
              }
              return next(req.clone({ setHeaders: { Authorization: `Bearer ${fresh}` } }));
            }),
          );
        }),
      );
    }),
  );
};
