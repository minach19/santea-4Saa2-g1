import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router, RouterStateSnapshot } from '@angular/router';
import { Role } from '../api/user.models';
import { homeOfRole } from '../nav/areas';
import { AuthSession } from './auth-session';

/**
 * Garde de zone : sans session, redirection vers /connexion (avec returnUrl) ; compte sans profil, page dédiée ;
 * avec un autre rôle, retour à sa propre zone. Confort d'affichage uniquement : le backend doit faire respecter les accès.
 */
export function roleGuard(role: Role): CanActivateChildFn {
  return (_route, state: RouterStateSnapshot) => {
    const auth = inject(AuthSession);
    const router = inject(Router);
    if (auth.state() === 'no-profile') return router.createUrlTree(['/compte-incomplet']);
    const user = auth.user();
    if (!user) return router.createUrlTree(['/connexion'], { queryParams: { returnUrl: state.url } });
    if (user.role === role) return true;
    return router.parseUrl(homeOfRole(user.role) ?? '/connexion');
  };
}

/** Pages publiques (connexion, inscription) : un utilisateur déjà connecté est renvoyé vers sa zone. */
export const guestGuard: CanActivateFn = () => {
  const user = inject(AuthSession).user();
  const home = user ? homeOfRole(user.role) : null;
  return home ? inject(Router).parseUrl(home) : true;
};
