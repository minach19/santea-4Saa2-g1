import { Routes } from '@angular/router';
import { roleGuard } from '../../core/session/role.guard';
import { PATIENT_RDV_ROUTES } from '../rendezvous/rdv.routes';
import { PATIENT_SANTE_ROUTES } from '../sante/sante.routes';

const SUFFIX = ' · SANTÉA Analyses';

export const PATIENT_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('../../layout/patient-shell/patient-shell').then((m) => m.PatientShell),
    canActivateChild: [roleGuard('PATIENT')],
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Accueil' + SUFFIX,
        loadComponent: () => import('../dashboard/patient-dashboard').then((m) => m.PatientDashboardPage),
      },
      {
        path: 'synthese',
        title: 'Synthèse de mes analyses' + SUFFIX,
        loadComponent: () => import('./accueil/accueil').then((m) => m.AccueilPage),
      },
      {
        path: 'resultats',
        title: 'Mes résultats' + SUFFIX,
        loadComponent: () => import('./resultats/resultats').then((m) => m.ResultatsPage),
      },
      {
        path: 'resultats/:id',
        title: 'Détail du résultat' + SUFFIX,
        loadComponent: () => import('./resultat-detail/resultat-detail').then((m) => m.ResultatDetailPage),
      },
      {
        path: 'evolution',
        title: 'Évolution' + SUFFIX,
        loadComponent: () => import('./evolution/evolution').then((m) => m.EvolutionPage),
      },
      {
        path: 'analyses',
        title: 'Les analyses' + SUFFIX,
        loadComponent: () => import('./analyses/analyses').then((m) => m.AnalysesPage),
      },
      {
        path: 'profil',
        title: 'Mon profil' + SUFFIX,
        loadComponent: () => import('./profil/profil').then((m) => m.ProfilPage),
      },
      {
        path: 'nutrition',
        title: 'Ma nutrition' + SUFFIX,
        loadComponent: () => import('../nutrition/patient/ma-nutrition').then((m) => m.MaNutritionPage),
      },
      ...PATIENT_RDV_ROUTES,
      ...PATIENT_SANTE_ROUTES,
      {
        path: '**',
        title: 'Page introuvable' + SUFFIX,
        loadComponent: () => import('./not-found/not-found').then((m) => m.PatientNotFoundPage),
      },
    ],
  },
];
