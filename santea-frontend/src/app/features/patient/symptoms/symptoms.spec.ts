import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { Symptoms } from './symptoms';
import { UserService } from '../../../core/services/user.service';
import { SymptomeService } from '../../../core/services/symptome.service';
import { SymptomeQuotidienService } from '../../../core/services/symptome-quotidien.service';
import { SymptomeQuotidienRequest } from '../../../core/models/symptome-quotidien-request';

describe('Symptoms', () => {
  let component: Symptoms;
  let fixture: ComponentFixture<Symptoms>;
  let createdRequest: SymptomeQuotidienRequest | undefined;
  let modifiedId: number | undefined;
  let deletedId: number | undefined;

  beforeEach(async () => {
    createdRequest = undefined;
    modifiedId = undefined;
    deletedId = undefined;

    await TestBed.configureTestingModule({
      imports: [Symptoms],
      providers: [
        {
          provide: UserService,
          useValue: { getMe: () => of({ id: 7, email: 'patient@santea.test' }) }
        },
        {
          provide: SymptomeService,
          useValue: {
            getAll: () => of([
              { id: 3, nomSymptome: 'Maux de tête', description: 'Douleur' }
            ])
          }
        },
        {
          provide: SymptomeQuotidienService,
          useValue: {
            getByUser: () => of([]),
            ajouterSymptome: (request: SymptomeQuotidienRequest) => {
              createdRequest = request;
              return of({ id: 11, ...request, symptome: { id: request.symptomeId } });
            },
            modifierSymptome: (id: number) => {
              modifiedId = id;
              return of({ id });
            },
            supprimerSymptome: (id: number) => {
              deletedId = id;
              return of(undefined);
            }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Symptoms);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('loads the database catalogue and submits a selected symptom', () => {
    expect(component.catalogueSymptomes[0].nomSymptome).toBe('Maux de tête');

    component.ouvrirAjout();
    component.formulaire.symptomeId = 3;
    component.formulaire.intensite = 'MOYENNE';
    component.formulaire.date = '2026-12-07';
    component.enregistrerSymptome();

    expect(createdRequest).toEqual({
      userId: 7,
      symptomeId: 3,
      intensite: 'MOYENNE',
      date: '2026-12-07'
    });
  });

  it('uses the existing daily symptom endpoints to edit and delete entries', () => {
    component.ouvrirModification({
      id: 11,
      userId: 7,
      symptome: { id: 3, nomSymptome: 'Maux de tête' },
      intensite: 'FAIBLE',
      date: '2026-12-07'
    });
    component.formulaire.intensite = 'ELEVEE';
    component.enregistrerSymptome();

    expect(modifiedId).toBe(11);

    const originalConfirm = globalThis.confirm;
    globalThis.confirm = () => true;
    component.supprimerSymptome({
      id: 11,
      userId: 7,
      symptome: { id: 3, nomSymptome: 'Maux de tête' },
      intensite: 'ELEVEE',
      date: '2026-12-07'
    });
    globalThis.confirm = originalConfirm;

    expect(deletedId).toBe(11);
  });
});
