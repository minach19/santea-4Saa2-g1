import { ROLES, Role } from '../api/user.models';

/** Ordre de priorité quand un compte porte plusieurs rôles. */
const PRIORITY: readonly Role[] = ['ADMIN', 'MEDECIN', 'NUTRITIONNISTE', 'COACH', 'PHARMACIEN', 'PATIENT'];

/** Rôle applicatif d'après les rôles du realm Keycloak (realm_access.roles du jeton), ou null s'il n'en porte aucun. */
export function roleOf(realmRoles: readonly string[]): Role | null {
  return PRIORITY.find((r) => ROLES.includes(r) && realmRoles.includes(r)) ?? null;
}
