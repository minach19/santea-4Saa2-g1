import { DatePipe } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap } from 'rxjs';

import { LIBELLES_CATEGORIE_REGIME, LIBELLES_INTENSITE } from '../coaching.labels';
import { AdaptationRegimeResponse } from '../coaching.models';
import { CoachingService } from '../coaching.service';

const ORIGINES: Record<AdaptationRegimeResponse['origine'], string> = {
  PLAN_CREE: 'nouveau plan nutritionnel',
  PLAN_MODIFIE: 'plan nutritionnel modifié',
  PROGRAMME_CREE: 'création du programme',
  PROGRAMME_MODIFIE: 'modification du programme',
};

/**
 * « Adaptation au régime » : consigne calculée par Coaching à partir du plan nutritionnel
 * du patient (lu dans Nutrition), et envoyée par email au nutritionniste.
 */
@Component({
  selector: 'app-adaptation-regime',
  imports: [DatePipe],
  templateUrl: './adaptation-regime.html',
  styleUrl: './adaptation-regime.css',
})
export class AdaptationRegime {
  private readonly coaching = inject(CoachingService);

  readonly programmeId = input.required<number>();

  readonly adaptation = signal<AdaptationRegimeResponse | null>(null);
  readonly chargement = signal(true);
  readonly erreur = signal<string | null>(null);

  readonly categories = LIBELLES_CATEGORIE_REGIME;
  readonly intensites = LIBELLES_INTENSITE;
  readonly origines = ORIGINES;

  constructor() {
    toObservable(this.programmeId)
      .pipe(
        switchMap((id) => {
          this.chargement.set(true);
          this.erreur.set(null);
          return this.coaching.adaptationRegime(id).pipe(
            catchError((e: { message?: string }) => {
              this.erreur.set(e?.message ?? 'Adaptation au régime indisponible.');
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((adaptation) => {
        this.adaptation.set(adaptation);
        this.chargement.set(false);
      });
  }
}
