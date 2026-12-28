import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, switchMap, throwError } from 'rxjs';
import { ApiError } from '../http/api-error';
import { UserApi } from './user.api';
import { User } from './user.models';

const PAS_MON_PATIENT: ApiError = {
  status: 403,
  title: 'Patient non suivi',
  detail: 'Vous voyez seulement vos patients : ceux qui ont un rendez-vous avec vous, ou que l’administration vous a associés.',
};

/** Patients du médecin connecté. La liste vient du service des rendez-vous, qui fait aussi respecter l'accès côté serveur. */
@Injectable({ providedIn: 'root' })
export class MesPatientsApi {
  private readonly http = inject(HttpClient);
  private readonly users = inject(UserApi);

  list(): Observable<User[]> {
    return this.ids().pipe(
      switchMap((ids) => (ids.length ? forkJoin(ids.map((id) => this.users.getFull(id).pipe(catchError(() => of(null))))) : of([]))),
      map((list) => list.filter((u): u is User => u?.role === 'PATIENT').sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))),
    );
  }

  /** Fiche d'un patient, seulement s'il est suivi par le médecin connecté. */
  get(id: number): Observable<User> {
    return this.ids().pipe(switchMap((ids) => (ids.includes(id) ? this.users.getFull(id) : throwError(() => PAS_MON_PATIENT))));
  }

  private ids(): Observable<number[]> {
    return this.http.get<string[]>('/api/rendezvous/mes-patients').pipe(map((ids) => ids.map(Number)));
  }
}
