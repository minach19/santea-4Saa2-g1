import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { CoachingError, versCoachingError } from '../coaching-error';
import { LIBELLES_INTENSITE, LIBELLES_STATUT_SEANCE } from '../coaching.labels';
import {
  ProgrammeResponse,
  SeanceResponse,
  STATUTS_SEANCE,
  StatutSeance,
} from '../coaching.models';
import { CoachingService } from '../coaching.service';
import { ConfirmDialog } from '../shared/confirm-dialog';
import { dateFr, heureFr } from '../shared/dates';
import { focusApresRendu } from '../shared/focus';
import { NotificationService } from '../shared/notification.service';
import { EvaluationSeance } from './evaluation-seance';
import { SeanceFormulaire } from './seance-formulaire';

/** Séances d'un programme, dans la page détail : liste, formulaire, statut et suppression. */
@Component({
  selector: 'app-seances-programme',
  imports: [ConfirmDialog, EvaluationSeance, SeanceFormulaire],
  templateUrl: './seances-programme.html',
  styleUrl: './seances-programme.css',
})
export class SeancesProgramme {
  private readonly coaching = inject(CoachingService);
  private readonly notifications = inject(NotificationService);
  private readonly element: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  readonly programme = input.required<ProgrammeResponse>();
  readonly seances = input.required<SeanceResponse[]>();
  /** Les séances ont changé côté serveur : la page doit les relire. */
  readonly actualiser = output<void>();

  readonly intensites = LIBELLES_INTENSITE;
  readonly statuts = STATUTS_SEANCE.map((valeur) => ({
    valeur,
    libelle: LIBELLES_STATUT_SEANCE[valeur],
  }));
  readonly dateFr = dateFr;
  readonly heureFr = heureFr;

  /** Formulaire ouvert : 'nouvelle', l'identifiant d'une séance, ou aucun. */
  readonly edition = signal<'nouvelle' | number | null>(null);
  private readonly formulaire = viewChild(SeanceFormulaire);
  /** Un enregistrement est en cours : pas d'ouverture d'un autre formulaire. */
  readonly enregistrement = computed(() => this.formulaire()?.enregistrement() ?? false);
  /** Séances dont le statut est en cours d'enregistrement. */
  readonly statutsEnCours = signal<ReadonlySet<number>>(new Set());
  readonly aSupprimer = signal<SeanceResponse | null>(null);
  readonly suppression = signal(false);
  /** Séance qui passe en « Réalisée » : fenêtre de l'effort ressenti (RPE). */
  readonly evaluation = signal<{ seance: SeanceResponse; liste: HTMLSelectElement } | null>(null);
  /** Génération automatique du planning. */
  readonly confirmationGeneration = signal(false);
  readonly generation = signal(false);
  readonly generationPossible = computed(
    () => this.programme().statut !== 'TERMINE' && this.programme().statut !== 'ANNULE',
  );

  surEnregistrement(seance: SeanceResponse, creation: boolean): void {
    const action = creation ? 'ajoutée' : 'modifiée';
    this.notifications.succes(`La séance « ${seance.titre} » a été ${action}.`);
    this.fermer();
    this.actualiser.emit();
  }

  surIntrouvable(erreur: CoachingError): void {
    this.notifications.erreur(erreur.message);
    this.fermer();
    this.actualiser.emit();
  }

  /** Ferme le formulaire et rend le focus au bouton qui l'avait ouvert. */
  fermer(): void {
    const edition = this.edition();
    this.edition.set(null);
    focusApresRendu(
      this.element.nativeElement,
      this.injector,
      typeof edition === 'number' ? `#modifier-seance-${edition}` : '#ajouter-seance',
      '#ajouter-seance',
    );
  }

  changerStatut(seance: SeanceResponse, liste: HTMLSelectElement): void {
    const statut = liste.value as StatutSeance;
    if (statut === seance.statut || this.statutsEnCours().has(seance.id)) return;
    if (statut === 'REALISEE') {
      // L'effort ressenti est demandé avant l'enregistrement.
      this.evaluation.set({ seance, liste });
      return;
    }
    this.envoyerStatut(seance, statut, liste, null);
  }

