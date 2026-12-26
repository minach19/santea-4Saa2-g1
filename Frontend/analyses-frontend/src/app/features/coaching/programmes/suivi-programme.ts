import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of, switchMap } from 'rxjs';

import {
  AjustementIntensiteResponse,
  ChargeEntrainementResponse,
  EtatProgression,
  SeanceResponse,
  StatistiquesProgrammeResponse,
} from '../coaching.models';
import { CoachingService } from '../coaching.service';
import { NotificationService } from '../shared/notification.service';

export const LIBELLES_ETAT: Record<EtatProgression, string> = {
  NON_COMMENCE: 'Pas encore commencé',
  SANS_SEANCE: 'Aucune séance',
  EN_AVANCE: 'En avance',
  DANS_LES_TEMPS: 'Dans les temps',
  EN_RETARD: 'En retard',
};

interface Suivi {
  statistiques: StatistiquesProgrammeResponse | null;
  charge: ChargeEntrainementResponse | null;
  ajustements: AjustementIntensiteResponse[] | null;
}

/**
 * Fonctions métier avancées du programme : progression, charge d'entraînement (alerte de
 * surentraînement) et ajustements automatiques selon l'effort ressenti (RPE).
 * Relu à chaque changement des séances.
 */
@Component({
  selector: 'app-suivi-programme',
  imports: [DatePipe],
  templateUrl: './suivi-programme.html',
  styleUrl: './suivi-programme.css',
})
export class SuiviProgramme {
  private readonly coaching = inject(CoachingService);
  private readonly notifications = inject(NotificationService);

  readonly programmeId = input.required<number>();
  /** Séances affichées : leur changement déclenche une relecture. */
  readonly seances = input<SeanceResponse[]>([]);

  readonly suivi = signal<Suivi | null>(null);
  readonly etats = LIBELLES_ETAT;

  /** Hauteur des barres : relative à la plus forte charge prévue. */
  readonly chargeMax = computed(() =>
    Math.max(1, ...(this.suivi()?.charge?.semaines.map((s) => s.chargePrevue) ?? [0])),
  );

  /** Dernier ajustement connu, pour signaler ceux qui arrivent après un ressenti noté. */
  private dernierAjustement: number | null | undefined = undefined;

  constructor() {
    const declencheur = computed(() => ({ id: this.programmeId(), seances: this.seances() }));
    toObservable(declencheur)
      .pipe(
        switchMap(({ id }) =>
          forkJoin({
            statistiques: this.coaching.statistiques(id).pipe(catchError(() => of(null))),
            charge: this.coaching.charge(id).pipe(catchError(() => of(null))),
            ajustements: this.coaching.ajustements(id).pipe(catchError(() => of(null))),
          }),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((suivi) => {
        this.signalerNouvelAjustement(suivi.ajustements);
        this.suivi.set(suivi);
      });
  }

  hauteur(charge: number): number {
    return Math.round((charge / this.chargeMax()) * 100);
  }

  private signalerNouvelAjustement(ajustements: AjustementIntensiteResponse[] | null): void {
    if (ajustements === null) return;
    const dernier = ajustements[0]?.id ?? null;
    if (this.dernierAjustement !== undefined && dernier !== null && dernier !== this.dernierAjustement) {
      this.notifications.succes(`Ajustement automatique : ${ajustements[0].motif}`);
    }
    this.dernierAjustement = dernier;
  }
}
