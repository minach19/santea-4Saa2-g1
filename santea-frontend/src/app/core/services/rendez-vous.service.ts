
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from './api-url';

export interface RendezVous {
  id?: string;
  googleCalendarEventId?: string;
  googleCalendarSyncFailed?: boolean;
  patientId: string;
  doctorId?: string;
  nutritionistId?: string;
  dateRendezVous: string;
  heureDebut: string;
  motif: string;
  status: string;
}

@Injectable({
  providedIn: 'root'
})
export class RendezVousService {

  private http = inject(HttpClient);

  private readonly apiUrl = `${API_URL}/rendezvous`;

  // Récupérer tous les rendez-vous
  getAll(): Observable<RendezVous[]> {
    return this.http.get<RendezVous[]>(this.apiUrl);
  }

  // Récupérer les rendez-vous d'un patient
  getByPatient(patientId: string | number): Observable<RendezVous[]> {
    return this.http.get<RendezVous[]>(
      `${this.apiUrl}/patient/${patientId}`
    );
  }

  // Récupérer les rendez-vous d'un médecin
  getByDoctor(doctorId: string | number): Observable<RendezVous[]> {
    return this.http.get<RendezVous[]>(
      `${this.apiUrl}/medecin/${doctorId}`
    );
  }

  // Récupérer les rendez-vous d'un nutritionniste
  getByNutritionist(
    nutritionistId: string | number
  ): Observable<RendezVous[]> {
    return this.http.get<RendezVous[]>(
      `${this.apiUrl}/nutritionniste/${nutritionistId}`
    );
  }

  // Créer un rendez-vous
  create(rendezVous: RendezVous): Observable<RendezVous> {
    return this.http.post<RendezVous>(
      this.apiUrl,
      rendezVous
    );
  }

  // Récupérer les détails d'un rendez-vous
  getDetails(id: string): Observable<any> {
    return this.http.get<any>(
      `${this.apiUrl}/${id}/details`
    );
  }

  // Modifier un rendez-vous
  update(
    id: string,
    rendezVous: RendezVous
  ): Observable<RendezVous> {
    return this.http.put<RendezVous>(
      `${this.apiUrl}/${id}`,
      rendezVous
    );
  }

  // Supprimer un rendez-vous
  delete(id: string): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${id}`
    );
  }

  // Annuler un rendez-vous
  cancel(id: string): Observable<RendezVous> {
    return this.http.patch<RendezVous>(
      `${this.apiUrl}/${id}/annuler`,
      {}
    );
  }

  // Confirmer un rendez-vous
  confirm(id: string): Observable<RendezVous> {
    return this.http.patch<RendezVous>(
      `${this.apiUrl}/${id}/confirmer`,
      {}
    );
  }
}
