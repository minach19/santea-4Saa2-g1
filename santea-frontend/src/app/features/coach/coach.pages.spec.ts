import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from '../../app.routes';
import { API_URL } from '../../core/services/api-url';
import { AuthService } from '../../core/services/auth.service';
import { UserService } from '../../core/services/user.service';
import { of } from 'rxjs';

const UTILISATEURS = {
  PATIENT: [{ id: 7, nom: 'Élan', prenom: 'Zoé', role: 'PATIENT', statut: 'ACTIF' }],
  COACH: [{ id: 4, nom: 'Coach', prenom: 'Sami', role: 'COACH', statut: 'ACTIF' }],
};

/**
 * Pages de l'espace Coach avec les vraies routes (et gardes) du groupe ; aucun serveur.
 * Session Keycloak et profil User Service simulés : un coach connecté par défaut.
 */
describe('Espace Coach : routes et formulaire', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let connecte: boolean;
  let role: string;

  beforeEach(async () => {
    connecte = true;
    role = 'COACH';
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            init: async () => connecte,
            isAuthenticated: () => connecte,
            logout: async () => undefined,
          },
        },
        {
          provide: UserService,
          useValue: { getMe: () => of({ id: 4, nom: 'Coach', prenom: 'Sami', email: 'x', role }) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    // La cloche de notifications de l'en-tête interroge le Communication Service : réponse neutre
    http.match((r) => r.url.includes('/api/notifications')).forEach((r) => r.flush({ nombre: 0 }));
    http.verify();
  });

  const page = () => harness.routeNativeElement as HTMLElement;
  const listes = (echec = false) => {
    for (const role of ['PATIENT', 'COACH'] as const) {
      const req = http.expectOne(`${API_URL}/users?role=${role}`);
      if (echec) req.flush(null, { status: 404, statusText: 'Not Found' });
      else req.flush(UTILISATEURS[role]);
    }
  };
  const choisir = (id: string, valeur: string) => {
    const champ = page().querySelector<HTMLInputElement | HTMLSelectElement>('#' + id)!;
    champ.value = valeur;
    champ.dispatchEvent(new Event(champ.tagName === 'SELECT' ? 'change' : 'input'));
  };
  const remplir = () => {
    choisir('titre', 'TEST');
    choisir('objectifSportif', 'Endurance');
    choisir('niveau', 'DEBUTANT');
    choisir('dateDebut', '2026-12-01');
    choisir('dureeSemaines', '4');
  };

  it('/coach mène à la liste des programmes', async () => {
    await harness.navigateByUrl('/coach');
    expect(TestBed.inject(Router).url).toBe('/coach/programmes');
    http.expectOne(`${API_URL}/coaching/programmes`).flush([]);
    harness.detectChanges();
    expect(document.title).toContain('Programmes sportifs');
    const lien = page().querySelector('a[href="/coach/programmes/nouveau"]');
    expect(lien).toBeTruthy();
  });

  it('création : listes patient et coach, envoi des identifiants', async () => {
    await harness.navigateByUrl('/coach/programmes/nouveau');
    listes();
    harness.detectChanges();
    const options = [...page().querySelectorAll('#patientId option')].map((o) => o.textContent?.trim());
    expect(options).toEqual(['Choisir un patient', 'Zoé Élan (n° 7)']);
    remplir();
    choisir('patientId', '7');
    choisir('coachId', '4');
    page().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    const req = http.expectOne(`${API_URL}/coaching/programmes`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({ patientId: 7, coachId: 4, titre: 'TEST' });
    req.flush({ ...req.request.body, id: 66, statut: 'EN_PREPARATION' });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/coach/programmes/66');
    http.match(() => true).forEach((r) => r.flush(null));
  });

  it('validations conservées : rien n’est envoyé si le formulaire est vide', async () => {
    await harness.navigateByUrl('/coach/programmes/nouveau');
    listes();
    harness.detectChanges();
    page().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    harness.detectChanges();
    expect(page().textContent).toContain('Ce champ est obligatoire.');
    http.expectNone(`${API_URL}/coaching/programmes`);
  });

  it('liste indisponible : message et saisie manuelle de l’identifiant', async () => {
    await harness.navigateByUrl('/coach/programmes/nouveau');
    listes(true);
    harness.detectChanges();
    expect(page().querySelector('#patientId')?.tagName).toBe('INPUT');
    expect(page().textContent).toContain('n’est pas accessible par la passerelle');
  });

  it('modification : valeurs du programme présélectionnées', async () => {
    await harness.navigateByUrl('/coach/programmes/66/modifier');
    listes();
    http.expectOne(`${API_URL}/coaching/programmes/66`).flush({
      id: 66,
      patientId: 7,
      coachId: 4,
      titre: 'TEST',
      description: null,
      objectifSportif: 'x',
      niveau: 'DEBUTANT',
      dateDebut: '2026-12-01',
      dateFin: null,
      dureeSemaines: 4,
      statut: 'EN_COURS',
    });
    harness.detectChanges();
    await harness.fixture.whenStable();
    expect(page().querySelector<HTMLSelectElement>('#patientId')!.value).toBe('7');
    expect(page().querySelector<HTMLSelectElement>('#coachId')!.value).toBe('4');
  });

  it('sans session : /coach mène à la page de connexion, sans appel API', async () => {
    connecte = false;
    await harness.navigateByUrl('/coach/programmes');
    expect(TestBed.inject(Router).url).toBe('/login');
    http.expectNone(`${API_URL}/coaching/programmes`);
  });

  it('un patient connecté est renvoyé vers son espace', async () => {
    role = 'PATIENT';
    await harness.navigateByUrl('/coach/programmes/nouveau');
    expect(TestBed.inject(Router).url).toBe('/patient/dashboard');
    http.expectNone(`${API_URL}/users?role=PATIENT`);
    http.match(() => true).forEach((r) => r.flush(null));
  });

  it('les espaces du groupe restent déclarés', () => {
    const chemins = routes.map((r) => r.path);
    for (const c of ['', 'login', 'patient', 'doctor', 'nutritionist', 'coach', '**']) {
      expect(chemins).toContain(c);
    }
    expect(chemins.indexOf('coach')).toBeLessThan(chemins.indexOf('**'));
  });
});
