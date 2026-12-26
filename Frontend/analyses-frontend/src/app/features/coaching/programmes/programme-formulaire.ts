import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  Signal,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, EMPTY, map, startWith, Subject, switchMap } from 'rxjs';

import { AuthSession } from '../../../core/session/auth-session';
import { toIsoDate } from '../../../core/util/dates';
import { IconComponent } from '../../../shared/ui/icon';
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
import { adresseProgrammes } from '../shared/adresse-programmes';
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
type NomChamp = ChampPersonne | 'titre' | 'description' | 'objectifSportif' | 'niveau' | 'dateDebut' | 'dateFin' | 'dureeSemaines' | 'statut';

/** Demain et les deux prochains lundis (sans doublon). */
function debutsProposes(): { libelle: string; date: string }[] {
  const dans = (jours: number) => {
    const d = new Date();
    d.setDate(d.getDate() + jours);
    return toIsoDate(d);
  };
  const lundi = (8 - new Date().getDay()) % 7 || 7;
  return [
    { libelle: 'Demain', date: dans(1) },
    { libelle: 'Lundi prochain', date: dans(lundi) },
    { libelle: 'Lundi suivant', date: dans(lundi + 7) },
  ].filter((d, i, l) => l.findIndex((x) => x.date === d.date) === i);
}

type EtatListe =
  | { etat: 'chargement' }
  | { etat: 'prete'; utilisateurs: Utilisateur[] }
  /** Liste impossible à charger : l'identifiant se saisit à la main. */
  | { etat: 'echec'; message: string };

