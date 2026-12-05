
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

import {
  RendezVousService,
  RendezVous
} from '../../../core/services/rendez-vous.service';

import { UserService } from '../../../core/services/user.service';

@Component({
  selector: 'app-doctor-appointments',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './appointments.html',
  styleUrl: './appointments.scss'
})
export class DoctorAppointments implements OnInit {

  private userService = inject(UserService);
  private rendezVousService = inject(RendezVousService);
  private cdr = inject(ChangeDetectorRef);

  rendezVous: RendezVous[] = [];
  chargement = true;
  erreur = '';

  ngOnInit(): void {

    console.log('Début chargement rendez-vous médecin');

    this.userService.getMe().subscribe({

      next: (user) => {

        console.log('Profil médecin reçu :', user);
        console.log('ID médecin :', user.id);

        this.rendezVousService.getByDoctor(user.id).subscribe({

          next: (data) => {

            console.log('Rendez-vous reçus :', data);

            this.rendezVous = data ?? [];
            this.chargement = false;

            console.log('Chargement terminé :', this.chargement);

            this.cdr.detectChanges();
          },

          error: (error) => {

            console.error('Erreur API rendez-vous :', error);

            this.erreur = 'Impossible de charger les rendez-vous.';
            this.chargement = false;

            this.cdr.detectChanges();
          }

        });

      },

      error: (error) => {

        console.error('Erreur API profil :', error);

        this.erreur = 'Impossible de récupérer le profil du médecin.';
        this.chargement = false;

        this.cdr.detectChanges();
      }

    });
  }
}
