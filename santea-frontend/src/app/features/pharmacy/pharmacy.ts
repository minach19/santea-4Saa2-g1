import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { API_URL } from '../../core/services/api-url';
import { finalize, retry, timeout } from 'rxjs';
import { NotificationBell } from '../../shared/notification-bell/notification-bell';

interface Produit { id: string; nom: string; categorie: string; description: string; laboratoire: string; formePharmaceutique: string; dosage: string; prixReference: number; ordonnanceObligatoire: boolean; dci?: string; rxcui?: string; }
interface Stock { id: string; produitId: string; pharmacyId: string; quantiteDisponible: number; prixVente: number; statutDisponibilite: string; }
interface Detail { produit: Produit; stocks: Stock[]; }
interface Rappel { produitId: string; nomProduit: string; substanceActive: string; recallNumber: string; status: string; classification: string; descriptionProduit: string; motif: string; dateRapport: string; entreprise: string; avertissement: string; }
interface ScanOrdonnance { texteExtrait: string; correspondances: { produit: Produit; stocksDisponibles: Stock[] }[]; confirmationRequise: string; }
interface PharmacieProche { pharmacyId: string; stockId: string; quantiteDisponible: number; latitude: number; longitude: number; distanceMetres: number; dureeSecondes: number | null; calcul: string; }
export type StatutReservation = 'EN_ATTENTE' | 'CONFIRMEE' | 'REFUSEE' | 'RETIREE' | 'ANNULEE';
export interface Reservation { id: string; patientId: string; produitId: string; stockId: string; pharmacyId: string; quantite: number; statut: StatutReservation; motifRefus?: string; dateDemande: string; dateTraitement?: string; }

const LIBELLES_STATUT: Record<StatutReservation, string> = {
  EN_ATTENTE: 'En attente', CONFIRMEE: 'Confirmée', REFUSEE: 'Refusée', RETIREE: 'Retirée', ANNULEE: 'Annulée',
};
const LIBELLES_MOTIF: Record<string, string> = {
  STOCK_INSUFFISANT: 'stock insuffisant', STOCK_INDISPONIBLE: 'produit indisponible dans cette pharmacie', STOCK_INTROUVABLE: 'produit introuvable',
};

