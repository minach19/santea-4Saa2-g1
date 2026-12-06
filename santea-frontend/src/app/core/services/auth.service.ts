
import { Injectable } from '@angular/core';
import Keycloak from 'keycloak-js';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private keycloak = new Keycloak({
    url: 'http://localhost:8180',
    realm: 'santea',
    clientId: 'santea-angular'
  });

  private initialized = false;

  async init(): Promise<boolean> {
    if (this.initialized) {
      return this.keycloak.authenticated ?? false;
    }

    const authenticated = await this.keycloak.init({
      onLoad: 'check-sso',
      pkceMethod: 'S256',
      checkLoginIframe: false
    });

    this.initialized = true;

    return authenticated;
  }

  async login(): Promise<void> {
    await this.keycloak.login({
      redirectUri: window.location.origin
    });
  }

  async logout(): Promise<void> {
    await this.keycloak.logout({
      redirectUri: window.location.origin
    });
  }

  isAuthenticated(): boolean {
    return this.keycloak.authenticated ?? false;
  }

  getToken(): string | undefined {
    return this.keycloak.token;
  }

  getUserId(): string | undefined {
    return this.keycloak.tokenParsed?.sub;
  }

  async getValidToken(): Promise<string | undefined> {
    if (!this.initialized) {
      await this.init();
    }

    if (!this.isAuthenticated()) {
      return undefined;
    }

    try {
      await this.keycloak.updateToken(30);
      return this.keycloak.token;
    } catch (error) {
      console.error('Erreur actualisation token Keycloak:', error);
      return undefined;
    }
  }

  getRoles(): string[] {
    const tokenParsed = this.keycloak.tokenParsed as any;

    return tokenParsed?.realm_access?.roles ?? [];
  }

  getUserRole(): string | undefined {
    const roles = this.getRoles();

    if (roles.includes('NUTRITIONIST')) {
      return 'NUTRITIONIST';
    }

    if (roles.includes('DOCTOR')) {
      return 'DOCTOR';
    }

    if (roles.includes('PATIENT')) {
      return 'PATIENT';
    }

    return undefined;
  }
}
