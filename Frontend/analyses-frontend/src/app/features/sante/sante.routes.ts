import { Routes } from '@angular/router';

const SUFFIX = ' · SANTÉA Santé quotidienne';

/** Routes du module Santé quotidienne côté patient (sous /patient, déjà protégé par la garde de zone). */
export const PATIENT_SANTE_ROUTES: Routes = [
  {
    path: 'sante',
    title: 'Ma journée' + SUFFIX,
    loadComponent: () => import('./patient/sante-today').then((m) => m.SanteTodayPage),
  },
  {
    path: 'sante/historique',
    title: 'Mon historique' + SUFFIX,
    loadComponent: () => import('./patient/sante-history-page').then((m) => m.SanteHistoryPage),
  },
  {
    path: 'sante/tendances',
    title: 'Mes tendances' + SUFFIX,
    loadComponent: () => import('./patient/sante-trends-page').then((m) => m.SanteTrendsPage),
  },
];

/** Routes du module côté médecin : suivi en lecture seule de ses patients et catalogue de symptômes proposé à tous les patients. */
export const MEDECIN_SANTE_ROUTES: Routes = [
  {
    path: 'sante',
    title: 'Santé quotidienne' + SUFFIX,
    loadComponent: () => import('./staff/sante-patient').then((m) => m.SantePatientPage),
  },
  {
    path: 'sante/symptomes',
    title: 'Symptômes' + SUFFIX,
    loadComponent: () => import('./staff/symptomes').then((m) => m.SymptomesPage),
  },
];
