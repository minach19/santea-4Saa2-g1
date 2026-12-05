
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';

import { UserService } from '../../../core/services/user.service';
import {
  RendezVousService,
  RendezVous
} from '../../../core/services/rendez-vous.service';

import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-doctor-dashboard',
  standalone: true,
  imports: [
    MatIconModule,
    MatButtonModule
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class DoctorDashboard implements OnInit {

  private userService = inject(UserService);
  private rendezVousService = inject(RendezVousService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  medecinNom = '';
  rendezVous: RendezVous[] = [];

  chargement = true;
  erreur = '';
  patientsSuivis = 0;

  ngOnInit(): void {
    this.chargerDonneesMedecin();
  }

  chargerDonneesMedecin(): void {
    this.chargement = true;
    this.erreur = '';

    this.userService.getMe().subscribe({

      next: (user) => {

        console.log('Médecin connecté :', user);
        console.log('ID médecin :', user.id);

        this.medecinNom =
          `${user.prenom ?? ''} ${user.nom ?? ''}`.trim();

        this.rendezVousService.getByDoctor(user.id).subscribe({

          next: (data) => {

            console.log('Rendez-vous reçus :', data);

            this.rendezVous = data ?? [];

            this.chargement = false;

            console.log('Nombre de rendez-vous:', this.rendezVous.length);
            console.log('Chargement terminé:', this.chargement);

            // Actualiser immédiatement l'affichage Angular
            this.cdr.detectChanges();
          },

          error: (error) => {

            console.error('Erreur rendez-vous :', error);

            this.erreur = 'Impossible de charger les rendez-vous.';
            this.chargement = false;

            this.cdr.detectChanges();
          }

        });

      },

      error: (error) => {

        console.error('Erreur récupération médecin :', error);

        this.erreur = 'Impossible de récupérer le profil du médecin.';
        this.chargement = false;

        this.cdr.detectChanges();
      }

    });
  }

  get rendezVousConfirmes(): number {
    return this.rendezVous.filter(
      rdv => rdv.status === 'CONFIRMED'
    ).length;
  }

  get rendezVousEnAttente(): number {
    return this.rendezVous.filter(
      rdv => rdv.status === 'PENDING'
    ).length;
  }

  async logout(): Promise<void> {
    await this.authService.logout();
    await this.router.navigate(['/login']);
  }

}
