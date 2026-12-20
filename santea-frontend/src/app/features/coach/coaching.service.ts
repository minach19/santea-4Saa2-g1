import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, Observable, throwError } from 'rxjs';

import { API_URL } from '../../core/services/api-url';
import { versCoachingError } from './coaching-error';
import {
  AdaptationRegimeResponse,
  AjustementIntensiteResponse,
  ChargeEntrainementResponse,
  GenerationSeancesResponse,
  ProgrammeDetailResponse,
  ProgrammeRequest,
  ProgrammeResponse,
  SeanceRequest,
  SeanceResponse,
  SeanceStatutRequest,
  StatistiquesProgrammeResponse,
  StatutSeance,
} from './coaching.models';

/**
 * Appels à Coaching Service via l'API Gateway.
 * Toute erreur est transformée en CoachingError.
 */
@Injectable({ providedIn: 'root' })
export class CoachingService {
  /** Adresse commune du groupe (API_URL) : l'API Gateway transmet /api/coaching/** à Coaching. */
  private readonly programmesUrl = `${API_URL}/coaching/programmes`;
  private readonly seancesUrl = `${API_URL}/coaching/seances`;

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

  /** Adaptation au régime (plan de Nutrition) ; null si le patient n'a pas encore de plan pris en compte. */
  adaptationRegime(programmeId: number): Observable<AdaptationRegimeResponse | null> {
    return this.gerer(
      this.http.get<AdaptationRegimeResponse | null>(
        `${this.programmesUrl}/${programmeId}/adaptation-regime`,
      ),
    );
  }

  // ---------- Fonctions métier avancées ----------

  /** Génère les séances du programme d'après l'adaptation au régime (ou le niveau). */
  genererSeances(programmeId: number): Observable<GenerationSeancesResponse> {
    return this.gerer(
      this.http.post<GenerationSeancesResponse>(
        `${this.programmesUrl}/${programmeId}/generer-seances`,
        null,
      ),
    );
  }

  statistiques(programmeId: number): Observable<StatistiquesProgrammeResponse> {
    return this.gerer(
      this.http.get<StatistiquesProgrammeResponse>(
        `${this.programmesUrl}/${programmeId}/statistiques`,
      ),
    );
  }

  charge(programmeId: number): Observable<ChargeEntrainementResponse> {
    return this.gerer(
      this.http.get<ChargeEntrainementResponse>(`${this.programmesUrl}/${programmeId}/charge`),
    );
  }

  ajustements(programmeId: number): Observable<AjustementIntensiteResponse[]> {
    return this.gerer(
      this.http.get<AjustementIntensiteResponse[]>(
        `${this.programmesUrl}/${programmeId}/ajustements`,
      ),
    );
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

  /** `rpe` (effort ressenti 1 à 10) seulement quand la séance passe en REALISEE. */
  modifierStatutSeance(
    id: number,
    statut: StatutSeance,
    rpe?: number | null,
  ): Observable<SeanceResponse> {
    const corps: SeanceStatutRequest = rpe == null ? { statut } : { statut, rpe };
    return this.gerer(this.http.patch<SeanceResponse>(`${this.seancesUrl}/${id}/statut`, corps));
  }

  supprimerSeance(id: number): Observable<void> {
    return this.gerer(this.http.delete<void>(`${this.seancesUrl}/${id}`));
  }

  private gerer<T>(appel: Observable<T>): Observable<T> {
    return appel.pipe(catchError((erreur: unknown) => throwError(() => versCoachingError(erreur))));
  }
}
