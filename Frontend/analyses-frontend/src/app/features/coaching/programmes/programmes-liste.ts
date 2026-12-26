import { DatePipe } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, EMPTY, startWith, Subject, switchMap } from 'rxjs';

import { CoachingError, versCoachingError } from '../coaching-error';
import { LIBELLES_NIVEAU, LIBELLES_STATUT_PROGRAMME } from '../coaching.labels';
import { ProgrammeResponse } from '../coaching.models';
import { CoachingService } from '../coaching.service';
import { adresseProgrammes } from '../shared/adresse-programmes';
import { ConfirmDialog } from '../shared/confirm-dialog';
import { lireEntierPositif } from '../shared/entier';
import { ErreurChargement } from '../shared/erreur-chargement';
import { NotificationService } from '../shared/notification.service';
import { UserDirectory } from '../../rendezvous/data/user-directory';

const MESSAGE_FILTRE = 'Saisissez un identifiant de patient : un nombre entier positif.';

@Component({
  selector: 'app-programmes-liste',
  imports: [ConfirmDialog, DatePipe, ErreurChargement, FormsModule, RouterLink],
  templateUrl: './programmes-liste.html',
  styleUrl: './programmes-liste.css',
})
export class ProgrammesListe {
  private readonly coaching = inject(CoachingService);
  private readonly router = inject(Router);
  readonly noms = inject(UserDirectory);
  readonly base = adresseProgrammes();
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(NotificationService);
  private readonly rechargement = new Subject<void>();

  readonly niveaux = LIBELLES_NIVEAU;
  readonly statuts = LIBELLES_STATUT_PROGRAMME;

  readonly programmes = signal<ProgrammeResponse[]>([]);
  readonly chargement = signal(true);
  readonly erreur = signal<CoachingError | null>(null);
  /** Patient du filtre actif, lu dans l'adresse (?patientId=7) ; null : tous les programmes. */
  readonly patientId = signal<number | null>(null);
  /** L'adresse contient un patientId illisible : rien n'est chargé. */
  readonly adresseInvalide = signal(false);
  readonly erreurFiltre = signal('');
  readonly aSupprimer = signal<ProgrammeResponse | null>(null);
  readonly suppression = signal(false);
  saisiePatient = '';

  constructor() {
    effect(() => this.noms.ensure(this.programmes().flatMap((p) => [String(p.patientId), String(p.coachId)])));
    combineLatest([this.route.queryParamMap, this.rechargement.pipe(startWith(undefined))])
      .pipe(
        switchMap(([parametres]) => {
          const texte = parametres.get('patientId');
          const patientId = lireEntierPositif(texte);
          const invalide = texte !== null && patientId === null;
          this.saisiePatient = texte ?? '';
          this.patientId.set(patientId);
          this.programmes.set([]);
          this.erreur.set(null);
          this.adresseInvalide.set(invalide);
          this.erreurFiltre.set(invalide ? MESSAGE_FILTRE : '');
          this.chargement.set(!invalide);
          if (invalide) return EMPTY;

          return this.coaching.listerProgrammes(patientId ?? undefined).pipe(
            catchError((e: unknown) => {
              this.erreur.set(versCoachingError(e));
              this.chargement.set(false);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((programmes) => {
        this.programmes.set(programmes);
        this.chargement.set(false);
      });
  }

  filtrer(): void {
    const patientId = lireEntierPositif(this.saisiePatient);
    if (patientId === null) {
      this.erreurFiltre.set(MESSAGE_FILTRE);
      return;
    }
    if (patientId === this.patientId()) this.actualiser();
    else void this.router.navigate([], { relativeTo: this.route, queryParams: { patientId } });
  }

  afficherTous(): void {
    if (this.route.snapshot.queryParamMap.has('patientId')) {
      void this.router.navigate([], { relativeTo: this.route, queryParams: {} });
    } else {
      this.actualiser();
    }
  }

  actualiser(): void {
    this.rechargement.next();
  }

  confirmerSuppression(): void {
    const programme = this.aSupprimer();
    if (programme === null || this.suppression()) return;
    this.suppression.set(true);
    this.coaching.supprimerProgramme(programme.id).subscribe({
      next: () => {
        this.notifications.succes(`Le programme « ${programme.titre} » a été supprimé.`);
        this.terminerSuppression();
      },
      error: (e: unknown) => {
        this.notifications.erreur(versCoachingError(e).message);
        this.terminerSuppression();
      },
    });
  }

  private terminerSuppression(): void {
    this.suppression.set(false);
    this.aSupprimer.set(null);
    this.actualiser();
  }
}
