
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';

import {
  ConsultationService,
  Consultation
} from '../../core/services/consultation.service';

import { UserService } from '../../core/services/user.service';

@Component({
  selector: 'app-doctor-consultations',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './consultations.html',
  styleUrl: './consultations.scss'
})
export class DoctorConsultations implements OnInit {

  private userService = inject(UserService);
  private consultationService = inject(ConsultationService);

  consultations: Consultation[] = [];
  chargement = true;
  erreur = '';

  ngOnInit(): void {

    this.userService.getMe().subscribe({

      next: (user) => {
        console.log('Médecin connecté :', user);

        this.consultationService.getByDoctor(user.id).subscribe({

          next: (data) => {
            console.log('Consultations reçues :', data);
            this.consultations = data ?? [];
            this.chargement = false;
          },

          error: (error) => {
            console.error('Erreur chargement consultations :', error);
            this.erreur = 'Impossible de charger les consultations.';
            this.chargement = false;
          }

        });
      },

      error: (error) => {
        console.error('Erreur récupération profil médecin :', error);
        this.erreur = 'Impossible de récupérer le profil du médecin.';
        this.chargement = false;
      }

    });
  }
}
