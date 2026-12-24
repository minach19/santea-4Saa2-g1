import { DatePipe } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, EMPTY, startWith, Subject, switchMap } from 'rxjs';

import { CoachingError, versCoachingError } from '../coaching-error';
import { LIBELLES_NIVEAU, LIBELLES_STATUT_PROGRAMME } from '../coaching.labels';
import { ProgrammeDetailResponse } from '../coaching.models';
import { CoachingService } from '../coaching.service';
import { adresseProgrammes } from '../shared/adresse-programmes';
import { ConfirmDialog } from '../shared/confirm-dialog';
import { lireEntierPositif } from '../shared/entier';
import { ErreurChargement } from '../shared/erreur-chargement';
import { NotificationService } from '../shared/notification.service';
import { UserDirectory } from '../../rendezvous/data/user-directory';
import { SeancesProgramme } from '../seances/seances-programme';
import { adresseProgrammeInvalide } from './adresse-invalide';
import { AdaptationRegime } from './adaptation-regime';
import { SuiviProgramme } from './suivi-programme';

@Component({
  selector: 'app-programme-detail',
  imports: [
    AdaptationRegime,
    ConfirmDialog,
    DatePipe,
    ErreurChargement,
    RouterLink,
    SeancesProgramme,
    SuiviProgramme,
  ],
  templateUrl: './programme-detail.html',
  styleUrl: './programme-detail.css',
})
export class ProgrammeDetail {
  private readonly coaching = inject(CoachingService);
  private readonly router = inject(Router);
  readonly noms = inject(UserDirectory);
  readonly base = adresseProgrammes();
  private readonly notifications = inject(NotificationService);
  /** true : page remise à zéro ; false : relecture discrète, après un changement de séance. */
  private readonly rechargement = new Subject<boolean>();

  readonly niveaux = LIBELLES_NIVEAU;
  readonly statuts = LIBELLES_STATUT_PROGRAMME;

  readonly detail = signal<ProgrammeDetailResponse | null>(null);
  readonly erreur = signal<CoachingError | null>(null);
  readonly confirmation = signal(false);
  readonly suppression = signal(false);

  constructor() {
    effect(() => {
      const p = this.detail()?.programme;
      if (p) this.noms.ensure([String(p.patientId), String(p.coachId)]);
    });
    combineLatest([inject(ActivatedRoute).paramMap, this.rechargement.pipe(startWith(true))])
      .pipe(
        switchMap(([parametres, remiseAZero]) => {
          const id = lireEntierPositif(parametres.get('id'));
          const discret = !remiseAZero && id !== null && this.detail()?.programme.id === id;
          if (!discret) {
            this.detail.set(null);
            this.erreur.set(null);
            this.confirmation.set(false);
          }
          if (id === null) {
            this.erreur.set(adresseProgrammeInvalide());
            return EMPTY;
          }
          return this.coaching.detailsProgramme(id).pipe(
            catchError((e: unknown) => {
              const erreur = versCoachingError(e);
              // En relecture discrète, une panne passagère laisse la page affichée.
              if (discret && erreur.type !== 'introuvable') {
                this.notifications.erreur(`Séances non actualisées : ${erreur.message}`);
              } else {
                this.erreur.set(erreur);
              }
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((detail) => this.detail.set(detail));
  }

  recharger(): void {
    this.rechargement.next(true);
  }

  actualiserSeances(): void {
    this.rechargement.next(false);
  }

  supprimer(): void {
    const programme = this.detail()?.programme;
    if (!programme || this.suppression()) return;
    this.suppression.set(true);
    this.coaching.supprimerProgramme(programme.id).subscribe({
      next: () => {
        this.notifications.succes(`Le programme « ${programme.titre} » a été supprimé.`, true);
        void this.router.navigate([this.base]);
      },
      error: (e: unknown) => {
        this.suppression.set(false);
        this.confirmation.set(false);
        this.notifications.erreur(versCoachingError(e).message);
      },
    });
  }
}
