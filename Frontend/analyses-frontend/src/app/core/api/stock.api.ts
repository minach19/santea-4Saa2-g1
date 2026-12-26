import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

export type StatutDisponibilite = 'DISPONIBLE' | 'STOCK_FAIBLE' | 'RUPTURE';

export interface ProduitRequest {
  nom: string;
  description: string | null;
  categorie: string;
  laboratoire: string | null;
  formePharmaceutique: string | null;
  dosage: string | null;
  /** Substance active et son code RxNorm (saisis ou trouvés automatiquement). */
  dci: string | null;
  rxcui: string | null;
  prixReference: number;
  ordonnanceObligatoire: boolean;
}

export interface Produit extends ProduitRequest {
  id: string;
}

export interface StockRequest {
  produitId: string;
  pharmacyId: string;
  quantiteDisponible: number;
  prixVente: number;
}

export interface Stock extends StockRequest {
  id: string;
  dateMiseAJour: string | null;
  statutDisponibilite: StatutDisponibilite;
}

export type StatutReservation = 'EN_ATTENTE' | 'CONFIRMEE' | 'REFUSEE' | 'RETIREE' | 'ANNULEE';

export interface Reservation {
  id: string;
  patientId: string;
  produitId: string;
  stockId: string;
  pharmacyId: string;
  quantite: number;
  statut: StatutReservation;
  motifRefus: string | null;
  dateDemande: string;
  dateTraitement: string | null;
}

export interface PharmacieProche {
  pharmacyId: string;
  stockId: string;
  quantiteDisponible: number;
  latitude: number;
  longitude: number;
  distanceMetres: number;
  dureeSecondes: number | null;
  calcul: string;
}

export interface Rappel {
  produitId: string;
  nomProduit: string;
  substanceActive: string;
  recallNumber: string;
  status: string;
  classification: string;
  descriptionProduit: string;
  motif: string;
  dateRapport: string;
  entreprise: string;
  avertissement: string;
}

export interface ScanOrdonnance {
  texteExtrait: string;
  correspondances: { produit: Produit; stocksDisponibles: Stock[] }[];
  confirmationRequise: string;
}

export interface NormalisationRxNorm {
  trouve: boolean;
  rxcui: string | null;
  dci: string | null;
  substancesActives: string[];
  saisieManuelleRequise: boolean;
}

/**
 * pharmacy-stock-service (équipe pharmacie) : produits, stocks, réservations et outils du pharmacien.
 * Le service reconnaît la personne grâce à son jeton : écritures réservées au pharmacien, réservations au patient.
 */
@Injectable({ providedIn: 'root' })
export class StockApi {
  private readonly http = inject(HttpClient);
  private readonly produits = '/api/produits';
  private readonly stocks = '/api/stocks';
  private readonly reservations = '/api/reservations';

  list(): Observable<Produit[]> { return this.http.get<Produit[]>(this.produits); }
  stocksOf(id: string): Observable<Stock[]> { return this.http.get<{ stocks: Stock[] }>(`${this.produits}/${id}/stocks`).pipe(map((r) => r.stocks)); }

  create(body: ProduitRequest): Observable<Produit> { return this.http.post<Produit>(this.produits, body); }
  update(id: string, body: ProduitRequest): Observable<Produit> { return this.http.put<Produit>(`${this.produits}/${id}`, body); }
  delete(id: string): Observable<void> { return this.http.delete<void>(`${this.produits}/${id}`); }
  normaliser(id: string): Observable<NormalisationRxNorm> { return this.http.post<NormalisationRxNorm>(`${this.produits}/${id}/normalisation-rxnorm`, {}); }

  addStock(body: StockRequest): Observable<Stock> { return this.http.post<Stock>(this.stocks, body); }
  setQuantity(id: string, quantiteDisponible: number): Observable<Stock> { return this.http.patch<Stock>(`${this.stocks}/${id}/quantite`, { quantiteDisponible }); }
  setPrice(id: string, prixVente: number): Observable<Stock> { return this.http.patch<Stock>(`${this.stocks}/${id}/prix`, { prixVente }); }
  deleteStock(id: string): Observable<void> { return this.http.delete<void>(`${this.stocks}/${id}`); }

  /** La demande est acceptée tout de suite ; le stock est réservé juste après (statut EN_ATTENTE puis CONFIRMEE ou REFUSEE). */
  reserver(stockId: string, quantite: number): Observable<Reservation> { return this.http.post<Reservation>(this.reservations, { stockId, quantite }); }
  mesReservations(): Observable<Reservation[]> { return this.http.get<Reservation[]>(`${this.reservations}/mes-reservations`); }
  annuler(id: string): Observable<Reservation> { return this.http.patch<Reservation>(`${this.reservations}/${id}/annuler`, {}); }
  reservationsDe(pharmacyId: string): Observable<Reservation[]> { return this.http.get<Reservation[]>(`${this.reservations}/pharmacie/${encodeURIComponent(pharmacyId)}`); }
  retiree(id: string): Observable<Reservation> { return this.http.patch<Reservation>(`${this.reservations}/${id}/retiree`, {}); }

  proches(produitId: string, latitude: number, longitude: number): Observable<PharmacieProche[]> {
    return this.http.get<PharmacieProche[]>('/api/pharmacies/proches', { params: { produitId, latitude, longitude } });
  }
  coordonnees(pharmacyId: string, latitude: number, longitude: number): Observable<unknown> {
    return this.http.put('/api/pharmacies/coordonnees', { pharmacyId, latitude, longitude });
  }
  rappels(): Observable<Rappel[]> { return this.http.get<Rappel[]>('/api/alertes/rappels'); }
  scanner(file: File): Observable<ScanOrdonnance> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<ScanOrdonnance>('/api/ordonnances/scan', body);
  }
}

/** « 12 » -> « Pharmacie n° 12 » ; un identifiant déjà parlant est gardé tel quel. */
export function pharmacyLabel(id: string): string {
  return /^\d+$/.test(id) ? `Pharmacie n° ${id}` : id;
}
