import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';

import { PharmacyPage, Reservation } from './pharmacy';
import { AuthService } from '../../core/services/auth.service';
import { API_URL } from '../../core/services/api-url';
import { NotificationBell } from '../../shared/notification-bell/notification-bell';

const produit = { id: 'p1', nom: 'Paracetamol 500', categorie: 'Antalgique', description: '', laboratoire: '', formePharmaceutique: '', dosage: '500 mg', prixReference: 3, ordonnanceObligatoire: false };
const stock = { id: 's1', produitId: 'p1', pharmacyId: 'PH-1', quantiteDisponible: 20, prixVente: 3.5, statutDisponibilite: 'DISPONIBLE' };
const reservation = (statut: Reservation['statut'], motifRefus?: string): Reservation => ({
  id: 'r1', patientId: '1', produitId: 'p1', stockId: 's1', pharmacyId: 'PH-1', quantite: 2, statut, motifRefus, dateDemande: '2026-12-08T10:00:00',
});

describe('PharmacyPage - reservations', () => {
  let http: HttpTestingController;

  function configurer(gestion: boolean) {
    PharmacyPage.delaiRafraichissement = 3_600_000; // pas de relecture differee pendant le test
    NotificationBell.periode = 3_600_000;
    TestBed.configureTestingModule({
      imports: [PharmacyPage],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { gestion }, paramMap: { get: () => null } } } },
        { provide: AuthService, useValue: { logout: () => Promise.resolve() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PharmacyPage);
    fixture.detectChanges();
    http.expectOne(r => r.url === `${API_URL}/produits`).flush([produit]);
    // Espace pharmacien : la cloche de notifications demande le nombre de non-lues
    http.match(`${API_URL}/notifications/non-lues/nombre`).forEach(r => r.flush({ nombre: 0 }));
    return fixture;
  }

  afterEach(() => http.verify());

  it('patient : charge ses reservations et affiche le motif d’un refus', () => {
    const fixture = configurer(false);
    http.expectOne(`${API_URL}/reservations/mes-reservations`).flush([reservation('REFUSEE', 'STOCK_INSUFFISANT')]);
    fixture.detectChanges();

    const texte = fixture.nativeElement.querySelector('.reservations').textContent;
    expect(texte).toContain('Paracetamol 500');
    expect(texte).toContain('Refusée');
    expect(texte).toContain('stock insuffisant');
  });

  it('patient : reserve un stock puis relit ses reservations', () => {
    const fixture = configurer(false);
    http.expectOne(`${API_URL}/reservations/mes-reservations`).flush([]);
    const page = fixture.componentInstance;
    page.quantitesReservation['s1'] = 3;

    page.reserver(stock);

    const post = http.expectOne(`${API_URL}/reservations`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ stockId: 's1', quantite: 3 });
    post.flush(reservation('EN_ATTENTE'), { status: 202, statusText: 'Accepted' });
    http.expectOne(`${API_URL}/reservations/mes-reservations`).flush([reservation('EN_ATTENTE')]);
    expect(page.message).toContain('Demande de réservation envoyée');
  });

  it('patient : quantite hors limites refusee sans appel', () => {
    const fixture = configurer(false);
    http.expectOne(`${API_URL}/reservations/mes-reservations`).flush([]);
    const page = fixture.componentInstance;
    page.quantitesReservation['s1'] = 50;

    page.reserver(stock);

    http.expectNone(`${API_URL}/reservations`);
    expect(page.erreur).toContain('entre 1 et 10');
  });

  it('patient : annule une reservation confirmee', () => {
    const fixture = configurer(false);
    http.expectOne(`${API_URL}/reservations/mes-reservations`).flush([reservation('CONFIRMEE')]);
    fixture.componentInstance.annulerReservation(reservation('CONFIRMEE'));

    http.expectOne(`${API_URL}/reservations/r1/annuler`).flush(reservation('ANNULEE'));
    http.expectOne(`${API_URL}/reservations/mes-reservations`).flush([reservation('ANNULEE')]);
    expect(fixture.componentInstance.message).toBe('Réservation annulée.');
  });

  it('pharmacien : affiche les reservations d’une pharmacie et marque un retrait', () => {
    const fixture = configurer(true);
    const page = fixture.componentInstance;
    page.pharmacieReservations = 'PH-1';

    page.chargerReservationsPharmacie();
    http.expectOne(`${API_URL}/reservations/pharmacie/PH-1`).flush([reservation('CONFIRMEE')]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.reservations').textContent).toContain('Marquer retirée');

    page.marquerRetiree(reservation('CONFIRMEE'));
    http.expectOne(`${API_URL}/reservations/r1/retiree`).flush(reservation('RETIREE'));
    http.expectOne(`${API_URL}/reservations/pharmacie/PH-1`).flush([reservation('RETIREE')]);
    expect(page.message).toContain('retirée');
  });

  it('catalogue : nouvelle tentative si un service vient de démarrer (503 puis 200)', async () => {
    vi.useFakeTimers();
    try {
      PharmacyPage.delaiRafraichissement = 3_600_000;
      NotificationBell.periode = 3_600_000;
      TestBed.configureTestingModule({
        imports: [PharmacyPage],
        providers: [
          provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
          { provide: ActivatedRoute, useValue: { snapshot: { data: { gestion: true }, paramMap: { get: () => null } } } },
          { provide: AuthService, useValue: { logout: () => Promise.resolve() } },
        ],
      });
      http = TestBed.inject(HttpTestingController);
      const fixture = TestBed.createComponent(PharmacyPage);
      fixture.detectChanges();
      http.expectOne(r => r.url === `${API_URL}/produits`).flush(null, { status: 503, statusText: 'Service Unavailable' });
      await vi.advanceTimersByTimeAsync(1500);
      http.expectOne(r => r.url === `${API_URL}/produits`).flush([produit]);
      http.match(`${API_URL}/notifications/non-lues/nombre`).forEach(r => r.flush({ nombre: 0 }));

      expect(fixture.componentInstance.erreur).toBe('');
      expect(fixture.componentInstance.produits.length).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