@Component({
  selector: 'app-programme-formulaire',
  imports: [DatePipe, ErreurChargement, IconComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './programme-formulaire.html',
  styleUrl: './programme-formulaire.css',
})
export class ProgrammeFormulaire {
  private readonly coaching = inject(CoachingService);
  private readonly utilisateurs = inject(UtilisateursService);
  private readonly router = inject(Router);
  readonly base = adresseProgrammes();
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

  /** Aperçu en direct et raccourcis de saisie (affichage uniquement). */
  readonly apercu = toSignal(this.formulaire.valueChanges.pipe(startWith(null), map(() => this.formulaire.getRawValue())), {
    initialValue: this.formulaire.getRawValue(),
  });
  readonly aidesNiveau: Readonly<Record<NiveauProgramme, string>> = {
    DEBUTANT: 'Reprise en douceur',
    INTERMEDIAIRE: 'Pratique régulière',
    AVANCE: 'Entraînement soutenu',
  };
  readonly objectifs = [
    { libelle: 'Remise en forme', icone: 'heart' },
    { libelle: 'Perte de poids', icone: 'flame' },
    { libelle: 'Endurance', icone: 'activity' },
    { libelle: 'Renforcement musculaire', icone: 'dumbbell' },
  ];
  readonly debuts = debutsProposes();
  /** Une barre par semaine dans la frise (24 au plus). */
  readonly semaines = computed(() => {
    const n = Number(this.apercu().dureeSemaines);
    return Number.isInteger(n) && n > 0 ? Array.from({ length: Math.min(n, 24) }, (_, i) => i) : [];
  });

  /** Assistant en trois étapes ; chaque étape connaît les champs qu'elle valide. */
  readonly etapes: readonly { libelle: string; champs: readonly NomChamp[] }[] = [
    { libelle: 'Patient et coach', champs: ['patientId', 'coachId'] },
    { libelle: 'Objectif', champs: ['objectifSportif', 'titre', 'niveau', 'description'] },
    { libelle: 'Période', champs: ['dateDebut', 'dateFin', 'dureeSemaines', 'statut'] },
  ];
  readonly etape = signal(0);
  readonly durees = [4, 8, 12];

  complete(index: number): boolean {
    this.apercu(); // relu à chaque saisie
    return !this.enErreur(index);
  }

  /** Ce qui est déjà choisi dans une étape, affiché dans le bandeau. */
  resume(index: number): string {
    const v = this.apercu();
    if (index === 0) return v.patientId ? this.nomPersonne(0, v.patientId) : 'À choisir';
    if (index === 1) return [v.objectifSportif.trim(), v.niveau && LIBELLES_NIVEAU[v.niveau]].filter(Boolean).join(' · ') || 'À définir';
    return v.dateDebut ? `${v.dateDebut.split('-').reverse().join('/')}${v.dureeSemaines ? ` · ${v.dureeSemaines} sem.` : ''}` : 'À planifier';
  }

  initiales(nom: string): string {
    const lettres = nom.match(/\p{L}+/gu) ?? [];
    return lettres.slice(0, 2).map((m) => m[0].toUpperCase()).join('') || 'N°';
  }

  /** Retour toujours libre ; pour avancer, les étapes précédentes doivent être complètes. */
  aller(index: number): void {
    for (let i = this.etape(); i < index; i++) {
      if (!this.enErreur(i)) continue;
      this.etape.set(i);
      this.etapes[i].champs.forEach((c) => this.formulaire.controls[c].markAsTouched());
      this.allerALaPremiereErreur();
      return;
    }
    if (index === this.etape()) return;
    this.etape.set(index);
    afterNextRender(
      () => {
        const titre = this.element.nativeElement.querySelector<HTMLElement>(`#et-${index}`);
        titre?.focus({ preventScroll: true });
        this.element.nativeElement.querySelector('.studio')?.scrollIntoView({ block: 'nearest' });
      },
      { injector: this.injector },
    );
  }

  continuer(): void {
    this.aller(this.etape() + 1);
  }

  /** Entrée ou bouton principal : étape suivante en création, enregistrement à la dernière étape ou en modification. */
  soumettre(): void {
    if (this.id() === null && this.etape() < this.etapes.length - 1) this.continuer();
    else this.enregistrer();
  }

  private enErreur(index: number): boolean {
    const { champs } = this.etapes[index];
    return (
      champs.some((c) => this.formulaire.controls[c].invalid || !!this.erreursServeur()[c]) ||
      (champs.includes('dateFin') && this.formulaire.hasError('periode'))
    );
  }

  private nomPersonne(index: number, valeur: string): string {
    return this.personnes[index].options().find((o) => o.valeur === valeur)?.nom ?? `N° ${valeur}`;
  }

  /** Date de fin placée pour que la durée calculée fasse exactement `semaines`. */
  choisirDuree(semaines: number): void {
    const debut = this.formulaire.controls.dateDebut.value;
    if (!debut) return;
    const [annee, mois, jour] = debut.split('-').map(Number);
    this.formulaire.controls.dateFin.setValue(toIsoDate(new Date(annee, mois - 1, jour + semaines * 7)));
  }

  /** true : la durée est calculée à partir des dates (champ en lecture seule). */
  readonly dureeCalculee = signal(false);

  /** Identifiants déjà enregistrés dans le programme modifié : proposés même s'ils sont hors liste. */
  private readonly enregistres = signal<Record<ChampPersonne, string> | null>(null);

  readonly personnes = [
    this.creerPersonne('patientId', 'PATIENT', 'patient', 'Ex. 7'),
    this.creerPersonne('coachId', 'COACH', 'coach', 'Ex. 4'),
  ];

  constructor() {
    // Un coach qui crée un programme est proposé d'office ; il peut choisir quelqu'un d'autre.
    const moi = inject(AuthSession).user();
    if (moi?.role === 'COACH' && !inject(ActivatedRoute).snapshot.paramMap.has('id')) this.formulaire.controls.coachId.setValue(String(moi.id));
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
        if (ici) void this.router.navigate([this.base, programme.id]);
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
    const filtre = signal('');
    const options: Signal<{ valeur: string; nom: string; detail: string }[]> = computed(() => {
      const etat = liste();
      const choix = (etat.etat === 'prete' ? etat.utilisateurs : []).map((u) => ({
        valeur: String(u.id),
        nom: u.nom || 'Sans nom',
        detail: `n° ${u.id}`,
      }));
      const actuel = this.enregistres()?.[champ];
      if (actuel && !choix.some((c) => c.valeur === actuel)) {
        choix.unshift({ valeur: actuel, nom: `N° ${actuel}`, detail: 'Valeur actuelle' });
      }
      return choix;
    });

    const visibles = computed(() => {
      const q = filtre().trim().toLowerCase();
      return q ? options().filter((o) => `${o.nom} ${o.detail}`.toLowerCase().includes(q)) : options();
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

    return { champ, libelle, exemple, liste, options, filtre, visibles, charger };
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
    const premiere = this.etapes.findIndex((_, i) => this.enErreur(i));
    if (premiere >= 0) this.etape.set(premiere);
    focusPremiereErreur(this.element.nativeElement, this.injector);
  }
}
