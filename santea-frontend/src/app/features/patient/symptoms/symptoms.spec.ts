import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { Symptoms } from './symptoms';
import { HealixService } from '../../../core/services/healix.service';
import { JourneeSanteService } from '../../../core/services/journee-sante.service';
import { SymptomeQuotidienService } from '../../../core/services/symptome-quotidien.service';
import { SymptomeService } from '../../../core/services/symptome.service';
import { UserService } from '../../../core/services/user.service';

describe('Symptoms', () => {
  let component: Symptoms;
  let fixture: ComponentFixture<Symptoms>;
  let healix: {
    health: ReturnType<typeof vi.fn>;
    getSymptoms: ReturnType<typeof vi.fn>;
    getHistory: ReturnType<typeof vi.fn>;
    predict: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    healix = {
      health: vi.fn().mockReturnValue(of({ status: 'healthy' })),
      getSymptoms: vi.fn().mockReturnValue(of({ count: 2, symptoms: ['cough', 'high_fever'] })),
      getHistory: vi.fn().mockReturnValue(of([])),
      predict: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [Symptoms],
      providers: [
        { provide: UserService, useValue: { getMe: () => of({ id: 8 }) } },
        { provide: JourneeSanteService, useValue: { getByUser: () => of([]) } },
        { provide: SymptomeService, useValue: { getAll: () => of([]) } },
        { provide: SymptomeQuotidienService, useValue: {} },
        { provide: HealixService, useValue: healix }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Symptoms);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('loads the HEALIX catalogue without adding sample symptoms', () => {
    expect(component.healixSymptoms).toEqual(['cough', 'high_fever']);
    expect(component.symptomes).toEqual([]);
    expect(healix.health).toHaveBeenCalledOnce();
    expect(healix.getSymptoms).toHaveBeenCalledOnce();
  });

  it('keeps a unique multi-selection and allows removing one item', () => {
    component.ajouterSymptomeHealix('cough');
    component.ajouterSymptomeHealix('high_fever');
    component.ajouterSymptomeHealix('cough');

    expect(component.selectedHealixSymptoms).toEqual(['cough', 'high_fever']);

    component.retirerSymptomeHealix('cough');
    expect(component.selectedHealixSymptoms).toEqual(['high_fever']);
  });

  it('shows and stores only the prediction returned by HEALIX', () => {
    const record = {
      id: 5,
      symptoms: ['cough', 'high_fever'],
      result: { status: 'success', prediction: { disease: 'Cold', probability: 0.4, confidence: 0.5 } },
      createdAt: '2026-12-07T10:00:00'
    };
    healix.predict.mockReturnValue(of(record));
    component.ajouterSymptomeHealix('cough');
    component.ajouterSymptomeHealix('high_fever');

    component.lancerPrediction();

    expect(healix.predict).toHaveBeenCalledWith(['cough', 'high_fever']);
    expect(component.currentHealixResult).toEqual(record);
    expect(component.healixHistory[0]).toEqual(record);
  });

  it('keeps selected symptoms and shows an error when HEALIX does not respond', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    healix.predict.mockReturnValue(throwError(() => new Error('timeout')));
    component.ajouterSymptomeHealix('cough');

    component.lancerPrediction();

    expect(component.currentHealixResult).toBeNull();
    expect(component.selectedHealixSymptoms).toEqual(['cough']);
    expect(component.healixError).toContain('HEALIX ne peut pas effectuer');
  });
});
