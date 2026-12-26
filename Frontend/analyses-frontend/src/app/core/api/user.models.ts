import { UserProfile } from './models';

/** Valeurs réelles de l'enum Role de user-service. */
export type Role = 'PATIENT' | 'MEDECIN' | 'NUTRITIONNISTE' | 'COACH' | 'PHARMACIEN' | 'ADMIN';
export type StatutCompte = 'ACTIF' | 'SUSPENDU';

export const ROLES: readonly Role[] = ['PATIENT', 'MEDECIN', 'NUTRITIONNISTE', 'COACH', 'PHARMACIEN', 'ADMIN'];
export const STATUTS: readonly StatutCompte[] = ['ACTIF', 'SUSPENDU'];

/** Réponse complète de GET /api/users (liste), /{id}, /recherche, /email/{email}. */
export interface User extends UserProfile {
  role: Role;
  statut: StatutCompte;
  specialite: string | null;
  /** AAAA-MM-JJTHH:mm:ss */
  dateCreation: string | null;
  derniereActivite: string | null;
  /** Calculées à partir du rôle : jamais affichées aux patients. */
  permissions: string[];
}

/** Corps de POST et PUT /api/users. */
export interface UserRequest {
  nom: string;
  prenom: string;
  email: string;
  telephone: string | null;
  /** AAAA-MM-JJ, dans le passé */
  dateNaissance: string | null;
  role: Role;
  specialite: string | null;
}

/** GET /api/users/statistiques (rôle ADMIN). */
export interface StatistiquesUsers {
  total: number;
  actifs: number;
  suspendus: number;
  parRole: Partial<Record<Role, number>>;
}
