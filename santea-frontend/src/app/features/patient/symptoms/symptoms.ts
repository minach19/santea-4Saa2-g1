import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

import { UserService } from '../../../core/services/user.service';
import { SymptomeService } from '../../../core/services/symptome.service';
import { SymptomeQuotidienService } from '../../../core/services/symptome-quotidien.service';
import { Symptome } from '../../../core/models/symptome';
import { SymptomeQuotidien } from '../../../core/models/symptome-quotidien';
import { SymptomeQuotidienRequest } from '../../../core/models/symptome-quotidien-request';
import { forkJoin } from 'rxjs';

interface SymptomeFormulaire {
  symptomeId: number | null;
  intensite: string;
  date: string;
}

@Component({
  selector: 'app-symptoms',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatButtonModule
  ],
  templateUrl: './symptoms.html',
  styleUrl: './symptoms.scss'
})
export class Symptoms {

  private readonly userService = inject(UserService);
  private readonly symptomeService = inject(SymptomeService);
  private readonly symptomeQuotidienService = inject(SymptomeQuotidienService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly intensites = ['FAIBLE', 'MOYENNE', 'ELEVEE'];

  userId: number | null = null;
  catalogueSymptomes: Symptome[] = [];
  symptomes: SymptomeQuotidien[] = [];

  loading = false;
  saving = false;
  erreur = '';
  message = '';
  afficherFormulaire = false;
  modeModification = false;
  symptomeSelectionneId: number | null = null;

  formulaire: SymptomeFormulaire = this.nouveauFormulaire();

  ngOnInit(): void {
    this.userService.getMe().subscribe({
      next: (user) => {
        this.userId = user.id;
        this.chargerDonnees();
      },
      error: (err) => {
        console.error('Erreur récupération utilisateur :', err);
        this.erreur = 'Impossible de récupérer les informations du patient.';
        this.cdr.markForCheck();
      }
    });
  }

  get symptomesDuJour(): number {
    const aujourdhui = this.dateLocaleCourante();
    return this.symptomes.filter(symptome => symptome.date === aujourdhui).length;
  }

  get symptomesIntenses(): number {
    return this.symptomes.filter(
      symptome => symptome.intensite?.toUpperCase() === 'ELEVEE'
    ).length;
  }

  private nouveauFormulaire(): SymptomeFormulaire {
    return {
      symptomeId: null,
      intensite: 'FAIBLE',
      date: this.dateLocaleCourante()
    };
  }

  private dateLocaleCourante(): string {
    const maintenant = new Date();
    maintenant.setMinutes(
      maintenant.getMinutes() - maintenant.getTimezoneOffset()
    );
    return maintenant.toISOString().slice(0, 10);
  }

  chargerDonnees(): void {
    if (this.userId === null) {
      return;
    }

    this.loading = true;
    this.erreur = '';

    forkJoin({
      catalogue: this.symptomeService.getAll(),
      declarations: this.symptomeQuotidienService.getByUser(this.userId)
    }).subscribe({
      next: ({ catalogue, declarations }) => {
        this.catalogueSymptomes = catalogue;
        this.symptomes = declarations;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Erreur chargement symptômes :', err);
        this.erreur = 'Impossible de charger les symptômes.';
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  ouvrirAjout(): void {
    this.modeModification = false;
    this.symptomeSelectionneId = null;
    this.formulaire = this.nouveauFormulaire();
    this.afficherFormulaire = true;
    this.message = '';
    this.erreur = '';
  }

  ouvrirModification(symptome: SymptomeQuotidien): void {
    if (symptome.id == null) {
      this.erreur = 'Impossible de modifier ce symptôme : identifiant manquant.';
      return;
    }

    this.modeModification = true;
    this.symptomeSelectionneId = symptome.id;
    this.formulaire = {
      symptomeId: symptome.symptome.id,
      intensite: symptome.intensite ?? 'FAIBLE',
      date: symptome.date
    };
    this.afficherFormulaire = true;
    this.message = '';
    this.erreur = '';
  }

  fermerFormulaire(): void {
    this.afficherFormulaire = false;
    this.symptomeSelectionneId = null;
  }

  enregistrerSymptome(): void {
    if (this.userId === null || this.formulaire.symptomeId === null) {
      this.erreur = 'Veuillez choisir un symptôme dans la liste.';
      return;
    }

    if (!this.formulaire.date || !this.formulaire.intensite) {
      this.erreur = 'Veuillez renseigner la date et l’intensité.';
      return;
    }

    const request: SymptomeQuotidienRequest = {
      userId: this.userId,
      symptomeId: this.formulaire.symptomeId,
      intensite: this.formulaire.intensite,
      date: this.formulaire.date
    };

    const operation = this.modeModification && this.symptomeSelectionneId !== null
      ? this.symptomeQuotidienService.modifierSymptome(
          this.symptomeSelectionneId,
          request
        )
      : this.symptomeQuotidienService.ajouterSymptome(request);

    this.saving = true;
    this.erreur = '';

    operation.subscribe({
      next: () => {
        this.message = this.modeModification
          ? 'Symptôme modifié avec succès.'
          : 'Symptôme ajouté avec succès.';
        this.afficherFormulaire = false;
        this.symptomeSelectionneId = null;
        this.saving = false;
        this.chargerDonnees();
      },
      error: (err) => {
        console.error('Erreur enregistrement symptôme :', err);
        this.erreur = err.error?.message
          || 'Une erreur est survenue lors de l’enregistrement du symptôme.';
        this.saving = false;
        this.cdr.markForCheck();
      }
    });
  }

  supprimerSymptome(symptome: SymptomeQuotidien): void {
    if (symptome.id == null) {
      this.erreur = 'Impossible de supprimer ce symptôme : identifiant manquant.';
      return;
    }

    if (!confirm('Voulez-vous vraiment supprimer ce symptôme de votre historique ?')) {
      return;
    }

    this.erreur = '';
    this.symptomeQuotidienService.supprimerSymptome(symptome.id).subscribe({
      next: () => {
        this.message = 'Symptôme supprimé avec succès.';
        this.chargerDonnees();
      },
      error: (err) => {
        console.error('Erreur suppression symptôme :', err);
        this.erreur = err.error?.message
          || 'Impossible de supprimer ce symptôme.';
        this.cdr.markForCheck();
      }
    });
  }
}
