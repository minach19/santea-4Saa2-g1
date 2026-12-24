import { AbstractControl, ValidationErrors } from '@angular/forms';

import { lireEntierPositif } from './entier';

/** Valeur maximale d'un Integer Java. */
export const ENTIER_JAVA_MAX = 2_147_483_647;

/** Comme @NotBlank côté Java. */
export function nonVide(c: AbstractControl<string>): ValidationErrors | null {
  return c.value.trim() === '' ? { nonVide: true } : null;
}

export function entierPositif(max: number) {
  return (c: AbstractControl<string>): ValidationErrors | null => {
    if (c.value.trim() === '') return { nonVide: true };
    const nombre = lireEntierPositif(c.value);
    return nombre === null || nombre > max ? { entier: true } : null;
  };
}

/** Message des validateurs communs, ou chaîne vide si le champ est valide ou pas encore touché. */
export function messageValidation(controle: AbstractControl): string {
  if (!controle.touched) return '';
  if (controle.hasError('nonVide')) return 'Ce champ est obligatoire.';
  if (controle.hasError('entier')) return 'Saisissez un nombre entier strictement positif.';
  const longueur = controle.getError('maxlength') as { requiredLength: number } | null;
  return longueur ? `${longueur.requiredLength} caractères au maximum.` : '';
}
