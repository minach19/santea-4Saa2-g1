import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { DoctorDashboard } from './dashboard';
import { UserService } from '../../../core/services/user.service';
import { RendezVousService } from '../../../core/services/rendez-vous.service';
import { AuthService } from '../../../core/services/auth.service';

describe('DoctorDashboard', () => {
  let component: DoctorDashboard;
  let fixture: ComponentFixture<DoctorDashboard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DoctorDashboard],
      providers: [
        { provide: UserService, useValue: { getMe: () => of({ id: 1, nom: 'Test', prenom: 'Médecin' }) } },
        { provide: RendezVousService, useValue: { getByDoctor: () => of([]) } },
        { provide: AuthService, useValue: {} },
        provideRouter([])
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DoctorDashboard);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
