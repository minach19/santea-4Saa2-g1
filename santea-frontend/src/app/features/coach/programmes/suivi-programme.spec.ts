import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';

import { SuiviProgramme } from './suivi-programme';
import { CoachingService } from '../coaching.service';
import {
  AjustementIntensiteResponse,
  ChargeEntrainementResponse,
  StatistiquesProgrammeResponse,
} from '../coaching.models';
import { NotificationService } from '../shared/notification.service';

describe('SuiviProgramme', () => {
  const statistiques: StatistiquesProgrammeResponse = {
    programmeId: 66,
    totalSeances: 6,
    realisees: 1,
    manquees: 2,
    annulees: 0,
    aVenir: 3,
    tauxRealisation: 33,
    minutesRealisees: 45,
    minutesPrevues: 270,
    avancementTemps: 60,
    avancementReel: 17,
    etat: 'EN_RETARD',
    message: 'Programme en retard : 17 % des séances réalisées pour 60 % de la période écoulée.',
    rpeMoyen: 8.5,
  };
  const charge: ChargeEntrainementResponse = {
    programmeId: 66,
    semaines: [
      { numero: 1, debut: '2027-01-04', fin: '2027-01-10', chargePrevue: 180, chargeRealisee: 90, variation: null, alerte: null, enCours: true },
      { numero: 2, debut: '2027-01-11', fin: '2027-01-17', chargePrevue: 300, chargeRealisee: 0, variation: 67, alerte: 'SURENTRAINEMENT', enCours: false },
    ],
    alerte: 'SURENTRAINEMENT',
    semaineAlerte: 2,
    message: 'Risque de surentraînement en semaine 2 : charge +67 %.',
  };
  const ajustement: AjustementIntensiteResponse = {
    id: 3,
    dateAjustement: '2027-01-06T19:00:00',
    sens: 'BAISSE',
    rpePrecedent: 8,
    rpeDernier: 9,
    seancesModifiees: 2,
    motif: "Intensité réduite d'un niveau pour 2 séances à venir.",
  };

  it('affiche la progression, la charge avec son alerte et les ajustements', () => {
    TestBed.configureTestingModule({
      imports: [SuiviProgramme],
      providers: [
        {
          provide: CoachingService,
          useValue: {
            statistiques: vi.fn(() => of(statistiques)),
            charge: vi.fn(() => of(charge)),
            ajustements: vi.fn(() => of([ajustement])),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(SuiviProgramme);
    fixture.componentRef.setInput('programmeId', 66);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const texte = page.textContent ?? '';

    expect(texte).toContain('En retard');
    expect(texte).toContain('33 %');
    expect(texte).toContain('8.5 / 10');
    expect(texte).toContain('Risque de surentraînement');
    expect(texte).toContain('+67 %');
    expect(page.querySelector('.alerte')?.classList).toContain('danger');
    expect(page.querySelectorAll('.graphique li').length).toBe(2);
    expect(texte).toContain('↓ Baisse');
    expect(texte).toContain('2 séances à venir');
  });

  it('signale un nouvel ajustement après un changement de séances', () => {
    const ajustements = new Subject<AjustementIntensiteResponse[]>();
    const succes = vi.fn();
    TestBed.configureTestingModule({
      imports: [SuiviProgramme],
      providers: [
        {
          provide: CoachingService,
          useValue: {
            statistiques: vi.fn(() => of(statistiques)),
            charge: vi.fn(() => of(charge)),
            ajustements: vi.fn(() => ajustements),
          },
        },
        { provide: NotificationService, useValue: { succes, erreur: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(SuiviProgramme);
    fixture.componentRef.setInput('programmeId', 66);
    fixture.detectChanges();
    ajustements.next([]);
    ajustements.complete();
    expect(succes).not.toHaveBeenCalled();

    const suivants = new Subject<AjustementIntensiteResponse[]>();
    (TestBed.inject(CoachingService).ajustements as ReturnType<typeof vi.fn>).mockReturnValue(suivants);
    fixture.componentRef.setInput('seances', []);
    fixture.detectChanges();
    suivants.next([ajustement]);
    suivants.complete();

    expect(succes).toHaveBeenCalledWith(expect.stringContaining('Ajustement automatique'));
  });
});
