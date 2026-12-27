import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthSession } from '../../../core/session/auth-session';
import { AuthLayoutComponent } from '../../../shared/ui/auth-layout';
import { IconComponent } from '../../../shared/ui/icon';

/**
 * Compte connecté à Keycloak mais suspendu, sans profil ou sans espace utilisable : user-service n'offre aucun moyen de créer un profil
 * à l'inscription, un administrateur doit le créer. L'utilisateur peut seulement se déconnecter.
 */
@Component({
  selector: 'app-compte-incomplet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AuthLayoutComponent, IconComponent],
  styleUrl: '../auth-page.css',
  template: `
    <app-auth-layout>
      @if (auth.suspended()) {
      <h1>Votre compte est suspendu</h1>
      <p class="lead">Vous ne pouvez plus accéder à votre espace SANTÉA pour le moment. Vos données sont conservées.</p>
      <p class="banner info" role="status"><app-icon name="info" size="sm" /> <span>Contactez l’administrateur pour réactiver votre compte.</span></p>
      } @else {
      <h1>Votre compte n’est pas encore prêt</h1>
      <p class="lead">Votre connexion a réussi, mais votre profil n’est pas encore activé dans SANTÉA (ou votre rôle n’a pas encore d’espace disponible).</p>
      <p class="banner info" role="status"><app-icon name="info" size="sm" /> <span>Contactez l’administrateur pour finaliser votre compte, puis reconnectez-vous.</span></p>
      }
      <button type="button" class="btn btn-primary wide" (click)="auth.logout()">Se déconnecter</button>
    </app-auth-layout>
  `,
})
export class CompteIncompletPage {
  protected readonly auth = inject(AuthSession);
}
