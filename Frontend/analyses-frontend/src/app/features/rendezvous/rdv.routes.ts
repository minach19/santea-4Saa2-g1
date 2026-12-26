import { Routes } from '@angular/router';

const SUFFIX = ' · SANTÉA Rendez-vous';

/** Routes du module Rendez-vous côté personnel : `base` et `scope` sont transmis aux pages en données de route. */
export function staffRdvRoutes(base: string, scope: 'all' | 'doctor'): Routes {
  const data = { base, scope };
  return [
    ...(scope === 'doctor' ? [{
      path: 'rendez-vous/consultations',
      title: 'Consultations' + SUFFIX,
      data: { mode: 'medecin' },
      loadComponent: () => import('./consultations/consultations-page').then((m) => m.ConsultationsPage),
    }] : []),
    {
      path: 'rendez-vous',
      title: 'Rendez-vous' + SUFFIX,
      data,
      loadComponent: () => import('./staff/rdv-board').then((m) => m.RdvBoardPage),
    },
    {
      path: 'rendez-vous/nouveau',
      title: 'Nouveau rendez-vous' + SUFFIX,
      data,
      loadComponent: () => import('./staff/rdv-form-page').then((m) => m.RdvStaffFormPage),
    },
    {
      path: 'rendez-vous/:id/modifier',
      title: 'Reporter un rendez-vous' + SUFFIX,
      data,
      loadComponent: () => import('./staff/rdv-form-page').then((m) => m.RdvStaffFormPage),
    },
    {
      path: 'rendez-vous/:id',
      title: 'Détail du rendez-vous' + SUFFIX,
      data,
      loadComponent: () => import('./staff/rdv-detail').then((m) => m.RdvStaffDetailPage),
    },
  ];
}

/** Routes du module Rendez-vous côté patient (sous /patient, déjà protégé par la garde de zone). */
export const PATIENT_RDV_ROUTES: Routes = [
  {
    path: 'rendez-vous/consultations',
    title: 'Mes consultations' + SUFFIX,
    data: { mode: 'patient' },
    loadComponent: () => import('./consultations/consultations-page').then((m) => m.ConsultationsPage),
  },
  {
    path: 'rendez-vous',
    title: 'Mes rendez-vous' + SUFFIX,
    loadComponent: () => import('./patient/rdv-list').then((m) => m.PatientRdvListPage),
  },
  {
    path: 'rendez-vous/nouveau',
    title: 'Réserver un rendez-vous' + SUFFIX,
    loadComponent: () => import('./patient/rdv-form-page').then((m) => m.PatientRdvFormPage),
  },
  {
    path: 'rendez-vous/:id/modifier',
    title: 'Reporter un rendez-vous' + SUFFIX,
    loadComponent: () => import('./patient/rdv-form-page').then((m) => m.PatientRdvFormPage),
  },
  {
    path: 'rendez-vous/:id',
    title: 'Détail du rendez-vous' + SUFFIX,
    loadComponent: () => import('./patient/rdv-detail').then((m) => m.PatientRdvDetailPage),
  },
];
