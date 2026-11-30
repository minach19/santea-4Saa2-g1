import { Role } from '../../core/api/user.models';

/** Teinte du badge de rôle (identification visuelle, sans jugement). */
export const ROLE_TONE: Readonly<Record<Role, 'info' | 'success' | 'warning' | 'plain'>> = {
  PATIENT: 'info',
  MEDECIN: 'success',
  NUTRITIONNISTE: 'success',
  COACH: 'success',
  PHARMACIEN: 'success',
  ADMIN: 'warning',
};

/**
 * Message d'erreur d'une écriture sur user-service : 401 et 403 viennent de la sécurité Keycloak (rôle ADMIN),
 * indisponible tant que l'application fonctionne en session démo.
 */
export function writeErrorMessage(e: { status: number; detail: string } | null): string {
  if (e && (e.status === 401 || e.status === 403)) {
    return 'Cette action demande une connexion Keycloak avec le rôle ADMIN : elle n’est pas disponible en mode démo.';
  }
  return e?.detail ?? 'Action impossible.';
}
