import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthSession } from '../../../core/session/auth-session';
import { AuthLayoutComponent } from '../../../shared/ui/auth-layout';
import { IconComponent } from '../../../shared/ui/icon';

/**
 * Entrée vers la connexion ou l'inscription (mode donné par les données de route). Les formulaires eux-mêmes sont ceux de
 * Keycloak (code d'autorisation + PKCE) : l'application ne manipule jamais le mot de passe.
 */
@Component({
  selector: 'app-entree',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AuthLayoutComponent, IconComponent],
  templateUrl: './entree.html',
  styleUrl: '../auth-page.css',
})
export class EntreePage {
  /** Donnée de route : « login » ou « register ». */
  readonly mode = input.required<'login' | 'register'>();

  protected readonly auth = inject(AuthSession);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  protected readonly redirecting = signal(false);
  protected readonly expiree = computed(() => this.params().get('expiree') === '1');
  private readonly returnUrl = computed(() => this.params().get('returnUrl') ?? undefined);

  protected async go(kind: 'login' | 'register'): Promise<void> {
    this.redirecting.set(true);
    try {
      await (kind === 'login' ? this.auth.login(this.returnUrl()) : this.auth.register(this.returnUrl()));
    } catch {
      this.redirecting.set(false);
    }
  }
}
