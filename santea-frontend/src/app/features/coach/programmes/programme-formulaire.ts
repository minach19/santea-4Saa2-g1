import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  Signal,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, EMPTY, startWith, Subject, switchMap } from 'rxjs';

import { CoachingError, versCoachingError } from '../coaching-error';
import { LIBELLES_NIVEAU, LIBELLES_STATUT_PROGRAMME } from '../coaching.labels';
import {
  NiveauProgramme,
  NIVEAUX_PROGRAMME,
  ProgrammeRequest,
  ProgrammeResponse,
  StatutProgramme,
  STATUTS_PROGRAMME,
} from '../coaching.models';
import { CoachingService } from '../coaching.service';
import { lireEntierPositif } from '../shared/entier';
import { ErreurChargement } from '../shared/erreur-chargement';
import { focusPremiereErreur } from '../shared/focus';
import { NotificationService } from '../shared/notification.service';
import { ENTIER_JAVA_MAX, entierPositif, messageValidation, nonVide } from '../shared/validateurs';
import { RoleUtilisateur, Utilisateur, UtilisateursService } from '../utilisateurs.service';
import { adresseProgrammeInvalide } from './adresse-invalide';

/**
 * Semaines entre deux dates AAAA-MM-JJ, arrondies au supérieur, au moins 1 (même règle que Coaching).
 * null si une date manque ou si la fin précède le début.
 */
export function dureeEnSemaines(debut: string, fin: string): number | null {
  if (!debut || !fin || fin < debut) return null;
  const jours = Math.round((Date.parse(fin) - Date.parse(debut)) / 86_400_000);
  return Number.isFinite(jours) ? Math.max(1, Math.ceil(jours / 7)) : null;
}

/** dateFin absente, ou égale/postérieure à dateDebut (dates AAAA-MM-JJ, comparables en texte). */
function periodeValide(groupe: AbstractControl): ValidationErrors | null {
  const { dateDebut, dateFin } = groupe.value as { dateDebut: string; dateFin: string };
  return dateDebut && dateFin && dateFin < dateDebut ? { periode: true } : null;
}

type ChampPersonne = 'patientId' | 'coachId';

type EtatListe =
  | { etat: 'chargement' }
  | { etat: 'prete'; utilisateurs: Utilisateur[] }
  /** Liste impossible à charger : l'identifiant se saisit à la main. */
  | { etat: 'echec'; message: string };

@Component({
  selector: 'app-programme-formulaire',
  imports: [ErreurChargement, ReactiveFormsModule, RouterLink],
  templateUrl: './programme-formulaire.html',
  styleUrl: './programme-formulaire.css',
})
export class ProgrammeFormulaire {
  private readonly coaching = inject(CoachingService);
  private readonly utilisateurs = inject(UtilisateursService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly element: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly rechargement = new Subject<void>();

  readonly niveaux = NIVEAUX_PROGRAMME.map((valeur) => ({
    valeur,
    libelle: LIBELLES_NIVEAU[valeur],
  }));
  readonly statuts = STATUTS_PROGRAMME.map((valeur) => ({
    valeur,
    libelle: LIBELLES_STATUT_PROGRAMME[valeur],
  }));

  /** Identifiant du programme modifié ; null en création. */
  readonly id = signal<number | null>(null);
  readonly chargement = signal(false);
  readonly erreurChargement = signal<CoachingError | null>(null);
  readonly enregistrement = signal(false);
  readonly erreurEnvoi = signal<CoachingError | null>(null);
  /** Erreurs renvoyées par le serveur, par champ ; effacées dès que le champ est corrigé. */
  readonly erreursServeur = signal<Readonly<Record<string, string>>>({});

  readonly formulaire = inject(NonNullableFormBuilder).group(
    {
      patientId: ['', entierPositif(Number.MAX_SAFE_INTEGER)],
      coachId: ['', entierPositif(Number.MAX_SAFE_INTEGER)],
      titre: ['', [nonVide, Validators.maxLength(150)]],
      description: ['', Validators.maxLength(1000)],
      objectifSportif: ['', [nonVide, Validators.maxLength(255)]],
      niveau: ['' as NiveauProgramme | '', nonVide],
      dateDebut: ['', nonVide],
      dateFin: [''],
      dureeSemaines: ['', entierPositif(ENTIER_JAVA_MAX)],
      statut: ['EN_PREPARATION' as StatutProgramme],
    },
    { validators: periodeValide },
  );

  /** true : la durée est calculée à partir des dates (champ en lecture seule). */
  readonly dureeCalculee = signal(false);

  /** Identifiants déjà enregistrés dans le programme modifié : proposés même s'ils sont hors liste. */
  private readonly enregistres = signal<Record<ChampPersonne, string> | null>(null);

  readonly personnes = [
    this.creerPersonne('patientId', 'PATIENT', 'patient', 'Ex. 7'),
    this.creerPersonne('coachId', 'COACH', 'coach', 'Ex. 4'),
  ];

  constructor() {
    this.personnes.forEach((p) => p.charger());

    for (const [nom, controle] of Object.entries(this.formulaire.controls)) {
      (controle as AbstractControl).valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
        // La cohérence des dates dépend des deux champs.
        this.oublierErreurs(nom === 'dateDebut' ? ['dateDebut', 'dateFin'] : [nom]);
      });
    }

