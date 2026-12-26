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
      {
        path: 'nutrition/plans',
        title: 'Mon programme nutritionnel' + SUFFIX,
        data: { mode: 'patient' },
        loadComponent: () => import('../nutrition/plans/plans-page').then((m) => m.PlansPage),
      },
      {
        path: 'nutrition/recettes',
        title: 'Recettes' + SUFFIX,
        loadComponent: () => import('../nutrition/plans/recettes-page').then((m) => m.RecettesPage),
      },
      {
        path: 'coaching',
        title: 'Mon coach sportif' + SUFFIX,
        loadComponent: () => import('../coaching/patient/mon-coaching').then((m) => m.MonCoachingPage),
      },
      {
        path: 'pharmacie/reservations',
        title: 'Mes réservations' + SUFFIX,
        data: { areaLabel: 'Accueil' },
        loadComponent: () => import('../pharmacie/reservations-page').then((m) => m.ReservationsPage),
      },
      {
        path: 'pharmacie',
        title: 'Médicaments' + SUFFIX,
        data: { areaLabel: 'Accueil', canReserve: true },
        loadComponent: () => import('../pharmacie/produits-page').then((m) => m.ProduitsPage),
      },
      {
        path: 'rendez-vous/nutrition',
        title: 'Mes rendez-vous nutrition' + SUFFIX,
        data: { mode: 'patient' },
        loadComponent: () => import('../rendezvous/nutrition/rdv-nutrition-page').then((m) => m.RdvNutritionPage),
      },
      {
        path: 'sante/symptomes',
        title: 'Analyse de symptômes' + SUFFIX,
        loadComponent: () => import('../sante/patient/healix-page').then((m) => m.HealixPage),
      },
      {
        path: 'sante/activite',
        title: 'Mon activité' + SUFFIX,
        loadComponent: () => import('../sante/patient/google-health-page').then((m) => m.GoogleHealthPage),
      },
      // Adresses de retour de Google fixées dans les services de l'équipe (les paramètres sont conservés).
      { path: 'appointments', pathMatch: 'full', redirectTo: 'rendez-vous/nutrition' },
      { path: 'health-tracking', pathMatch: 'full', redirectTo: 'sante/activite' },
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
