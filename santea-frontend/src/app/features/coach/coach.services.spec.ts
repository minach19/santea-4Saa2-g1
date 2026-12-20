import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { API_URL } from '../../core/services/api-url';
import { CoachingError } from './coaching-error';
import { ProgrammeRequest } from './coaching.models';
import { CoachingService } from './coaching.service';
import { UtilisateursService } from './utilisateurs.service';

const PROGRAMME: ProgrammeRequest = {
  patientId: 7,
  coachId: 4,
  titre: 'TEST',
  objectifSportif: 'Endurance',
  niveau: 'DEBUTANT',
  dateDebut: '2026-12-01',
  dureeSemaines: 4,
};

describe('Services de l’espace Coach (sans serveur)', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('appelle Coaching par la Gateway du groupe (API_URL)', () => {
    const coaching = TestBed.inject(CoachingService);
    const appels: [() => unknown, string, string][] = [
      [() => coaching.listerProgrammes(), 'GET', '/coaching/programmes'],
      [() => coaching.listerProgrammes(7), 'GET', '/coaching/programmes?patientId=7'],
      [() => coaching.trouverProgramme(3), 'GET', '/coaching/programmes/3'],
      [() => coaching.detailsProgramme(3), 'GET', '/coaching/programmes/3/details'],
      [() => coaching.creerProgramme(PROGRAMME), 'POST', '/coaching/programmes'],
      [() => coaching.modifierProgramme(3, PROGRAMME), 'PUT', '/coaching/programmes/3'],
      [() => coaching.supprimerProgramme(3), 'DELETE', '/coaching/programmes/3'],
      [() => coaching.listerSeances(), 'GET', '/coaching/seances'],
      [() => coaching.modifierStatutSeance(5, 'REALISEE'), 'PATCH', '/coaching/seances/5/statut'],
      [() => coaching.supprimerSeance(5), 'DELETE', '/coaching/seances/5'],
    ];
    for (const [appel, methode, chemin] of appels) {
      (appel() as { subscribe: () => void }).subscribe();
      const req = http.expectOne(API_URL + chemin);
      expect(req.request.method).toBe(methode);
      req.flush(null);
    }
    expect(API_URL).toBe('http://localhost:8089/api');
  });

  it('transmet les erreurs de validation par champ', async () => {
    const promesse = firstValueFrom(TestBed.inject(CoachingService).creerProgramme(PROGRAMME));
    http.expectOne(`${API_URL}/coaching/programmes`).flush(
      { title: 'Utilisateur invalide', detail: 'refus', erreurs: { coachId: 'pas coach' } },
      { status: 400, statusText: 'Bad Request' },
    );
    const erreur = (await promesse.catch((e: unknown) => e)) as CoachingError;
    expect(erreur).toBeInstanceOf(CoachingError);
    expect(erreur.type).toBe('validation');
    expect(erreur.champs['coachId']).toBe('pas coach');
  });

  it('signale une Gateway injoignable', async () => {
    const promesse = firstValueFrom(TestBed.inject(CoachingService).listerProgrammes());
    http.expectOne(`${API_URL}/coaching/programmes`).error(new ProgressEvent('error'));
    const erreur = (await promesse.catch((e: unknown) => e)) as CoachingError;
    expect(erreur.type).toBe('reseau');
  });

  it('liste les patients actifs par la Gateway, triés, sans données personnelles', async () => {
    const promesse = firstValueFrom(TestBed.inject(UtilisateursService).lister('PATIENT'));
    const req = http.expectOne(`${API_URL}/users?role=PATIENT`);
    req.flush([
      { id: 7, nom: 'Élan', prenom: 'Zoé', role: 'PATIENT', statut: 'ACTIF', email: 'x@exemple.test' },
      { id: 1, nom: 'Ben Test', prenom: 'Ali', role: 'PATIENT', statut: 'ACTIF' },
      { id: 9, nom: 'Suspendu', prenom: 'Compte', role: 'PATIENT', statut: 'SUSPENDU' },
      { id: 4, nom: 'Coach', prenom: 'Intrus', role: 'COACH', statut: 'ACTIF' },
    ]);
    expect(await promesse).toEqual([
      { id: 1, nom: 'Ali Ben Test' },
      { id: 7, nom: 'Zoé Élan' },
    ]);
  });

  it.each([
    [401, 'authentification'],
    [404, 'passerelle'],
    [503, 'indisponible'],
    [0, 'joindre le serveur'],
  ])('message clair si la liste échoue (%s)', async (statut, texte) => {
    const promesse = firstValueFrom(TestBed.inject(UtilisateursService).lister('COACH'));
    const req = http.expectOne(`${API_URL}/users?role=COACH`);
    if (statut === 0) req.error(new ProgressEvent('error'));
    else req.flush(null, { status: statut, statusText: 'x' });
    const erreur = (await promesse.catch((e: unknown) => e)) as Error;
    expect(erreur.message).toContain(texte);
  });
});
