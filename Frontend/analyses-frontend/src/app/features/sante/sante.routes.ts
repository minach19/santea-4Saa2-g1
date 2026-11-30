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

/** Routes du module côté personnel : suivi en lecture seule d'un patient ; le catalogue de symptômes est réservé à l'administration. */
export function staffSanteRoutes(area: 'admin' | 'medecin'): Routes {
  const routes: Routes = [
    {
      path: 'sante',
      title: 'Santé quotidienne' + SUFFIX,
      data: { area },
      loadComponent: () => import('./staff/sante-patient').then((m) => m.SantePatientPage),
    },
  ];
  if (area === 'admin') {
    routes.push({
      path: 'sante/symptomes',
      title: 'Symptômes' + SUFFIX,
      loadComponent: () => import('./staff/symptomes-admin').then((m) => m.SymptomesAdminPage),
    });
  }
  return routes;
}
