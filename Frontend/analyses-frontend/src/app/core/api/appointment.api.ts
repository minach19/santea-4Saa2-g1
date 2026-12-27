import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, switchMap, throwError } from 'rxjs';
import { isApiError } from '../http/api-error';
import {
  Consultation, ConsultationRequest, RendezVous, RendezVousDetails, RendezVousRequest,
} from './rdv.models';

/** appointment-service : rendez-vous et consultations. Chacun ne voit que ses rendez-vous ; byDoctor() ne donne au patient que les créneaux occupés. */
@Injectable({ providedIn: 'root' })
export class AppointmentApi {
  private readonly http = inject(HttpClient);
  private readonly rdv = '/api/rendezvous';
  private readonly consultations = '/api/consultations';

  list(): Observable<RendezVous[]> { return this.http.get<RendezVous[]>(this.rdv); }
  get(id: string): Observable<RendezVous> { return this.http.get<RendezVous>(`${this.rdv}/${id}`); }
  details(id: string): Observable<RendezVousDetails> { return this.http.get<RendezVousDetails>(`${this.rdv}/${id}/details`); }
  /**
   * Comme details(), mais un id inconnu donne bien une 404 : le backend répond 500 sur /{id}/details dans ce cas,
   * alors que GET /{id} répond 404. En cas de 5xx on interroge donc GET /{id} pour trancher.
   */
  detailsChecked(id: string): Observable<RendezVousDetails> {
    return this.details(id).pipe(
      catchError((e: unknown) =>
        isApiError(e) && e.status >= 500 ? this.get(id).pipe(switchMap(() => throwError(() => e))) : throwError(() => e),
      ),
    );
  }
  byPatient(patientId: number): Observable<RendezVous[]> { return this.http.get<RendezVous[]>(`${this.rdv}/patient/${patientId}`); }
  byDoctor(doctorId: number): Observable<RendezVous[]> { return this.http.get<RendezVous[]>(`${this.rdv}/medecin/${doctorId}`); }

  create(body: RendezVousRequest): Observable<RendezVous> { return this.http.post<RendezVous>(this.rdv, body); }
  update(id: string, body: RendezVousRequest): Observable<RendezVous> { return this.http.put<RendezVous>(`${this.rdv}/${id}`, body); }
  cancel(id: string): Observable<RendezVous> { return this.http.patch<RendezVous>(`${this.rdv}/${id}/annuler`, {}); }
  confirm(id: string): Observable<RendezVous> { return this.http.patch<RendezVous>(`${this.rdv}/${id}/confirmer`, {}); }
  delete(id: string): Observable<void> { return this.http.delete<void>(`${this.rdv}/${id}`); }

  createConsultation(body: ConsultationRequest): Observable<Consultation> { return this.http.post<Consultation>(this.consultations, body); }
  updateConsultation(id: string, body: ConsultationRequest): Observable<Consultation> {
    return this.http.put<Consultation>(`${this.consultations}/${id}`, body);
  }
}
