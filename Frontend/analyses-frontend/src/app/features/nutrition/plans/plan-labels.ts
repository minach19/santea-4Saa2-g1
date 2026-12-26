import { StatutPlan, TypeRepas } from '../../../core/api/nutrition.api';

/** `coach` : plans des patients de ses programmes ; `admin` : tous les plans. Ces deux modes sont en lecture seule. */
export type PlansMode = 'patient' | 'nutritionniste' | 'coach' | 'admin';

export const PLAN_STATUTS: readonly { id: StatutPlan; label: string; tone: string }[] = [
  { id: 'BROUILLON', label: 'Brouillon', tone: 'warning' },
  { id: 'ACTIF', label: 'Actif', tone: 'success' },
  { id: 'TERMINE', label: 'Terminé', tone: 'info' },
  { id: 'ANNULE', label: 'Annulé', tone: 'danger' },
];

export const TYPE_REPAS: Readonly<Record<TypeRepas, string>> = {
  PETIT_DEJEUNER: 'Petit-déjeuner',
  DEJEUNER: 'Déjeuner',
  DINER: 'Dîner',
  COLLATION: 'Collation',
};
