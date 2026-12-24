import { HttpClient, HttpHeaders } from '@angular/common/http';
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

/**
 * pharmacy-service de l'équipe : produits et stocks. Les écritures attendent un en-tête `X-User-Id` ;
 * le service reconnaît un pharmacien aux identifiants « pharm… ».
 */
@Injectable({ providedIn: 'root' })
export class StockApi {
  private readonly http = inject(HttpClient);
  private readonly produits = '/api/produits';
  private readonly stocks = '/api/stocks';

  list(): Observable<Produit[]> { return this.http.get<Produit[]>(this.produits); }
  stocksOf(id: string): Observable<Stock[]> { return this.http.get<{ stocks: Stock[] }>(`${this.produits}/${id}/stocks`).pipe(map((r) => r.stocks)); }

  create(body: ProduitRequest, me: number): Observable<Produit> { return this.http.post<Produit>(this.produits, body, this.as(me)); }
  update(id: string, body: ProduitRequest, me: number): Observable<Produit> { return this.http.put<Produit>(`${this.produits}/${id}`, body, this.as(me)); }
  delete(id: string, me: number): Observable<void> { return this.http.delete<void>(`${this.produits}/${id}`, this.as(me)); }

  addStock(body: StockRequest, me: number): Observable<Stock> { return this.http.post<Stock>(this.stocks, body, this.as(me)); }
  setQuantity(id: string, quantiteDisponible: number, me: number): Observable<Stock> { return this.http.patch<Stock>(`${this.stocks}/${id}/quantite`, { quantiteDisponible }, this.as(me)); }
  setPrice(id: string, prixVente: number, me: number): Observable<Stock> { return this.http.patch<Stock>(`${this.stocks}/${id}/prix`, { prixVente }, this.as(me)); }
  deleteStock(id: string, me: number): Observable<void> { return this.http.delete<void>(`${this.stocks}/${id}`, this.as(me)); }

  private as(me: number) { return { headers: new HttpHeaders({ 'X-User-Id': `pharm-${me}` }) }; }
}
