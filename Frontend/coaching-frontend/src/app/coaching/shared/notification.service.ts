import { Injectable, signal } from '@angular/core';

export interface Notification {
  type: 'succes' | 'erreur';
  texte: string;
}

/** Message affiché en haut de page, effacé au changement de page. */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  readonly message = signal<Notification | null>(null);
  private garder = false;

  /** `pageSuivante` : le message reste affiché après la prochaine navigation. */
  succes(texte: string, pageSuivante = false): void {
    this.message.set({ type: 'succes', texte });
    this.garder = pageSuivante;
  }

  erreur(texte: string): void {
    this.message.set({ type: 'erreur', texte });
    this.garder = false;
  }

  fermer(): void {
    this.message.set(null);
  }

  surNavigation(): void {
    if (this.garder) this.garder = false;
    else this.message.set(null);
  }
}
