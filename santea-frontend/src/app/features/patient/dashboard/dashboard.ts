import { AuthService } from '../../../core/services/auth.service';

import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import {
  RouterLink,
  RouterLinkActive
} from '@angular/router';

import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

import { UserService } from '../../../core/services/user.service';
import { User } from '../../../core/models/user';

import {
  RendezVousService,
  RendezVous
} from '../../../core/services/rendez-vous.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,

  imports: [
    MatIconModule,
    MatButtonModule,
    RouterLink,
    RouterLinkActive
  ],

  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard implements OnInit {

  private userService = inject(UserService);
  private rendezVousService = inject(RendezVousService);
  private cdr = inject(ChangeDetectorRef);

  patientName = 'Chargement...';
  patient: User | null = null;

  rendezVous: RendezVous[] = [];

  ngOnInit(): void {

    this.userService.getMe().subscribe({

      next: (user) => {

        this.patient = user;

        this.patientName =
          `${user.prenom ?? ''} ${user.nom ?? ''}`.trim();

        if (!this.patientName) {
          this.patientName = user.email;
        }

        console.log('Patient connecté :', user);

        this.chargerRendezVous(user.id);

        this.cdr.markForCheck();
      },

      error: (error) => {

        console.error(
          'Erreur de récupération du patient :',
          error
        );

        this.patientName = 'Patient';

        this.cdr.markForCheck();
      }

    });
  }

  chargerRendezVous(patientId: number): void {

    this.rendezVousService.getByPatient(patientId).subscribe({

      next: (data) => {

        this.rendezVous = data;

        console.log('Rendez-vous du patient :', data);

        this.cdr.markForCheck();
      },

      error: (error) => {

        console.error(
          'Erreur de récupération des rendez-vous :',
          error
        );

        this.cdr.markForCheck();
      }

    });
  }

  get nombreRendezVous(): number {
    return this.rendezVous.length;
  }
  
  private authService = inject(AuthService);
  async seDeconnecter(): Promise<void> {
  try {
    await this.authService.logout();
  } catch (error) {
    console.error('Erreur lors de la déconnexion :', error);
  }
}
}
