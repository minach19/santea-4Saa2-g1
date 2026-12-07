import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { forkJoin, Observable, of, switchMap, throwError } from 'rxjs';

import { HealixPredictionHistory } from '../../../core/models/healix';
import { JourneeSante, JourneeSanteRequest } from '../../../core/models/journee-sante';
import { Symptome } from '../../../core/models/symptome';
import { SymptomeQuotidien } from '../../../core/models/symptome-quotidien';
import { SymptomeQuotidienRequest } from '../../../core/models/symptome-quotidien-request';
import { JourneeSanteService } from '../../../core/services/journee-sante.service';
import { HealixService } from '../../../core/services/healix.service';
import { SymptomeQuotidienService } from '../../../core/services/symptome-quotidien.service';
import { SymptomeService } from '../../../core/services/symptome.service';
import { UserService } from '../../../core/services/user.service';

interface SymptomeEnregistre extends SymptomeQuotidien {
  journeeDate: string;
  journeeSanteId: number;
}

@Component({
  selector: 'app-symptoms',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './symptoms.html',
  styleUrl: './symptoms.scss'
})
export class Symptoms implements OnInit {
  private readonly userService = inject(UserService);
  private readonly journeeService = inject(JourneeSanteService);
  private readonly healixService = inject(HealixService);
  private readonly symptomeService = inject(SymptomeService);
  private readonly symptomeQuotidienService = inject(SymptomeQuotidienService);
  private readonly cdr = inject(ChangeDetectorRef);

  userId: number | null = null;
  symptomes: SymptomeEnregistre[] = [];
  catalogue: Symptome[] = [];
  chargement = true;
  formulaireVisible = false;
  modeModification = false;
  symptomeModifie: SymptomeEnregistre | null = null;
  enregistrement = false;
  erreur = '';
  message = '';

  healixSymptoms: string[] = [];
  healixCount = 0;
  symptomsSearch = '';
  selectedHealixSymptoms: string[] = [];
  healixHistory: HealixPredictionHistory[] = [];
  currentHealixResult: HealixPredictionHistory | null = null;
  healixLoading = false;
  healixHistoryLoading = false;
  healixPredicting = false;
  healixError = '';
  healixHistoryError = '';

  formulaire = this.nouveauFormulaire();
  readonly intensites = ['FAIBLE', 'MOYENNE', 'ELEVEE'];

  ngOnInit(): void {
    this.userService.getMe().subscribe({
      next: user => {
        this.userId = user.id;
        this.chargerDonnees();
        this.chargerHealix();
        this.chargerHistoriqueHealix();
      },
      error: error => {
        console.error('Erreur de récupération du patient :', error);
        this.erreur = 'Impossible de récupérer votre profil.';
        this.chargement = false;
        this.cdr.markForCheck();
      }
    });
  }

  get symptomesAujourdhui(): number {
    const aujourdhui = this.dateLocaleAujourdhui();
    return this.symptomes.filter(symptome => symptome.date === aujourdhui).length;
  }

  get symptomesActifs(): number {
    return this.symptomes.filter(symptome => symptome.date === this.dateLocaleAujourdhui()).length;
  }

  get symptomesTermines(): number {
    return this.symptomes.length - this.symptomesActifs;
  }

  get healixSymptomsFiltered(): string[] {
    const query = this.symptomsSearch.trim().toLocaleLowerCase();
    if (!query) return this.healixSymptoms;
    return this.healixSymptoms.filter(symptom => symptom.toLocaleLowerCase().includes(query));
  }

