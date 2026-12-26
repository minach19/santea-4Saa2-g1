import {
  AfterViewInit,
  Component,
  ElementRef,
  input,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';

/** Échelle RPE (effort ressenti) de 1 à 10. */
export const ECHELLE_RPE: { valeur: number; libelle: string }[] = [
  { valeur: 1, libelle: 'Très facile' },
  { valeur: 2, libelle: 'Facile' },
  { valeur: 3, libelle: 'Facile' },
  { valeur: 4, libelle: 'Modéré' },
  { valeur: 5, libelle: 'Modéré' },
  { valeur: 6, libelle: 'Soutenu' },
  { valeur: 7, libelle: 'Difficile' },
  { valeur: 8, libelle: 'Très difficile' },
  { valeur: 9, libelle: 'Très difficile' },
  { valeur: 10, libelle: 'Épuisant' },
];

/**
 * Fenêtre « Séance réalisée » : le coach note l'effort ressenti par le patient (RPE 1 à 10),
 * ou valide sans le noter. Le ressenti peut déclencher l'ajustement des séances à venir.
 */
@Component({
  selector: 'app-evaluation-seance',
  template: `
    <dialog #fenetre aria-labelledby="rpe-titre" (cancel)="surEchap($event)">
      <h2 id="rpe-titre">Séance réalisée : effort ressenti ?</h2>
      <p>
        « {{ titre() }} ». Notez l'effort ressenti par le patient de 1 (très facile) à 10 (épuisant).
        Deux efforts de 8 ou plus d'affilée baissent l'intensité des séances à venir ; deux de 4 ou
        moins l'augmentent.
      </p>
      <div class="echelle" role="radiogroup" aria-label="Effort ressenti de 1 à 10">
        @for (n of echelle; track n.valeur) {
          <button
            type="button"
            role="radio"
            class="note note-{{ n.valeur }}"
            [class.choisie]="choix() === n.valeur"
            [attr.aria-checked]="choix() === n.valeur"
            [attr.title]="n.libelle"
            [disabled]="enCours()"
            (click)="choix.set(n.valeur)"
          >
            {{ n.valeur }}
          </button>
        }
      </div>
      <p class="libelle">{{ choix() === null ? 'Aucune note choisie' : choix() + ' / 10 : ' + echelle[choix()! - 1].libelle }}</p>
      <div class="actions">
        <button type="button" class="bouton" [disabled]="enCours()" (click)="annuler.emit()">Annuler</button>
        <button type="button" class="bouton" [disabled]="enCours()" (click)="valider.emit(null)">
          Sans noter
        </button>
        <button
          type="button"
          class="bouton bouton-principal"
          [disabled]="enCours() || choix() === null"
          (click)="valider.emit(choix())"
        >
          {{ enCours() ? 'Enregistrement…' : 'Enregistrer' }}
        </button>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(500px, calc(100% - 32px));
      padding: 26px;
      border: 1px solid var(--border);
      border-radius: 15px;
      background: var(--surface);
      color: var(--text);
      box-shadow: var(--shadow-3);
    }
    dialog::backdrop {
      background: var(--overlay);
    }
    p {
      margin: 10px 0 16px;
      color: var(--muted);
      font-size: 14px;
      line-height: 1.6;
    }
    .echelle {
      display: grid;
      grid-template-columns: repeat(10, 1fr);
      gap: 6px;
    }
    .note {
      min-height: 40px;
      border: 1px solid var(--border);
      border-radius: 9px;
      background: var(--surface-2);
      color: var(--text);
      font-weight: 700;
      cursor: pointer;
    }
    .note-8, .note-9, .note-10 {
      border-color: var(--danger);
    }
    .note-1, .note-2, .note-3, .note-4 {
      border-color: var(--success);
    }
    .note.choisie {
      background: var(--navy);
      border-color: var(--navy);
      color: #fff;
    }
    .libelle {
      margin: 10px 0 20px;
      font-weight: 650;
      color: var(--text);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class EvaluationSeance implements AfterViewInit, OnDestroy {
  readonly titre = input.required<string>();
  readonly enCours = input(false);
  /** Note choisie (1 à 10), ou null pour « Sans noter ». */
  readonly valider = output<number | null>();
  readonly annuler = output<void>();

  readonly echelle = ECHELLE_RPE;
  readonly choix = signal<number | null>(null);

  private readonly fenetre = viewChild.required<ElementRef<HTMLDialogElement>>('fenetre');
  private readonly origine = document.activeElement;

  ngAfterViewInit(): void {
    this.fenetre().nativeElement.showModal();
  }

  ngOnDestroy(): void {
    if (this.origine instanceof HTMLElement && this.origine.isConnected) this.origine.focus();
  }

  surEchap(evenement: Event): void {
    evenement.preventDefault();
    if (!this.enCours()) this.annuler.emit();
  }
}
