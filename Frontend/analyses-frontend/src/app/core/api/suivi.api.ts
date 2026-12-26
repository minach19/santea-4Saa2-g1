import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { User } from './user.models';

/** Patient avec ses soignants attitrés (champs propres au service utilisateur de l'équipe). */
export interface FichePatient extends User {
  medecinId: number | null;
  nutritionnisteId: number | null;
}

export type TypeSoignant = 'medecin' | 'nutritionniste';

/** Lien entre un patient, son médecin et son nutritionniste. L'association demande le rôle ADMIN. */
@Injectable({ providedIn: 'root' })
export class SuiviApi {
  private readonly http = inject(HttpClient);

  fiche(patientId: number): Observable<FichePatient> { return this.http.get<FichePatient>(`/api/users-equipe/${patientId}`); }
  associer(patientId: number, type: TypeSoignant, soignantId: number): Observable<FichePatient> {
    return this.http.patch<FichePatient>(`/api/users/${patientId}/${type}/${soignantId}`, {});
  }
  /** Patients du médecin ou du nutritionniste connecté. */
  mesPatients(): Observable<FichePatient[]> { return this.http.get<FichePatient[]>('/api/users/me/patients'); }
}