    // Avec une date de fin, la durée se déduit des dates (le serveur applique la même règle).
    const { dateDebut, dateFin, dureeSemaines } = this.formulaire.controls;
    combineLatest([dateDebut.valueChanges.pipe(startWith(dateDebut.value)),
      dateFin.valueChanges.pipe(startWith(dateFin.value))])
      .pipe(takeUntilDestroyed())
      .subscribe(([debut, fin]) => {
        const semaines = dureeEnSemaines(debut, fin);
        this.dureeCalculee.set(semaines !== null);
        if (semaines !== null && dureeSemaines.value !== String(semaines)) {
          dureeSemaines.setValue(String(semaines));
        }
      });

    combineLatest([inject(ActivatedRoute).paramMap, this.rechargement.pipe(startWith(undefined))])
      .pipe(
        switchMap(([parametres]) => {
          this.erreurChargement.set(null);
          this.erreurEnvoi.set(null);
          if (!parametres.has('id')) return EMPTY;
          const id = lireEntierPositif(parametres.get('id'));
          this.id.set(id);
          if (id === null) {
            this.erreurChargement.set(adresseProgrammeInvalide());
            return EMPTY;
          }
          this.chargement.set(true);
          return this.coaching.trouverProgramme(id).pipe(
            catchError((e: unknown) => {
              this.erreurChargement.set(versCoachingError(e));
              this.chargement.set(false);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((programme) => {
        this.remplir(programme);
        this.chargement.set(false);
      });
  }

  recharger(): void {
    this.rechargement.next();
  }

  /** Message à afficher sous un champ, ou chaîne vide. */
  messageChamp(nom: keyof typeof this.formulaire.controls): string {
    const serveur = this.erreursServeur()[nom];
    if (serveur) return serveur;

    const controle: AbstractControl = this.formulaire.controls[nom];
    const message = messageValidation(controle);
    if (message) return message;
    if (nom === 'dateFin' && controle.touched && this.formulaire.hasError('periode')) {
      return 'La date de fin doit être égale ou postérieure à la date de début.';
    }
    return '';
  }

  enregistrer(): void {
    if (this.enregistrement()) return;
    this.notifications.fermer();
    this.erreurEnvoi.set(null);
    this.erreursServeur.set({});
    this.formulaire.markAllAsTouched();
    if (this.formulaire.invalid) {
      this.allerALaPremiereErreur();
      return;
    }

    this.enregistrement.set(true);
    const id = this.id();
    const corps = this.lireFormulaire();
    const appel =
      id === null
        ? this.coaching.creerProgramme(corps)
        : this.coaching.modifierProgramme(id, corps);
    appel.subscribe({
      next: (programme) => {
        const action = id === null ? 'créé' : 'modifié';
        // Page quittée entre-temps : on informe sans changer de page.
        const ici = !this.destroyRef.destroyed;
        this.notifications.succes(`Le programme « ${programme.titre} » a été ${action}.`, ici);
        if (ici) void this.router.navigate(['/coach/programmes', programme.id]);
      },
      error: (e: unknown) => {
        const erreur = versCoachingError(e);
        if (this.destroyRef.destroyed) {
          this.notifications.erreur(`Programme non enregistré : ${erreur.message}`);
          return;
        }
        this.enregistrement.set(false);
        this.erreurEnvoi.set(erreur);
        this.erreursServeur.set(erreur.champs);
        this.allerALaPremiereErreur();
      },
    });
  }

  private creerPersonne(
    champ: ChampPersonne,
    role: RoleUtilisateur,
    libelle: string,
    exemple: string,
  ) {
    const liste = signal<EtatListe>({ etat: 'chargement' });
    const options: Signal<{ valeur: string; libelle: string }[]> = computed(() => {
      const etat = liste();
      const choix = (etat.etat === 'prete' ? etat.utilisateurs : []).map((u) => ({
        valeur: String(u.id),
        libelle: `${u.nom || 'Sans nom'} (n° ${u.id})`,
      }));
      const actuel = this.enregistres()?.[champ];
      if (actuel && !choix.some((c) => c.valeur === actuel)) {
        choix.unshift({ valeur: actuel, libelle: `N° ${actuel} (valeur actuelle)` });
      }
      return choix;
    });

    const charger = () => {
      liste.set({ etat: 'chargement' });
      this.utilisateurs
        .lister(role)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (utilisateurs) => {
            liste.set({ etat: 'prete', utilisateurs });
            // Saisi à la main avant « Réessayer » mais absent de la liste : à choisir de nouveau.
            const controle = this.formulaire.controls[champ];
            const valeur = controle.value.trim();
            const connue = options().some((o) => o.valeur === valeur);
            if (valeur !== controle.value || !connue) controle.setValue(connue ? valeur : '');
          },
          error: (e: Error) => liste.set({ etat: 'echec', message: e.message }),
        });
    };

    return { champ, libelle, exemple, liste, options, charger };
  }

  private lireFormulaire(): ProgrammeRequest {
    const v = this.formulaire.getRawValue();
    return {
      patientId: Number(v.patientId.trim()),
      coachId: Number(v.coachId.trim()),
      titre: v.titre.trim(),
      description: v.description.trim() || null,
      objectifSportif: v.objectifSportif.trim(),
      niveau: v.niveau as NiveauProgramme, // non vide : validé avant l'envoi
      dateDebut: v.dateDebut,
      dateFin: v.dateFin || null,
      dureeSemaines: Number(v.dureeSemaines.trim()),
      statut: v.statut,
    };
  }

  private remplir(p: ProgrammeResponse): void {
    this.enregistres.set({ patientId: String(p.patientId), coachId: String(p.coachId) });
    this.formulaire.reset({
      patientId: String(p.patientId),
      coachId: String(p.coachId),
      titre: p.titre,
      description: p.description ?? '',
      objectifSportif: p.objectifSportif,
      niveau: p.niveau,
      dateDebut: p.dateDebut,
      dateFin: p.dateFin ?? '',
      dureeSemaines: String(p.dureeSemaines),
      statut: p.statut,
    });
  }

  private oublierErreurs(noms: string[]): void {
    const restantes = Object.entries(this.erreursServeur()).filter(([nom]) => !noms.includes(nom));
    this.erreursServeur.set(Object.fromEntries(restantes));
  }

  private allerALaPremiereErreur(): void {
    focusPremiereErreur(this.element.nativeElement, this.injector);
  }
}
