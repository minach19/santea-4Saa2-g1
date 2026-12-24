import { afterNextRender, Injector } from '@angular/core';

/** Donne le focus au premier élément trouvé, une fois la page mise à jour. */
export function focusApresRendu(
  racine: HTMLElement,
  injector: Injector,
  ...selecteurs: string[]
): void {
  afterNextRender(
    () => {
      for (const selecteur of selecteurs) {
        const cible = racine.querySelector<HTMLElement>(selecteur);
        if (cible) {
          cible.focus();
          cible.scrollIntoView({ block: 'center' });
          return;
        }
      }
    },
    { injector },
  );
}

/** Après un envoi refusé : premier champ en erreur, sinon le message général. */
export function focusPremiereErreur(racine: HTMLElement, injector: Injector): void {
  focusApresRendu(racine, injector, '[aria-invalid="true"]', '.notice-error');
}
