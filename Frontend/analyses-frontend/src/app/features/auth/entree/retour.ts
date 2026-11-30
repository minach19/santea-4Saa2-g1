import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { homeOfRole } from '../../../core/nav/areas';
import { AuthSession } from '../../../core/session/auth-session';

/**
 * Retour de Keycloak après connexion : envoie vers returnUrl s'il reste dans la zone du rôle, sinon vers la zone du rôle.
 * Sans session (connexion annulée), renvoie vers la page de connexion.
 */
@Component({
  selector: 'app-retour',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p class="sr-only" role="status">Connexion en cours…</p>`,
})
export class RetourPage {
  constructor() {
    const auth = inject(AuthSession);
    const router = inject(Router);
    const returnUrl = inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl');
    const user = auth.user();

    if (auth.state() === 'no-profile') void router.navigate(['/compte-incomplet'], { replaceUrl: true });
    else if (!user) void router.navigate(['/connexion'], { replaceUrl: true });
    else {
      const home = homeOfRole(user.role);
      if (!home) void router.navigate(['/compte-incomplet'], { replaceUrl: true });
      else {
        const inZone = returnUrl && (returnUrl === home || returnUrl.startsWith(home + '/') || returnUrl.startsWith(home + '?'));
        void router.navigateByUrl(inZone ? returnUrl : home, { replaceUrl: true });
      }
    }
  }
}
