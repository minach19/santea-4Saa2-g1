import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AdaptationRegime } from './adaptation-regime';
import { CoachingService } from '../coaching.service';
import { AdaptationRegimeResponse } from '../coaching.models';

describe('AdaptationRegime', () => {
  const adaptation: AdaptationRegimeResponse = {
    programmeId: 65,
    planNutritionnelId: 12,
    titrePlan: 'Plan minceur',
    objectifNutritionnel: 'Perte de poids',
    categorie: 'PERTE_DE_POIDS',
    caloriesJournalieres: 1500,
    intensiteConseillee: 'MODEREE',
    seancesParSemaine: 5,
    recommandation: 'Cardio et endurance, 45 min par seance.',
    dateAdaptation: '2026-12-19T18:30:00',
    origine: 'PLAN_MODIFIE',
    emailEnvoye: true,
  };

  function afficher(reponse: AdaptationRegimeResponse | null): HTMLElement {
    TestBed.configureTestingModule({
      imports: [AdaptationRegime],
      providers: [{ provide: CoachingService, useValue: { adaptationRegime: vi.fn(() => of(reponse)) } }],
    });
    const fixture = TestBed.createComponent(AdaptationRegime);
    fixture.componentRef.setInput('programmeId', 65);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it("affiche l'adaptation calculée à partir du plan de Nutrition", () => {
    const texte = afficher(adaptation).textContent ?? '';
    expect(texte).toContain('Plan minceur');
    expect(texte).toContain('Perte de poids');
    expect(texte).toContain('1500 kcal / jour');
    expect(texte).toContain('Email envoyé au nutritionniste');
    expect(texte).toContain('plan nutritionnel modifié');
  });

  it("explique l'attente quand le patient n'a pas encore de plan", () => {
    expect(afficher(null).textContent).toContain("pas encore de plan nutritionnel pris en compte");
  });
});