  chargerHealix(): void {
    this.healixLoading = true;
    this.healixError = '';
    this.healixService.health().pipe(
      switchMap(health => health.status?.toLowerCase() === 'healthy'
        ? this.healixService.getSymptoms()
        : throwError(() => new Error('HEALIX ne signale pas un état opérationnel.')))
    ).subscribe({
      next: response => {
        this.healixSymptoms = response.symptoms;
        this.healixCount = response.count;
        this.healixLoading = false;
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Erreur de chargement HEALIX :', error);
        this.healixError = 'Le service HEALIX est indisponible. Réessayez dans quelques instants.';
        this.healixLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  chargerHistoriqueHealix(): void {
    this.healixHistoryLoading = true;
    this.healixHistoryError = '';
    this.healixService.getHistory().subscribe({
      next: history => {
        this.healixHistory = history;
        this.healixHistoryLoading = false;
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Erreur de chargement de l’historique HEALIX :', error);
        this.healixHistoryError = 'Impossible de charger l’historique des prédictions.';
        this.healixHistoryLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  ajouterSymptomeHealix(symptom: string): void {
    if (!this.selectedHealixSymptoms.includes(symptom)) {
      this.selectedHealixSymptoms = [...this.selectedHealixSymptoms, symptom];
      this.currentHealixResult = null;
    }
  }

  retirerSymptomeHealix(symptom: string): void {
    this.selectedHealixSymptoms = this.selectedHealixSymptoms.filter(item => item !== symptom);
    this.currentHealixResult = null;
  }

  lancerPrediction(): void {
    if (this.selectedHealixSymptoms.length === 0 || this.healixPredicting) return;

    this.healixPredicting = true;
    this.healixError = '';
    this.currentHealixResult = null;
    this.healixService.predict(this.selectedHealixSymptoms).subscribe({
      next: record => {
        this.currentHealixResult = record;
        this.healixHistory = [record, ...this.healixHistory].slice(0, 50);
        this.healixPredicting = false;
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Erreur de prédiction HEALIX :', error);
        this.healixError = error.error?.detail ||
          'HEALIX ne peut pas effectuer la prédiction pour le moment. Vos symptômes sélectionnés sont conservés.';
        this.healixPredicting = false;
        this.cdr.markForCheck();
      }
    });
  }

  nomLisible(symptom: string): string {
    return symptom.replaceAll('_', ' ');
  }

  pourcentage(value: number | null | undefined): string | null {
    if (value == null || !Number.isFinite(value)) return null;
    const normalized = Math.abs(value) <= 1 ? value * 100 : value;
    return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(normalized)} %`;
  }

  chargerDonnees(): void {
    if (this.userId === null) return;

    this.chargement = true;
    this.erreur = '';
    forkJoin({
      catalogue: this.symptomeService.getAll(),
      journees: this.journeeService.getByUser(this.userId)
    }).subscribe({
      next: ({ catalogue, journees }) => {
        this.catalogue = catalogue;
        this.symptomes = (journees as JourneeSanteAvecSymptomes[])
          .flatMap(journee => (journee.symptomesQuotidiens ?? []).map(symptome => ({
            ...symptome,
            journeeDate: journee.date,
            journeeSanteId: journee.id ?? 0
          })))
          .sort((a, b) => b.date.localeCompare(a.date));
        this.chargement = false;
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Erreur de chargement des symptômes :', error);
        this.erreur = 'Impossible de charger votre historique de symptômes.';
        this.chargement = false;
        this.cdr.markForCheck();
      }
    });
  }

  ouvrirFormulaire(): void {
    this.formulaire = this.nouveauFormulaire();
    this.modeModification = false;
    this.symptomeModifie = null;
    this.formulaireVisible = true;
    this.erreur = '';
    this.message = '';
  }

  fermerFormulaire(): void {
    this.formulaireVisible = false;
    this.formulaire = this.nouveauFormulaire();
    this.modeModification = false;
    this.symptomeModifie = null;
  }

  modifier(symptome: SymptomeEnregistre): void {
    this.symptomeModifie = symptome;
    this.modeModification = true;
    this.formulaire = {
      symptomeId: symptome.symptome.id,
      intensite: symptome.intensite || 'FAIBLE',
      date: symptome.date
    };
    this.erreur = '';
    this.message = '';
    this.formulaireVisible = true;
  }

  supprimer(symptome: SymptomeEnregistre): void {
    if (!symptome.id || !confirm(`Supprimer le symptôme « ${this.nomSymptome(symptome)} » ?`)) {
      return;
    }

    this.erreur = '';
    this.message = '';
    this.symptomeQuotidienService.supprimerSymptome(symptome.id).subscribe({
      next: () => {
        this.symptomes = this.symptomes.filter(item => item.id !== symptome.id);
        this.message = 'Symptôme supprimé.';
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Erreur lors de la suppression du symptôme :', error);
        this.erreur = error.error?.message || 'Impossible de supprimer ce symptôme.';
        this.cdr.markForCheck();
      }
    });
  }

  enregistrerSymptome(): void {
    if (this.userId === null) {
      this.erreur = 'Impossible de récupérer le patient connecté.';
      return;
    }

    if (this.formulaire.symptomeId === null || !this.formulaire.date || !this.formulaire.intensite) {
      this.erreur = 'Veuillez renseigner le symptôme, son intensité et sa date.';
      return;
    }

    this.enregistrement = true;
    this.erreur = '';
    this.message = '';

    const symptomeModifie = this.symptomeModifie;
    if (this.modeModification && symptomeModifie?.id) {
      this.symptomeQuotidienService.modifierSymptome(symptomeModifie.id, {
        userId: this.userId!,
        journeeSanteId: symptomeModifie.journeeSanteId,
        symptomeId: this.formulaire.symptomeId!,
        intensite: this.formulaire.intensite,
        date: symptomeModifie.date
      } satisfies SymptomeQuotidienRequest).subscribe({
        next: () => {
          this.message = 'Symptôme modifié avec succès.';
          this.enregistrement = false;
          this.formulaireVisible = false;
          this.modeModification = false;
          this.symptomeModifie = null;
          this.chargerDonnees();
          this.cdr.markForCheck();
        },
        error: error => {
          console.error('Erreur lors de la modification du symptôme :', error);
          this.erreur = error.error?.message || 'Impossible de modifier ce symptôme.';
          this.enregistrement = false;
          this.cdr.markForCheck();
        }
      });
      return;
    }

    this.trouverOuCreerJournee(this.formulaire.date).pipe(
        switchMap(journee => this.symptomeQuotidienService.ajouterSymptome({
          userId: this.userId!,
          journeeSanteId: journee.id!,
          symptomeId: this.formulaire.symptomeId!,
          intensite: this.formulaire.intensite,
          date: this.formulaire.date
        }))
    ).subscribe({
      next: () => {
        this.message = 'Symptôme enregistré avec succès.';
        this.enregistrement = false;
        this.formulaireVisible = false;
        this.chargerDonnees();
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Erreur lors de l’enregistrement du symptôme :', error);
        this.erreur = error.error?.message || 'Impossible d’enregistrer ce symptôme.';
        this.enregistrement = false;
        this.cdr.markForCheck();
      }
    });
  }

  nomSymptome(symptome: SymptomeQuotidien): string {
    return symptome.symptome?.nom ?? 'Symptôme';
  }

  descriptionSymptome(symptome: SymptomeQuotidien): string {
    return symptome.symptome?.description ?? '';
  }

  private trouverOuCreerJournee(date: string): Observable<JourneeSante> {
    const userId = this.userId!;
    return this.journeeService.getByDate(userId, date).pipe(
      switchMap(journees => {
        const journeeExistante = journees.find(journee => journee.id != null);
        return journeeExistante
          ? of(journeeExistante)
          : this.journeeService.create(this.journeeVide(userId, date));
      })
    );
  }

  private journeeVide(userId: number, date: string): JourneeSanteRequest {
    return {
      userId,
      date,
      poids: null,
      taille: null,
      tensionSystolique: null,
      tensionDiastolique: null,
      step: null,
      sommeil: '',
      activitePhysique: '',
      eauBue: null,
      calories: null,
      stress: '',
      humeur: '',
      alimentation: ''
    };
  }

  private nouveauFormulaire(): { symptomeId: number | null; intensite: string; date: string } {
    return {
      symptomeId: null,
      intensite: 'FAIBLE',
      date: this.dateLocaleAujourdhui()
    };
  }

  private dateLocaleAujourdhui(): string {
    const aujourdHui = new Date();
    const mois = String(aujourdHui.getMonth() + 1).padStart(2, '0');
    const jour = String(aujourdHui.getDate()).padStart(2, '0');
    return `${aujourdHui.getFullYear()}-${mois}-${jour}`;
  }
}

type JourneeSanteAvecSymptomes = JourneeSante & {
  symptomesQuotidiens?: SymptomeQuotidien[];
};