@Component({ selector: 'app-pharmacy', standalone: true, imports: [CommonModule, FormsModule, MatIconModule, RouterLink, NotificationBell], templateUrl: './pharmacy.html', styleUrl: './pharmacy.scss' })
export class PharmacyPage implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  gestion = this.route.snapshot.data['gestion'] === true;
  formulaire = this.route.snapshot.data['formulaire'] === true;
  chargementProduit = false;
  erreurChargementProduit = false;
  produits: Produit[] = [];
  detail: Detail | null = null;
  nom = ''; categorie = ''; erreur = ''; message = ''; chargement = false;
  produit: Produit = this.nouveauProduit();
  stock = { pharmacyId: '', quantiteDisponible: 0, prixVente: 0 };
  /** Quantite a reserver, par stock (patient). */
  quantitesReservation: Record<string, number> = {};
  reservations: Reservation[] = [];
  chargementReservations = false;
  /** Pharmacie dont le pharmacien consulte les reservations. */
  pharmacieReservations = '';
  rappels: Rappel[] = [];
  chargementRappels = false;
  pharmacyIdCoordonnees = '';
  latitudeCoordonnees = 0;
  longitudeCoordonnees = 0;
  fichierOrdonnance: File | null = null;
  scanOrdonnance: ScanOrdonnance | null = null;
  chargementOcr = false;
  pharmaciesProches: PharmacieProche[] = [];
  chargementProximite = false;
  /** Noms des produits deja charges, pour afficher les reservations. */
  private nomsProduits = new Map<string, string>();
  /** Delai avant de relire les reservations (traitement asynchrone par RabbitMQ). */
  static delaiRafraichissement = 2500;

  nouveauProduit(): Produit { return { id: '', nom: '', categorie: '', description: '', laboratoire: '', formePharmaceutique: '', dosage: '', prixReference: 0, ordonnanceObligatoire: false }; }
  ngOnInit(): void {
    if (!this.formulaire) { this.rechercher(); if (!this.gestion) this.chargerMesReservations(); return; }
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.chargementProduit = true;
    this.http.get<Produit>(`${API_URL}/produits/${encodeURIComponent(id)}`).pipe(timeout(15000), finalize(() => { this.chargementProduit = false; this.cdr.markForCheck(); })).subscribe({ next: p => this.produit = p, error: () => { this.erreurChargementProduit = true; this.erreur = 'Impossible de charger ce produit. Retournez au catalogue et réessayez.'; } });
  }
  /** Lecture du catalogue : deux nouvelles tentatives si un service vient de (re)demarrer. */
  rechercher(): void {
    this.chargement = true; this.erreur = '';
    let params = new HttpParams();
    if (this.nom.trim()) params = params.set('nom', this.nom.trim());
    else if (this.categorie.trim()) params = params.set('categorie', this.categorie.trim());
    this.http.get<Produit[]>(`${API_URL}/produits`, { params }).pipe(timeout(15000), retry({ count: 2, delay: 1500 }), finalize(() => { this.chargement = false; this.cdr.markForCheck(); })).subscribe({ next: p => { this.produits = p; p.forEach(x => this.nomsProduits.set(x.id, x.nom)); this.cdr.markForCheck(); }, error: () => { this.erreur = 'Impossible de charger les produits. Vérifiez la connexion aux services puis réessayez.'; this.cdr.markForCheck(); } });
  }
  selectionner(p: Produit): void { this.detail = null; this.http.get<Detail>(`${API_URL}/produits/${p.id}/stocks`).pipe(timeout(15000), finalize(() => this.cdr.markForCheck())).subscribe({ next: d => this.detail = d, error: () => this.erreur = 'Impossible de charger les stocks.' }); }
  normaliserRxNorm(p: Produit): void {
    this.http.post<{ trouve: boolean; rxcui: string | null; dci: string | null; substancesActives: string[]; saisieManuelleRequise: boolean }>(`${API_URL}/produits/${encodeURIComponent(p.id)}/normalisation-rxnorm`, {}).pipe(timeout(15000), finalize(() => this.cdr.markForCheck())).subscribe({
      next: r => { if (!r.trouve) { this.message = `RxNorm n'a pas trouvé ${p.nom}. Renseignez DCI et RxCUI dans le formulaire produit.`; return; } p.dci = r.dci ?? undefined; p.rxcui = r.rxcui ?? undefined; if (this.detail?.produit.id === p.id) this.detail.produit = { ...p }; this.message = `Produit normalisé : ${p.dci} (RxCUI ${p.rxcui}).`; this.erreur = ''; },
      error: () => this.erreur = 'La normalisation RxNorm a échoué. Réessayez plus tard.',
    });
  }
  chargerRappels(): void {
    this.chargementRappels = true; this.erreur = '';
    this.http.get<Rappel[]>(`${API_URL}/alertes/rappels`).pipe(timeout(20000), finalize(() => { this.chargementRappels = false; this.cdr.markForCheck(); })).subscribe({ next: r => this.rappels = r, error: () => this.erreur = 'Impossible de charger les rappels openFDA.' });
  }
  choisirOrdonnance(event: Event): void { this.fichierOrdonnance = (event.target as HTMLInputElement).files?.[0] ?? null; this.scanOrdonnance = null; }
  dureeLibelle(secondes: number | null): string { return secondes === null ? 'Durée indisponible' : `${Math.round(secondes / 60)} min`; }
  scannerOrdonnance(): void {
    if (!this.fichierOrdonnance) { this.erreur = 'Choisissez une ordonnance imprimée.'; return; }
    if (this.fichierOrdonnance.size > 1_048_576) { this.erreur = 'Le fichier doit faire 1 Mo maximum.'; return; }
    const body = new FormData(); body.append('file', this.fichierOrdonnance);
    this.chargementOcr = true;
    this.http.post<ScanOrdonnance>(`${API_URL}/ordonnances/scan`, body).pipe(timeout(45000), finalize(() => { this.chargementOcr = false; this.cdr.markForCheck(); })).subscribe({ next: r => { this.scanOrdonnance = r; this.erreur = ''; }, error: () => this.erreur = 'Le scan OCR a échoué. Vérifiez le fichier et la clé OCR_API_KEY.' });
  }
  enregistrerCoordonnees(): void {
    this.http.put(`${API_URL}/pharmacies/coordonnees`, { pharmacyId: this.pharmacyIdCoordonnees, latitude: this.latitudeCoordonnees, longitude: this.longitudeCoordonnees }).pipe(timeout(15000)).subscribe({ next: () => { this.message = 'Coordonnées de la pharmacie enregistrées.'; this.erreur = ''; }, error: () => this.erreur = 'Enregistrement des coordonnées impossible.' });
  }
  chercherPharmaciesProches(): void {
    if (!this.detail) return;
    if (!navigator.geolocation) { this.erreur = 'La géolocalisation du navigateur est indisponible.'; return; }
    this.chargementProximite = true; this.erreur = '';
    navigator.geolocation.getCurrentPosition(position => {
      const params = new HttpParams().set('produitId', this.detail!.produit.id).set('latitude', position.coords.latitude).set('longitude', position.coords.longitude);
      this.http.get<PharmacieProche[]>(`${API_URL}/pharmacies/proches`, { params }).pipe(timeout(20000), finalize(() => { this.chargementProximite = false; this.cdr.markForCheck(); })).subscribe({ next: r => this.pharmaciesProches = r, error: () => this.erreur = 'Impossible de rechercher les pharmacies proches.' });
    }, () => { this.chargementProximite = false; this.erreur = 'Autorisez la géolocalisation pour chercher les pharmacies proches.'; this.cdr.markForCheck(); }, { enableHighAccuracy: false, timeout: 10000 });
  }
  editer(p: Produit): void { void this.router.navigate(['/pharmacy', p.id, 'edit']); }
  enregistrer(): void {
    const { id, ...body } = this.produit;
    const req = id ? this.http.put(`${API_URL}/produits/${id}`, body) : this.http.post(`${API_URL}/produits`, body);
    req.pipe(timeout(15000), finalize(() => this.cdr.markForCheck())).subscribe({ next: () => { void this.router.navigate(['/pharmacy']); }, error: () => this.erreur = 'Enregistrement impossible. Vérifiez vos droits et les données.' });
  }
  supprimerProduit(p: Produit): void { if (confirm('Supprimer ce produit et tous ses stocks ?')) this.http.delete(`${API_URL}/produits/${p.id}`).pipe(timeout(15000), finalize(() => this.cdr.markForCheck())).subscribe({ next: () => { this.detail = null; this.rechercher(); }, error: () => this.erreur = 'Suppression impossible.' }); }
  ajouterStock(): void {
    if (!this.detail) return;
    const produit = this.detail.produit;
    this.http.post(`${API_URL}/stocks`, { ...this.stock, produitId: produit.id }).pipe(timeout(15000), finalize(() => this.cdr.markForCheck())).subscribe({ next: () => { this.message = 'Stock ajouté.'; this.erreur = ''; this.selectionner(produit); }, error: () => this.erreur = 'Ajout impossible : vérifiez les valeurs et les doublons.' });
  }
  modifierStock(s: Stock): void {
    if (!this.detail) return;
    const p = this.detail.produit;
    this.http.patch(`${API_URL}/stocks/${s.id}/quantite`, { quantiteDisponible: s.quantiteDisponible }).pipe(timeout(15000), finalize(() => this.cdr.markForCheck())).subscribe({ next: () => this.http.patch(`${API_URL}/stocks/${s.id}/prix`, { prixVente: s.prixVente }).pipe(timeout(15000), finalize(() => this.cdr.markForCheck())).subscribe({ next: () => { this.message = 'Stock mis à jour.'; this.selectionner(p); }, error: () => { this.erreur = 'Quantité enregistrée, mais échec de la mise à jour du prix.'; this.selectionner(p); } }), error: () => this.erreur = 'Mise à jour de la quantité impossible.' });
  }
  supprimerStock(s: Stock): void { if (this.detail && confirm('Supprimer ce stock ?')) { const p = this.detail.produit; this.http.delete(`${API_URL}/stocks/${s.id}`).pipe(timeout(15000), finalize(() => this.cdr.markForCheck())).subscribe({ next: () => this.selectionner(p), error: () => this.erreur = 'Suppression du stock impossible.' }); } }
  // ---------- Reservations ----------
  libelleStatut(s: StatutReservation): string { return LIBELLES_STATUT[s] ?? s; }
  libelleMotif(m?: string): string { return m ? (LIBELLES_MOTIF[m] ?? m) : ''; }
  nomProduit(id: string): string { return this.nomsProduits.get(id) ?? 'Produit ' + id; }
  annulable(r: Reservation): boolean { return r.statut === 'EN_ATTENTE' || r.statut === 'CONFIRMEE'; }
  quantiteReservation(s: Stock): number { return this.quantitesReservation[s.id] ?? 1; }

  reserver(s: Stock): void {
    const quantite = Math.trunc(Number(this.quantiteReservation(s)));
    if (!(quantite >= 1 && quantite <= 10)) { this.erreur = 'Choisissez une quantité entre 1 et 10.'; return; }
    if (this.detail) this.nomsProduits.set(this.detail.produit.id, this.detail.produit.nom);
    this.http.post<Reservation>(`${API_URL}/reservations`, { stockId: s.id, quantite }).pipe(timeout(15000), finalize(() => this.cdr.markForCheck())).subscribe({
      next: () => {
        this.erreur = '';
        this.message = 'Demande de réservation envoyée. Vous serez notifié dès que la pharmacie l’aura confirmée.';
        this.chargerMesReservations();
        // Le stock est reserve de facon asynchrone : relire le resultat et la quantite disponible
        setTimeout(() => { this.chargerMesReservations(); if (this.detail) this.selectionner(this.detail.produit); }, PharmacyPage.delaiRafraichissement);
      },
      error: (e: HttpErrorResponse) => this.erreur = e.status === 403 ? 'Seul un patient connecté peut réserver.'
        : e.status === 409 ? 'Ce produit n’est pas disponible à la réservation dans cette pharmacie.'
        : 'Réservation impossible. Réessayez plus tard.',
    });
  }

  chargerMesReservations(): void {
    this.chargementReservations = true;
    this.http.get<Reservation[]>(`${API_URL}/reservations/mes-reservations`).pipe(timeout(15000), finalize(() => { this.chargementReservations = false; this.cdr.markForCheck(); })).subscribe({
      next: r => this.reservations = r,
      error: () => this.erreur = 'Impossible de charger vos réservations.',
    });
  }

  annulerReservation(r: Reservation): void {
    this.http.patch<Reservation>(`${API_URL}/reservations/${r.id}/annuler`, {}).pipe(timeout(15000), finalize(() => this.cdr.markForCheck())).subscribe({
      // Le stock est rendu : relire aussi la quantite disponible du produit affiche
      next: () => { this.message = 'Réservation annulée.'; this.chargerMesReservations(); if (this.detail) this.selectionner(this.detail.produit); },
      error: () => this.erreur = 'Annulation impossible : la réservation a peut-être déjà été traitée.',
    });
  }

  chargerReservationsPharmacie(): void {
    const id = this.pharmacieReservations.trim();
    if (!id) { this.erreur = 'Indiquez l’identifiant de la pharmacie.'; return; }
    this.chargementReservations = true;
    this.http.get<Reservation[]>(`${API_URL}/reservations/pharmacie/${encodeURIComponent(id)}`).pipe(timeout(15000), finalize(() => { this.chargementReservations = false; this.cdr.markForCheck(); })).subscribe({
      next: r => { this.reservations = r; this.erreur = ''; },
      error: () => this.erreur = 'Impossible de charger les réservations de cette pharmacie.',
    });
  }

  marquerRetiree(r: Reservation): void {
    this.http.patch<Reservation>(`${API_URL}/reservations/${r.id}/retiree`, {}).pipe(timeout(15000), finalize(() => this.cdr.markForCheck())).subscribe({
      next: () => { this.message = 'Réservation marquée comme retirée.'; this.chargerReservationsPharmacie(); },
      error: () => this.erreur = 'Seule une réservation confirmée peut être marquée comme retirée.',
    });
  }

  deconnexion(): void { void this.auth.logout(); }
}
