import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Consultation, ConsultationRequest, StatusRendezVous } from './rdv.models';

export interface RdvNutritionRequest {
  patientId: string;
  nutritionistId: string;
  /** AAAA-MM-JJ */
  dateRendezVous: string;
  /** HH:mm */
  heureDebut: string;
  motif: string;
}

export interface RdvNutrition extends RdvNutritionRequest {
  id: string;
  status: StatusRendezVous;
  googleCalendarEventId?: string | null;
  googleCalendarSyncFailed?: boolean;
}

export interface RdvNutritionDetails {
  rendezVous: RdvNutrition;
  consultation: Consultation | null;
}

/** Rendez-vous avec un nutritionniste : appointment-service de l'équipe, exposé par la passerelle sous /api/rendezvous-nutrition. */
@Injectable({ providedIn: 'root' })
export class RdvNutritionApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/rendezvous-nutrition';

  all(): Observable<RdvNutrition[]> { return this.http.get<RdvNutrition[]>(this.base); }
  ofPatient(id: number): Observable<RdvNutrition[]> { return this.http.get<RdvNutrition[]>(`${this.base}/patient/${id}`); }
  ofNutritionist(id: number): Observable<RdvNutrition[]> { return this.http.get<RdvNutrition[]>(`${this.base}/nutritionniste/${id}`); }
  create(body: RdvNutritionRequest): Observable<RdvNutrition> { return this.http.post<RdvNutrition>(this.base, body); }
  update(id: string, body: RdvNutritionRequest): Observable<RdvNutrition> { return this.http.put<RdvNutrition>(`${this.base}/${id}`, body); }
  confirm(id: string): Observable<RdvNutrition> { return this.http.patch<RdvNutrition>(`${this.base}/${id}/confirmer`, {}); }
  cancel(id: string): Observable<RdvNutrition> { return this.http.patch<RdvNutrition>(`${this.base}/${id}/annuler`, {}); }
  delete(id: string): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`); }

  details(id: string): Observable<RdvNutritionDetails> { return this.http.get<RdvNutritionDetails>(`${this.base}/${id}/details`); }
  createConsultation(body: ConsultationRequest): Observable<Consultation> { return this.http.post<Consultation>('/api/consultations-nutrition', body); }
  updateConsultation(id: string, body: ConsultationRequest): Observable<Consultation> { return this.http.put<Consultation>(`/api/consultations-nutrition/${id}`, body); }
}
