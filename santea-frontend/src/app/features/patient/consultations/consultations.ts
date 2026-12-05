
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

import { UserService } from '../../../core/services/user.service';
import {
  RendezVousService,
  RendezVous
} from '../../../core/services/rendez-vous.service';

import { forkJoin, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

interface Consultation {
  id: string;
  rendezVousId: string;
  medecin: string;
  date: string;
  diagnostic: string;
  observations: string;
  recommandations: string;
  duree: number;
}

interface RendezVousDetailsResponse {
  rendezVous: RendezVous;
  consultation: {
    id: string;
    rendezVousId: string;
    diagnostic: string;
    observations: string;
    recommandations: string;
    dateConsultation: string;
    duree: number;
  } | null;
}

@Component({
  selector: 'app-consultations',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatButtonModule
  ],
  templateUrl: './consultations.html',
  styleUrl: './consultations.scss'
})
export class Consultations implements OnInit {

  private userService = inject(UserService);
  private rendezVousService = inject(RendezVousService);
  private cdr = inject(ChangeDetectorRef);

  consultations: Consultation[] = [];

  loading = false;
  erreur = '';

  ngOnInit(): void {
    this.chargerConsultations();
  }

  chargerConsultations(): void {
    this.loading = true;
    this.erreur = '';

    this.userService.getMe().subscribe({
      next: (user) => {

        this.rendezVousService.getByPatient(user.id).subscribe({
          next: (rendezVous) => {

            const rendezVousAvecId = rendezVous.filter(
              rdv => !!rdv.id
            );

            if (rendezVousAvecId.length === 0) {
              this.consultations = [];
              this.loading = false;
              this.cdr.markForCheck();
              return;
            }

            const demandes = rendezVousAvecId.map(rdv =>
              this.rendezVousService.getDetails(rdv.id!).pipe(
                map(response => ({
                  response: response as RendezVousDetailsResponse,
                  rendezVous: rdv
                })),
                catchError(error => {
                  console.error(
                    'Erreur récupération détails du rendez-vous :',
                    rdv.id,
                    error
                  );
                  return of(null);
                })
              )
            );

            forkJoin(demandes).subscribe({
              next: (resultats) => {

                this.consultations = resultats
                  .filter(resultat =>
                    resultat !== null &&
                    resultat.response?.consultation !== null &&
                    resultat.response?.consultation !== undefined
                  )
                  .map(resultat => {
                    const consultation = resultat!.response.consultation!;
                    const rendezVous = resultat!.response.rendezVous
                      || resultat!.rendezVous;

                    return {
                      id: consultation.id,
                      rendezVousId: consultation.rendezVousId,
                      medecin: `Médecin #${rendezVous.doctorId}`,
                      date: consultation.dateConsultation
                        || rendezVous.dateRendezVous,
                      diagnostic: consultation.diagnostic,
                      observations: consultation.observations,
                      recommandations: consultation.recommandations,
                      duree: consultation.duree
                    };
                  });

                this.loading = false;
                this.cdr.markForCheck();

                console.log(
                  'Consultations récupérées :',
                  this.consultations
                );
              },
              error: (err) => {
                console.error('Erreur consultations :', err);
                this.erreur = 'Impossible de récupérer les consultations.';
                this.loading = false;
                this.cdr.markForCheck();
              }
            });
          },
          error: (err) => {
            console.error('Erreur rendez-vous :', err);
            this.erreur = 'Impossible de récupérer vos rendez-vous.';
            this.loading = false;
            this.cdr.markForCheck();
          }
        });
      },
      error: (err) => {
        console.error('Erreur utilisateur :', err);
        this.erreur = 'Impossible de récupérer les informations du patient.';
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }
}
