import { Observable, catchError, map, of, switchMap, throwError } from 'rxjs';
import { Pharmacy } from '../../core/api/pharmacy.api';
import { isApiError } from '../../core/http/api-error';

/**
 * pharmacy-service enregistre avant de prévenir RabbitMQ : s'il répond une erreur 5xx, on relit la liste
 * pour savoir si le changement a été enregistré, au lieu d'annoncer un échec à tort.
 */
export function savedDespiteError(call: Observable<unknown>, list: Observable<Pharmacy[]>, isSaved: (l: Pharmacy[]) => boolean): Observable<void> {
  return call.pipe(
    catchError((e: unknown) =>
      isApiError(e) && (e.status >= 500 || e.status === 0)
        ? list.pipe(catchError(() => throwError(() => e)), switchMap((l) => (isSaved(l) ? of(null) : throwError(() => e))))
        : throwError(() => e),
    ),
    map(() => undefined),
  );
}
