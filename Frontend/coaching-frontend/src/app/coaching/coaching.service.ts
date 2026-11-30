import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, Observable, throwError } from 'rxjs';

import { versCoachingError } from './coaching-error';
import {
  ProgrammeDetailResponse,
  ProgrammeRequest,
  ProgrammeResponse,
  SeanceRequest,
  SeanceResponse,
  SeanceStatutRequest,
  StatutSeance,
} from './coaching.models';

/**
 * Appels à Coaching Service via l'API Gateway.
 * Toute erreur est transformée en CoachingError.
 */
@Injectable({ providedIn: 'root' })
export class CoachingService {
  /** Chemin relatif : le proxy de développement (proxy.conf.json) le transmet à la Gateway. */
  private readonly programmesUrl = '/api/coaching/programmes';
  private readonly seancesUrl = '/api/coaching/seances';

  constructor(private readonly http: HttpClient) {}

  // ---------- Programmes ----------

  /** Tous les programmes, ou ceux d'un patient. */
  listerProgrammes(patientId?: number): Observable<ProgrammeResponse[]> {
    const options = patientId === undefined ? {} : { params: { patientId } };
    return this.gerer(this.http.get<ProgrammeResponse[]>(this.programmesUrl, options));
  }

  trouverProgramme(id: number): Observable<ProgrammeResponse> {
    return this.gerer(this.http.get<ProgrammeResponse>(`${this.programmesUrl}/${id}`));
  }

  /** Programme avec toutes ses séances. */
  detailsProgramme(id: number): Observable<ProgrammeDetailResponse> {
    return this.gerer(
      this.http.get<ProgrammeDetailResponse>(`${this.programmesUrl}/${id}/details`),
    );
  }

  creerProgramme(programme: ProgrammeRequest): Observable<ProgrammeResponse> {
    return this.gerer(this.http.post<ProgrammeResponse>(this.programmesUrl, programme));
  }

  modifierProgramme(id: number, programme: ProgrammeRequest): Observable<ProgrammeResponse> {
    return this.gerer(this.http.put<ProgrammeResponse>(`${this.programmesUrl}/${id}`, programme));
  }

  /** Supprime aussi les séances du programme. */
  supprimerProgramme(id: number): Observable<void> {
    return this.gerer(this.http.delete<void>(`${this.programmesUrl}/${id}`));
  }

  // ---------- Séances ----------

  listerSeances(): Observable<SeanceResponse[]> {
    return this.gerer(this.http.get<SeanceResponse[]>(this.seancesUrl));
  }

  trouverSeance(id: number): Observable<SeanceResponse> {
    return this.gerer(this.http.get<SeanceResponse>(`${this.seancesUrl}/${id}`));
  }

  creerSeance(programmeId: number, seance: SeanceRequest): Observable<SeanceResponse> {
    return this.gerer(
      this.http.post<SeanceResponse>(`${this.programmesUrl}/${programmeId}/seances`, seance),
    );
  }

  modifierSeance(id: number, seance: SeanceRequest): Observable<SeanceResponse> {
    return this.gerer(this.http.put<SeanceResponse>(`${this.seancesUrl}/${id}`, seance));
  }

  modifierStatutSeance(id: number, statut: StatutSeance): Observable<SeanceResponse> {
    const corps: SeanceStatutRequest = { statut };
    return this.gerer(this.http.patch<SeanceResponse>(`${this.seancesUrl}/${id}/statut`, corps));
  }

  supprimerSeance(id: number): Observable<void> {
    return this.gerer(this.http.delete<void>(`${this.seancesUrl}/${id}`));
  }

  private gerer<T>(appel: Observable<T>): Observable<T> {
    return appel.pipe(catchError((erreur: unknown) => throwError(() => versCoachingError(erreur))));
  }
}
