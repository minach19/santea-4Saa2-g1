import {
  AfterViewInit,
  Component,
  ElementRef,
  input,
  OnDestroy,
  output,
  viewChild,
} from '@angular/core';

/** Fenêtre de confirmation accessible (élément <dialog> natif), ouverte dès son affichage. */
@Component({
  selector: 'app-confirm-dialog',
  template: `
    <dialog
      #fenetre
      aria-labelledby="confirm-titre"
      aria-describedby="confirm-message"
      (cancel)="surEchap($event)"
    >
      <h2 id="confirm-titre">{{ titre() }}</h2>
      <p id="confirm-message">{{ message() }}</p>
      <div class="actions">
        <button
          type="button"
          class="bouton"
          autofocus
          [disabled]="enCours()"
          (click)="annuler.emit()"
        >
          Annuler
        </button>
        <button
          type="button"
          class="bouton"
          [class.bouton-danger-plein]="danger()"
          [class.bouton-principal]="!danger()"
          [disabled]="enCours()"
          (click)="confirmer.emit()"
        >
          {{ enCours() ? actionEnCours() : action() }}
        </button>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(440px, calc(100% - 32px));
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
      margin: 10px 0 22px;
      color: var(--muted);
      font-size: 14px;
      line-height: 1.6;
      overflow-wrap: anywhere;
    }
    .actions {
      justify-content: flex-end;
    }
  `,
})
export class ConfirmDialog implements AfterViewInit, OnDestroy {
  readonly titre = input.required<string>();
  readonly message = input.required<string>();
  readonly enCours = input(false);
  /** Bouton de confirmation : « Supprimer » (rouge) par défaut. */
  readonly action = input('Supprimer');
  readonly actionEnCours = input('Suppression…');
  readonly danger = input(true);
  readonly confirmer = output<void>();
  readonly annuler = output<void>();

  private readonly fenetre = viewChild.required<ElementRef<HTMLDialogElement>>('fenetre');

  /** Élément qui a ouvert la fenêtre : il reprend le focus à la fermeture. */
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