  /** Fenêtre RPE : note choisie (ou null pour « Sans noter »). */
  validerEvaluation(rpe: number | null): void {
    const evaluation = this.evaluation();
    if (evaluation === null) return;
    this.envoyerStatut(evaluation.seance, 'REALISEE', evaluation.liste, rpe);
  }

  annulerEvaluation(): void {
    const evaluation = this.evaluation();
    if (evaluation === null || this.statutsEnCours().has(evaluation.seance.id)) return;
    evaluation.liste.value = evaluation.seance.statut;
    this.evaluation.set(null);
  }

  genererPlanning(): void {
    if (this.generation()) return;
    this.generation.set(true);
    this.coaching.genererSeances(this.programme().id).subscribe({
      next: (r) => {
        if (this.destroyRef.destroyed) return;
        this.generation.set(false);
        this.confirmationGeneration.set(false);
        if (r.seancesCreees === 0) {
          this.notifications.succes(
            'Aucune séance ajoutée : tous les jours prévus ont déjà une séance.',
          );
        } else {
          this.notifications.succes(
            `${r.seancesCreees} séance${r.seancesCreees > 1 ? 's' : ''} générée${r.seancesCreees > 1 ? 's' : ''} : ` +
              `${r.seancesParSemaine} par semaine, intensité ${LIBELLES_INTENSITE[r.intensite]}, d'après ${r.source}.` +
              (r.joursDejaOccupes > 0 ? ` ${r.joursDejaOccupes} jour(s) déjà occupé(s) conservé(s).` : ''),
          );
        }
        this.actualiser.emit();
      },
      error: (e: unknown) => {
        if (this.destroyRef.destroyed) return;
        this.generation.set(false);
        this.confirmationGeneration.set(false);
        this.notifications.erreur(versCoachingError(e).message);
      },
    });
  }

  private envoyerStatut(
    seance: SeanceResponse,
    statut: StatutSeance,
    liste: HTMLSelectElement,
    rpe: number | null,
  ): void {
    this.marquerStatut(seance.id, true);
    this.coaching.modifierStatutSeance(seance.id, statut, rpe).subscribe({
      next: () => {
        if (this.destroyRef.destroyed) return; // page quittée entre-temps
        this.marquerStatut(seance.id, false);
        this.evaluation.set(null);
        this.notifications.succes(
          `Séance « ${seance.titre} » : statut « ${LIBELLES_STATUT_SEANCE[statut]} » enregistré` +
            (rpe === null ? '.' : `, effort ressenti ${rpe}/10.`),
        );
        this.actualiser.emit();
      },
      error: (e: unknown) => {
        if (this.destroyRef.destroyed) return;
        const erreur = versCoachingError(e);
        this.marquerStatut(seance.id, false);
        this.evaluation.set(null);
        liste.value = seance.statut; // le changement n'a pas eu lieu
        this.notifications.erreur(erreur.message);
        if (erreur.type === 'introuvable') this.actualiser.emit();
      },
    });
  }

  confirmerSuppression(): void {
    const seance = this.aSupprimer();
    if (seance === null || this.suppression()) return;
    this.suppression.set(true);
    this.coaching.supprimerSeance(seance.id).subscribe({
      next: () => {
        if (this.destroyRef.destroyed) return;
        this.notifications.succes(`La séance « ${seance.titre} » a été supprimée.`);
        this.terminerSuppression(true);
      },
      error: (e: unknown) => {
        if (this.destroyRef.destroyed) return;
        const erreur = versCoachingError(e);
        this.notifications.erreur(erreur.message);
        this.terminerSuppression(erreur.type === 'introuvable');
      },
    });
  }

  private terminerSuppression(actualiser: boolean): void {
    this.suppression.set(false);
    this.aSupprimer.set(null);
    if (actualiser) this.actualiser.emit();
  }

  private marquerStatut(id: number, enCours: boolean): void {
    const ids = new Set(this.statutsEnCours());
    if (enCours) ids.add(id);
    else ids.delete(id);
    this.statutsEnCours.set(ids);
  }
}
