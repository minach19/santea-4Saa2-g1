import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of } from 'rxjs';
import { isApiError } from '../http/api-error';
import { HealthStatus } from './models';

@Injectable({ providedIn: 'root' })
export class HealthApi {
  private readonly http = inject(HttpClient);

  /** /actuator/health répond 503 avec un corps quand le service est DOWN : on le convertit en statut. */
  health(): Observable<HealthStatus> {
    return this.http.get<HealthStatus>('/actuator/health').pipe(
      catchError((e: unknown) => {
        if (isApiError(e) && e.body && typeof e.body === 'object' && 'status' in e.body) {
          return of(e.body as HealthStatus);
        }
        return of({ status: 'DOWN', components: {} } as HealthStatus);
      }),
    );
  }
}
