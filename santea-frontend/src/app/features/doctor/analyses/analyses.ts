import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AnalyseService, ResultatAnalyse } from '../../../core/services/analyse.service';
import { RendezVous, RendezVousService } from '../../../core/services/rendez-vous.service';
import { UserService } from '../../../core/services/user.service';

@Component({
  selector: 'app-doctor-analyses',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './analyses.html',
  styleUrl: './analyses.scss'
})
export class DoctorAnalyses implements OnInit {
  private userService = inject(UserService);
  private rendezVousService = inject(RendezVousService);
  private analyseService = inject(AnalyseService);

  rendezVous: RendezVous[] = [];
  patientSelectionne: string | null = null;
  resultats: ResultatAnalyse[] = [];
  chargementPatients = true;
  chargementResultats = false;
  erreur = '';

  ngOnInit(): void {
    this.userService.getMe().subscribe({
      next: medecin => this.rendezVousService.getByDoctor(medecin.id).subscribe({
        next: rendezVous => {
          const patients = new Map<string, RendezVous>();
          for (const rdv of rendezVous ?? []) {
            if (rdv.patientId && !patients.has(String(rdv.patientId))) {
              patients.set(String(rdv.patientId), rdv);
            }
          }
          this.rendezVous = [...patients.values()];
          this.chargementPatients = false;
        },
        error: () => {
          this.erreur = 'Impossible de charger les patients.';
          this.chargementPatients = false;
        }
      }),
      error: () => {
        this.erreur = 'Impossible de récupérer le profil du médecin.';
        this.chargementPatients = false;
      }
    });
  }

  selectionnerPatient(patientId: string): void {
    this.patientSelectionne = patientId;
    this.resultats = [];
    this.chargementResultats = true;
    this.erreur = '';

    this.analyseService.getResultatsParPatient(patientId).subscribe({
      next: resultats => {
        this.resultats = resultats ?? [];
        this.chargementResultats = false;
      },
      error: () => {
        this.erreur = 'Impossible de charger les résultats de ce patient.';
        this.chargementResultats = false;
      }
    });
  }
}
