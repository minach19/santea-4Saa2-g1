import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface PharmacienSummary {
  id: number;
  nom: string;
  prenom: string;
  specialite: string | null;
}

export interface Pharmacy {
  id: number;
  pharmacienId: number | null;
  pharmacien: PharmacienSummary | null;
  nom: string;
  adresse: string;
  telephone: string | null;
  email: string | null;
  horaires: string | null;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
  imageName: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  stocks: number[];
}

export interface PharmacyRequest {
  pharmacienId: number | null;
  nom: string;
  adresse: string;
  telephone: string | null;
  email: string | null;
  horaires: string | null;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
  /** Conservés tels quels : une modification remplace toute la fiche. */
  imageName: string | null;
  stocks: number[];
}

/** pharmacy-service : toutes les opérations demandent le rôle ADMIN. */
@Injectable({ providedIn: 'root' })
export class PharmacyApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1/pharmacies';

  list(): Observable<Pharmacy[]> {
    return this.http.get<Pharmacy[]>(this.base);
  }
  create(body: PharmacyRequest): Observable<Pharmacy> { return this.http.post<Pharmacy>(this.base, body); }
  update(id: number, body: PharmacyRequest): Observable<Pharmacy> { return this.http.put<Pharmacy>(`${this.base}/${id}`, body); }
  delete(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`); }
}
