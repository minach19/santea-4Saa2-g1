import { inject } from '@angular/core';
import { AuthSession } from '../../../core/session/auth-session';

/** Adresse des pages Programmes selon la zone : /admin/programmes pour un administrateur, /coach/programmes sinon. */
export function adresseProgrammes(): string {
  return inject(AuthSession).user()?.role === 'ADMIN' ? '/admin/programmes' : '/coach/programmes';
}
