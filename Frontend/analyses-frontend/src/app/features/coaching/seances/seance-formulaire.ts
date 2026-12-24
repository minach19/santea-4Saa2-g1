import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { CoachingError, versCoachingError } from '../coaching-error';
import { LIBELLES_INTENSITE, LIBELLES_STATUT_SEANCE } from '../coaching.labels';
import {
  INTENSITES_SEANCE,
  IntensiteSeance,
  ProgrammeResponse,
  SeanceRequest,
  SeanceResponse,
  STATUTS_SEANCE,
  StatutSeance,
} from '../coaching.models';
import { CoachingService } from '../coaching.service';
import {
  depuisChampDateHeure,
  estDansLaPeriode,
  periodeFr,
  versChampDateHeure,
} from '../shared/dates';
import { focusApresRendu, focusPremiereErreur } from '../shared/focus';
import { NotificationService } from '../shared/notification.service';
import { ENTIER_JAVA_MAX, entierPositif, messageValidation, nonVide } from '../shared/validateurs';

function capitaliser(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** Création (seance absente) ou modification d'une séance du programme. */
@Component({
  selector: 'app-seance-formulaire',
  imports: [ReactiveFormsModule],
  templateUrl: './seance-formulaire.html',
  styleUrl: './seance-formulaire.css',
})
export class SeanceFormulaire implements OnInit {
  private readonly coaching = inject(CoachingService);
  private readonly notifications = inject(NotificationService);
  private readonly element: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  readonly programme = input.required<ProgrammeResponse>();
  readonly seance = input<SeanceResponse | null>(null);
  readonly enregistree = output<SeanceResponse>();
  readonly annuler = output<void>();
  /** La séance ou le programme n'existe plus. */
  readonly introuvable = output<CoachingError>();

  readonly intensites = INTENSITES_SEANCE.map((valeur) => ({
    valeur,
    libelle: capitaliser(LIBELLES_INTENSITE[valeur]),
  }));
  readonly statuts = STATUTS_SEANCE.map((valeur) => ({
    valeur,
    libelle: LIBELLES_STATUT_SEANCE[valeur],
  }));

  readonly periode = computed(() =>
    periodeFr(this.programme().dateDebut, this.programme().dateFin),
  );
  readonly dateMin = computed(() => `${this.programme().dateDebut}T00:00`);
  readonly dateMax = computed(() => {
    const fin = this.programme().dateFin;
    return fin === null ? null : `${fin}T23:59`;
  });

  readonly enregistrement = signal(false);
  readonly erreurEnvoi = signal<CoachingError | null>(null);
  /** Erreurs renvoyées par le serveur, par champ ; effacées dès que le champ est corrigé. */
  readonly erreursServeur = signal<Readonly<Record<string, string>>>({});

  readonly formulaire = inject(NonNullableFormBuilder).group({
    titre: ['', [nonVide, Validators.maxLength(150)]],
    description: ['', Validators.maxLength(1000)],
    datePrevue: ['', [nonVide, (c: AbstractControl<string>) => this.validerDate(c)]],
    duree: ['', entierPositif(ENTIER_JAVA_MAX)],
    intensite: ['' as IntensiteSeance | '', nonVide],
    statut: ['PLANIFIEE' as StatutSeance],
  });

  constructor() {
    for (const [nom, controle] of Object.entries(this.formulaire.controls)) {
      (controle as AbstractControl).valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
        const { [nom]: _, ...restantes } = this.erreursServeur();
        this.erreursServeur.set(restantes);
      });
    }
  }

  ngOnInit(): void {
    const s = this.seance();
    if (s) {
      this.formulaire.reset({
        titre: s.titre,
        description: s.description ?? '',
        datePrevue: versChampDateHeure(s.datePrevue),
        duree: String(s.duree),
        intensite: s.intensite,
        statut: s.statut,
      });
    }
    focusApresRendu(this.element.nativeElement, this.injector, '#seance-titre');
  }

  /** Message à afficher sous un champ, ou chaîne vide. */
  messageChamp(nom: keyof typeof this.formulaire.controls): string {
    const serveur = this.erreursServeur()[nom];
    if (serveur) return serveur;
    const controle: AbstractControl = this.formulaire.controls[nom];
    if (nom === 'datePrevue' && controle.touched) {
      // Un champ datetime-local à moitié rempli a une valeur vide.
      if (controle.hasError('nonVide')) return 'La date et l’heure sont obligatoires.';
      if (controle.hasError('dateHeure')) return 'Saisissez une date et une heure valides.';
      if (controle.hasError('periode')) {
        return `La date doit être comprise dans la période du programme : ${this.periode()}.`;
      }
    }
    return messageValidation(controle);
  }

  enregistrer(): void {
    if (this.enregistrement()) return;
    this.notifications.fermer();
    this.erreurEnvoi.set(null);
    this.erreursServeur.set({});
    this.formulaire.markAllAsTouched();
    const datePrevue = depuisChampDateHeure(this.formulaire.controls.datePrevue.value);
    if (this.formulaire.invalid || datePrevue === null) {
      focusPremiereErreur(this.element.nativeElement, this.injector);
      return;
    }

    this.enregistrement.set(true);
    const corps = this.lireFormulaire(datePrevue);
    const seance = this.seance();
    const appel = seance
      ? this.coaching.modifierSeance(seance.id, corps)
      : this.coaching.creerSeance(this.programme().id, corps);
    appel.subscribe({
      next: (resultat) => {
        if (!this.destroyRef.destroyed) this.enregistree.emit(resultat);
      },
      error: (e: unknown) => {
        if (this.destroyRef.destroyed) return; // page quittée entre-temps
        const erreur = versCoachingError(e);
        this.enregistrement.set(false);
        if (erreur.type === 'introuvable') {
          this.introuvable.emit(erreur);
          return;
        }
        this.erreurEnvoi.set(erreur);
        this.erreursServeur.set(erreur.champs);
        focusPremiereErreur(this.element.nativeElement, this.injector);
      },
    });
  }

  private validerDate(c: AbstractControl<string>) {
    if (c.value === '') return null; // déjà signalé par nonVide
    const dateHeure = depuisChampDateHeure(c.value);
    if (dateHeure === null) return { dateHeure: true };
    const { dateDebut, dateFin } = this.programme();
    return estDansLaPeriode(dateHeure, dateDebut, dateFin) ? null : { periode: true };
  }

  private lireFormulaire(datePrevue: string): SeanceRequest {
    const v = this.formulaire.getRawValue();
    return {
      titre: v.titre.trim(),
      description: v.description.trim() || null,
      datePrevue,
      duree: Number(v.duree.trim()),
      intensite: v.intensite as IntensiteSeance, // non vide : validé avant l'envoi
      statut: v.statut,
    };
  }
}
