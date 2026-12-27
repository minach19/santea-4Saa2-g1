import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal, isDevMode } from '@angular/core';
import { Router } from '@angular/router';
import Keycloak from 'keycloak-js';
import { firstValueFrom } from 'rxjs';
import { isApiError } from '../http/api-error';
import { UserProfile } from '../api/models';
import { Role } from '../api/user.models';
import { DEV_ORIGIN, KEYCLOAK_CONFIG } from './auth.config';
import { roleOf } from './role-of';

/** Utilisateur connecté (profil de user-service + rôle lu dans le jeton). */
export interface SessionUser {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  role: Role;
}

/**
 * - anonymous : personne n'est connecté ;
 * - ready : connecté, profil et rôle connus ;
 * - no-profile : connecté à Keycloak mais sans profil utilisable dans user-service (compte créé sans profil, sans rôle ou suspendu).
 */
export type SessionState = 'anonymous' | 'ready' | 'no-profile';

/** Rafraîchit le jeton s'il expire dans moins de ce nombre de secondes. */
const MIN_VALIDITY_S = 30;

/** Délai maximal de la vérification silencieuse : sans lui, un refus de Keycloak laisse une page blanche. */
const INIT_TIMEOUT_MS = 10_000;

/**
 * Session réelle via Keycloak (code d'autorisation + PKCE, keycloak-js). Les pages de connexion et d'inscription sont celles
 * de Keycloak. Le jeton d'accès vit uniquement en mémoire ; la session survit à un rechargement grâce au cookie SSO de Keycloak
 * (vérification silencieuse), sans aucun jeton dans localStorage ni sessionStorage, et l'application ne voit jamais le mot de passe.
 * Les gardes de rôle construites sur cette session ne sont qu'un confort d'affichage : seul le backend fait respecter les accès.
 */
@Injectable({ providedIn: 'root' })
export class AuthSession {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly keycloak = new Keycloak(KEYCLOAK_CONFIG);

  private readonly _user = signal<SessionUser | null>(null);
  private readonly _state = signal<SessionState>('anonymous');
  private readonly _unavailable = signal(false);
  private readonly _suspended = signal(false);
  readonly user = this._user.asReadonly();
  readonly state = this._state.asReadonly();
  readonly signedIn = computed(() => this._user() !== null);
  /** Vrai si l'administration a suspendu ce compte : user-service refuse alors son profil (403). */
  readonly suspended = this._suspended.asReadonly();
  /** Vrai si Keycloak n'a pas répondu au démarrage : la connexion est alors impossible. */
  readonly unavailable = this._unavailable.asReadonly();

  /** Au démarrage de l'application : reprend la session Keycloak éventuelle (vérification silencieuse). */
  async init(): Promise<void> {
    if (await this.leaveWrongDevOrigin()) return new Promise<never>(() => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const authenticated = await Promise.race([
        this.keycloak.init({
          onLoad: 'check-sso',
          silentCheckSsoRedirectUri: `${location.origin}/silent-check-sso.html`,
          pkceMethod: 'S256',
          checkLoginIframe: false,
        }),
        new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error('Keycloak ne répond pas')), INIT_TIMEOUT_MS))),
      ]);
      if (authenticated) await this.openSession();
    } catch {
      this._unavailable.set(true);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Jeton d'accès courant (null si personne n'est connecté). */
  token(): string | null {
    return this.keycloak.token ?? null;
  }

  hasRole(role: Role): boolean {
    return this._user()?.role === role;
  }

  /** Redirige vers la page de connexion de Keycloak ; au retour, /connexion/retour envoie vers `returnUrl` ou vers la zone du rôle. */
  login(returnUrl?: string): Promise<void> {
    return this.keycloak.login({ redirectUri: this.returnUri(returnUrl), locale: 'fr' });
  }

  /** Redirige vers la page d'inscription de Keycloak (le compte est un compte patient : aucun rôle n'est choisi). */
  register(returnUrl?: string): Promise<void> {
    return this.keycloak.register({ redirectUri: this.returnUri(returnUrl), locale: 'fr' });
  }

  /** Déconnexion : met fin à la session Keycloak et revient à l'accueil. */
  async logout(): Promise<void> {
    this.clear();
    await this.keycloak.logout({ redirectUri: `${location.origin}/connexion` });
  }

  /** Jeton valide pour un appel d'API (renouvelé s'il expire bientôt) ; null si la session ne peut plus être renouvelée. */
  async freshToken(): Promise<string | null> {
    if (!this.keycloak.authenticated) return null;
    try {
      await this.keycloak.updateToken(MIN_VALIDITY_S);
      return this.keycloak.token ?? null;
    } catch {
      return null;
    }
  }

  /** Force un renouvellement (après un 401). Renvoie false si Keycloak refuse. */
  async refresh(): Promise<boolean> {
    if (!this.keycloak.authenticated) return false;
    try {
      await this.keycloak.updateToken(-1);
      return true;
    } catch {
      return false;
    }
  }

  /** Session expirée ou refusée par le backend : on efface et on renvoie vers la connexion. */
  async expire(): Promise<void> {
    const returnUrl = this.router.url;
    this.clear();
    await this.router.navigate(['/connexion'], { queryParams: { returnUrl, expiree: 1 } });
  }

  // ---------------- interne ----------------

  /** En développement, « ng serve » prend un autre port si 4200 est occupé, mais Keycloak y refuse la connexion : on rejoint le site déjà lancé. */
  private async leaveWrongDevOrigin(): Promise<boolean> {
    if (!isDevMode() || location.origin === DEV_ORIGIN || !['localhost', '127.0.0.1'].includes(location.hostname)) return false;
    try {
      await fetch(DEV_ORIGIN, { mode: 'no-cors', signal: AbortSignal.timeout(3000) });
    } catch {
      return false;
    }
    location.replace(DEV_ORIGIN + location.pathname + location.search + location.hash);
    return true;
  }

  private async openSession(): Promise<void> {
    const role = roleOf(this.keycloak.tokenParsed?.realm_access?.roles ?? []);
    if (!role) {
      this._state.set('no-profile');
      return;
    }
    try {
      const profile = await firstValueFrom(this.http.get<UserProfile>('/api/users/me'));
      this._user.set({ id: profile.id, nom: profile.nom, prenom: profile.prenom, email: profile.email, role });
      this._state.set('ready');
    } catch (e: unknown) {
      this._suspended.set(isApiError(e) && e.status === 403);
      this._state.set('no-profile');
    }
  }

  private clear(): void {
    this._user.set(null);
    this._state.set('anonymous');
  }

  private returnUri(returnUrl?: string): string {
    const base = `${location.origin}/connexion/retour`;
    return returnUrl ? `${base}?returnUrl=${encodeURIComponent(returnUrl)}` : base;
  }
}
