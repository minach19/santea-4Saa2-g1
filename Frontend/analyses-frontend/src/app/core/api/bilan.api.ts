import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface LigneBilan {
  analyse: string;
  unite: string;
  nombre: number;
  minimum: number;
  maximum: number;
  moyenne: number;
  derniereValeur: number;
  /** AAAA-MM-JJ */
  derniereDate: string;
  /** Écart avec le résultat précédent ; null s'il n'y a qu'un résultat. */
  variation: number | null;
}

export interface Bilan {
  id: number;
  statut: 'EN_ATTENTE' | 'TERMINE' | 'ECHEC';
  dateDemande: string;
  dateFin: string | null;
  lignes: LigneBilan[];
}

/** Bilans du patient connecté : la demande part dans une file RabbitMQ, analyse-service la calcule en arrière-plan. */
@Injectable({ providedIn: 'root' })
export class BilanApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/bilans';

  /** 202 : demande enregistrée, à relire avec `get`. */
  request(): Observable<Bilan> { return this.http.post<Bilan>(this.base, null); }
  list(): Observable<Bilan[]> { return this.http.get<Bilan[]>(this.base); }
  get(id: number): Observable<Bilan> { return this.http.get<Bilan>(`${this.base}/${id}`); }
}
