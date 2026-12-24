/**
 * Keycloak de développement. Contrairement aux appels d'API (URL relatives via le proxy), la connexion par redirection
 * (code d'autorisation + PKCE) exige l'adresse réelle de Keycloak : c'est la seule URL absolue de l'application.
 * Le client « santea-frontend » doit accepter http://localhost:4200 comme redirection et origine web (voir le realm).
 */
export const KEYCLOAK_CONFIG = {
  url: 'http://localhost:8180',
  realm: 'santea',
  clientId: 'santea-frontend',
} as const;

/** Seule adresse de développement acceptée par Keycloak. */
export const DEV_ORIGIN = 'http://localhost:4200';
