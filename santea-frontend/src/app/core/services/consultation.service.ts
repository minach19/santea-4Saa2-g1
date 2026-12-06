
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Consultation {
  id: string;
  rendezVousId: string;
  diagnostic: string;
  observations: string;
  recommandations: string;
  dateConsultation: string;
  duree: number;
}

@Injectable({
  providedIn: 'root'
})
export class ConsultationService {

  private http = inject(HttpClient);

  private apiUrl = 'http://localhost:8089/api/consultations';

  // Récupérer les consultations d'un médecin
  getByDoctor(doctorId: string | number): Observable<Consultation[]> {
    return this.http.get<Consultation[]>(
      `${this.apiUrl}/medecin/${doctorId}`
    );
  }
}
