
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';

import {
  AnalyseService,
  Analyse,
  ResultatAnalyse
} from '../../../core/services/analyse.service';

import { UserService } from '../../../core/services/user.service';

@Component({
  selector: 'app-patient-analyses',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule
  ],
  templateUrl: './analyses.html',
  styleUrl: './analyses.scss'
})
export class AnalysesComponent implements OnInit {

  private analyseService = inject(AnalyseService);
  private userService = inject(UserService);

  analyses: Analyse[] = [];
  resultats: ResultatAnalyse[] = [];

  recherche = '';
  analyseSelectionneeId: number | null = null;

  chargementAnalyses = true;
  chargementResultats = true;

  erreurAnalyses = '';
  erreurResultats = '';

  ngOnInit(): void {
    this.chargerAnalyses();
    this.chargerResultatsPatient();
  }

  // Nombre total d'analyses dans le catalogue
  get totalAnalyses(): number {
    return this.analyses.length;
  }

  // Nombre total de résultats du patient
  get totalResultats(): number {
    return this.resultats.length;
  }

  // Dernière date de résultat enregistrée
  get derniereAnalyse(): string {
    if (this.resultats.length === 0) {
      return '';
    }

    const dates = this.resultats
      .map(resultat => resultat.dateResultat)
      .filter(date => !!date)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    return dates.length > 0 ? dates[0] : '';
  }

  // Filtrer le catalogue selon la recherche
  get analysesFiltrees(): Analyse[] {
    const recherche = this.recherche.trim().toLowerCase();

    if (!recherche) {
      return this.analyses;
    }

    return this.analyses.filter(analyse =>
      analyse.nom?.toLowerCase().includes(recherche) ||
      analyse.description?.toLowerCase().includes(recherche)
    );
  }

  // Résultats affichés dans l'historique
  get resultatsAffiches(): ResultatAnalyse[] {
    if (this.analyseSelectionneeId === null) {
      return this.resultats;
    }

    return this.resultats.filter(
      resultat => resultat.analyse?.id === this.analyseSelectionneeId
    );
  }

  // Charger le catalogue des analyses
  chargerAnalyses(): void {
    this.chargementAnalyses = true;
    this.erreurAnalyses = '';

    this.analyseService.getAnalyses().subscribe({
      next: (data) => {
        this.analyses = data ?? [];
        this.chargementAnalyses = false;
      },
      error: (err) => {
        console.error('Erreur chargement analyses :', err);
        this.erreurAnalyses = 'Impossible de charger le catalogue des analyses.';
        this.chargementAnalyses = false;
      }
    });
  }

  // Récupérer les résultats du patient connecté
  chargerResultatsPatient(): void {
    this.chargementResultats = true;
    this.erreurResultats = '';

    this.userService.getMe().subscribe({
      next: (user) => {
        console.log('Utilisateur connecté :', user);

        const patientId = Number(user?.id);

        if (!Number.isInteger(patientId) || patientId <= 0) {
          console.error('Identifiant utilisateur invalide :', user?.id);

          this.erreurResultats =
            'Impossible de récupérer votre identifiant patient. Veuillez vous reconnecter.';

          this.chargementResultats = false;
          return;
        }

        console.log('Identifiant du patient :', patientId);

        this.analyseService.getResultatsParPatient(patientId).subscribe({
          next: (data) => {
            console.log('Résultats du patient :', data);

            this.resultats = data ?? [];
            this.chargementResultats = false;
          },
          error: (err) => {
            console.error('Erreur chargement résultats :', err);

            this.erreurResultats =
              'Impossible de charger vos résultats.';

            this.chargementResultats = false;
          }
        });
      },
      error: (err) => {
        console.error('Erreur récupération utilisateur connecté :', err);

        this.erreurResultats =
          'Impossible de récupérer le patient connecté. Veuillez vérifier votre connexion.';

        this.chargementResultats = false;
      }
    });
  }

  // Afficher uniquement les résultats d'une analyse
  voirResultats(analyse: Analyse): void {
    this.analyseSelectionneeId = analyse.id;
  }

  // Réafficher tous les résultats
  afficherTousLesResultats(): void {
    this.analyseSelectionneeId = null;
  }

}
