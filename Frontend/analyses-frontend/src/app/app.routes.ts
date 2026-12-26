import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/session/role.guard';
import { staffRdvRoutes } from './features/rendezvous/rdv.routes';
import { COACHING_ROUTES } from './features/coaching/coaching.routes';
import { dossierRoutes } from './features/dossier/dossier.routes';
import { staffSanteRoutes } from './features/sante/sante.routes';
import { UTILISATEURS_ROUTES } from './features/utilisateurs/utilisateurs.routes';

const SUFFIX = ' · SANTÉA Analyses';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'connexion',
  },
  {
    path: 'connexion',
    title: 'Connexion' + SUFFIX,
    canActivate: [guestGuard],
    data: { mode: 'login' },
    loadComponent: () => import('./features/auth/entree/entree').then((m) => m.EntreePage),
  },
  {
    path: 'inscription',
    title: 'Créer un compte' + SUFFIX,
    canActivate: [guestGuard],
    data: { mode: 'register' },
    loadComponent: () => import('./features/auth/entree/entree').then((m) => m.EntreePage),
  },
  {
    path: 'connexion/retour',
    title: 'Connexion' + SUFFIX,
    loadComponent: () => import('./features/auth/entree/retour').then((m) => m.RetourPage),
  },
  {
    path: 'compte-incomplet',
    title: 'Compte incomplet' + SUFFIX,
    loadComponent: () => import('./features/auth/compte-incomplet/compte-incomplet').then((m) => m.CompteIncompletPage),
  },
  {
    path: 'admin',
    children: [
      {
        path: '',
        loadComponent: () => import('./layout/staff-shell/staff-shell').then((m) => m.StaffShell),
        data: { area: 'admin' },
        canActivateChild: [roleGuard('ADMIN')],
        children: [
          { path: 'profil', title: 'Mon profil' + SUFFIX, loadComponent: () => import('./features/compte/mon-profil').then((m) => m.MonProfilPage) },
          {
            path: '',
            pathMatch: 'full',
            title: 'Tableau de bord' + SUFFIX,
            data: { area: 'admin' },
            loadComponent: () => import('./features/dashboard/staff-dashboard').then((m) => m.StaffDashboardPage),
          },
          {
            path: 'synthese-analyses',
            title: 'Synthèse des analyses' + SUFFIX,
            loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.DashboardPage),
          },
          {
            path: 'analyses',
            title: 'Analyses' + SUFFIX,
            loadComponent: () => import('./pages/analyses/analyses').then((m) => m.AnalysesPage),
          },
          {
            path: 'resultats',
            title: 'Résultats' + SUFFIX,
            loadComponent: () => import('./pages/resultats/resultats').then((m) => m.ResultatsPage),
          },
          {
            path: 'resultats/:id',
            title: 'Détail du résultat' + SUFFIX,
            loadComponent: () => import('./pages/resultats/resultat-detail').then((m) => m.ResultatDetailPage),
          },
          {
            path: 'patients/:userId',
            title: 'Dossier patient' + SUFFIX,
            loadComponent: () => import('./pages/patient/patient').then((m) => m.PatientPage),
          },
          ...staffRdvRoutes('/admin/rendez-vous', 'all'),
          ...staffSanteRoutes('admin'),
          {
            path: 'nutrition',
            title: 'Nutrition' + SUFFIX,
            loadComponent: () => import('./features/nutrition/admin/nutrition-admin').then((m) => m.NutritionAdminPage),
          },
          {
            path: 'nutrition/plans',
            title: 'Plans nutritionnels' + SUFFIX,
            data: { mode: 'admin' },
            loadComponent: () => import('./features/nutrition/plans/plans-page').then((m) => m.PlansPage),
          },
          {
            path: 'nutrition/rendez-vous',
            title: 'Rendez-vous nutrition' + SUFFIX,
            data: { mode: 'admin' },
            loadComponent: () => import('./features/rendezvous/nutrition/rdv-nutrition-page').then((m) => m.RdvNutritionPage),
          },
          ...COACHING_ROUTES,
          {
            path: 'coaching',
            title: 'Coachs sportifs' + SUFFIX,
            data: {
              heading: 'Coachs sportifs',
              subtitle: 'Les coachs de la plateforme, lus dans le service utilisateur.',
              role: 'COACH',
              areaLabel: 'Administration',
              icon: 'dumbbell',
              accent: 'var(--mod-coach)',
              singular: 'coach',
              plural: 'coachs',
              adminLinks: true,
            },
            loadComponent: () => import('./features/professionnels/professionnels-page').then((m) => m.ProfessionnelsPage),
          },
          {
            path: 'pharmacie',
            title: 'Pharmacie' + SUFFIX,
            data: { areaLabel: 'Administration', adminLinks: true },
            loadComponent: () => import('./features/pharmacie/pharmacie-page').then((m) => m.PharmaciePage),
          },
          {
            path: 'pharmacie/produits',
            title: 'Produits et stocks' + SUFFIX,
            data: { areaLabel: 'Administration' },
            loadComponent: () => import('./features/pharmacie/produits-page').then((m) => m.ProduitsPage),
          },
          ...UTILISATEURS_ROUTES,
          ...dossierRoutes('admin'),
          {
            path: 'supervision',
            title: 'Supervision' + SUFFIX,
            loadComponent: () => import('./pages/supervision/supervision').then((m) => m.SupervisionPage),
          },
          {
            path: '**',
            title: 'Page introuvable' + SUFFIX,
            loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFoundPage),
          },
        ],
      },
    ],
  },
  {
    path: 'medecin',
    children: [
      {
        path: '',
        loadComponent: () => import('./layout/staff-shell/staff-shell').then((m) => m.StaffShell),
        data: { area: 'medecin' },
        canActivateChild: [roleGuard('MEDECIN')],
        children: [
          { path: 'profil', title: 'Mon profil' + SUFFIX, loadComponent: () => import('./features/compte/mon-profil').then((m) => m.MonProfilPage) },
          {
            path: '',
            pathMatch: 'full',
            title: 'Tableau de bord' + SUFFIX,
            data: { area: 'medecin' },
            loadComponent: () => import('./features/dashboard/staff-dashboard').then((m) => m.StaffDashboardPage),
          },
          ...staffRdvRoutes('/medecin/rendez-vous', 'doctor'),
          ...staffSanteRoutes('medecin'),
          ...dossierRoutes('medecin'),
          {
            path: '**',
            title: 'Page introuvable' + SUFFIX,
            loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFoundPage),
          },
        ],
      },
    ],
  },
  {
    path: 'nutritionniste',
    children: [
      {
        path: '',
        loadComponent: () => import('./layout/staff-shell/staff-shell').then((m) => m.StaffShell),
        data: { area: 'nutritionniste' },
        canActivateChild: [roleGuard('NUTRITIONNISTE')],
        children: [
          { path: 'profil', title: 'Mon profil' + SUFFIX, loadComponent: () => import('./features/compte/mon-profil').then((m) => m.MonProfilPage) },
          {
            path: '',
            pathMatch: 'full',
            title: 'Tableau de bord' + SUFFIX,
            loadComponent: () => import('./features/nutrition/staff/nutrition-dashboard').then((m) => m.NutritionDashboardPage),
          },
          {
            path: 'patients',
            title: 'Patients' + SUFFIX,
            loadComponent: () => import('./features/nutrition/staff/nutrition-patients').then((m) => m.NutritionPatientsPage),
          },
          {
            path: 'rendez-vous',
            title: 'Mes consultations' + SUFFIX,
            data: { mode: 'nutritionniste' },
            loadComponent: () => import('./features/rendezvous/nutrition/rdv-nutrition-page').then((m) => m.RdvNutritionPage),
          },
          {
            path: 'plans',
            title: 'Plans nutritionnels' + SUFFIX,
            data: { mode: 'nutritionniste' },
            loadComponent: () => import('./features/nutrition/plans/plans-page').then((m) => m.PlansPage),
          },
          {
            path: 'patients/:id',
            title: 'Suivi nutritionnel' + SUFFIX,
            loadComponent: () => import('./features/nutrition/staff/nutrition-patient').then((m) => m.NutritionPatientPage),
          },
          {
            path: '**',
            title: 'Page introuvable' + SUFFIX,
            loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFoundPage),
          },
        ],
      },
    ],
  },
  {
    path: 'coach',
    children: [
      {
        path: '',
        loadComponent: () => import('./layout/staff-shell/staff-shell').then((m) => m.StaffShell),
        data: { area: 'coach' },
        canActivateChild: [roleGuard('COACH')],
        children: [
          { path: 'profil', title: 'Mon profil' + SUFFIX, loadComponent: () => import('./features/compte/mon-profil').then((m) => m.MonProfilPage) },
          {
            path: '',
            pathMatch: 'full',
            title: 'Tableau de bord' + SUFFIX,
            loadComponent: () => import('./features/coaching/coach-dashboard').then((m) => m.CoachDashboardPage),
          },
          ...COACHING_ROUTES,
          {
            path: 'nutrition/plans',
            title: 'Plans nutritionnels' + SUFFIX,
            data: { mode: 'coach' },
            loadComponent: () => import('./features/nutrition/plans/plans-page').then((m) => m.PlansPage),
          },
          {
            path: 'nutrition',
            title: 'Nutritionnistes' + SUFFIX,
            data: {
              heading: 'Nutritionnistes',
              subtitle: 'Les nutritionnistes de la plateforme, à contacter pour vos patients.',
              role: 'NUTRITIONNISTE',
              areaLabel: 'Coach',
              icon: 'leaf',
              accent: 'var(--mod-nutrition)',
              singular: 'nutritionniste',
              plural: 'nutritionnistes',
            },
            loadComponent: () => import('./features/professionnels/professionnels-page').then((m) => m.ProfessionnelsPage),
          },
          {
            path: 'annuaire',
            title: 'Coachs sportifs' + SUFFIX,
            data: {
              heading: 'Coachs sportifs',
              subtitle: 'Les coachs de la plateforme, lus dans le service utilisateur.',
              role: 'COACH',
              areaLabel: 'Coach',
              icon: 'dumbbell',
              accent: 'var(--mod-coach)',
              singular: 'coach',
              plural: 'coachs',
            },
            loadComponent: () => import('./features/professionnels/professionnels-page').then((m) => m.ProfessionnelsPage),
          },
          {
            path: '**',
            title: 'Page introuvable' + SUFFIX,
            loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFoundPage),
          },
        ],
      },
    ],
  },
  {
    path: 'pharmacien',
    children: [
      {
        path: '',
        loadComponent: () => import('./layout/staff-shell/staff-shell').then((m) => m.StaffShell),
        data: { area: 'pharmacien' },
        canActivateChild: [roleGuard('PHARMACIEN')],
        children: [
          { path: 'profil', title: 'Mon profil' + SUFFIX, loadComponent: () => import('./features/compte/mon-profil').then((m) => m.MonProfilPage) },
          {
            path: '',
            pathMatch: 'full',
            title: 'Pharmacie' + SUFFIX,
            data: { areaLabel: 'Pharmacien' },
            loadComponent: () => import('./features/pharmacie/pharmacie-page').then((m) => m.PharmaciePage),
          },
          {
            path: 'produits',
            title: 'Produits et stocks' + SUFFIX,
            data: { areaLabel: 'Pharmacien', canEdit: true },
            loadComponent: () => import('./features/pharmacie/produits-page').then((m) => m.ProduitsPage),
          },
          {
            path: 'reservations',
            title: 'Réservations' + SUFFIX,
            data: { areaLabel: 'Pharmacien', pharmacist: true },
            loadComponent: () => import('./features/pharmacie/reservations-page').then((m) => m.ReservationsPage),
          },
          {
            path: 'outils',
            title: 'Outils du pharmacien' + SUFFIX,
            data: { areaLabel: 'Pharmacien' },
            loadComponent: () => import('./features/pharmacie/outils-page').then((m) => m.OutilsPharmaciePage),
          },
          {
            path: '**',
            title: 'Page introuvable' + SUFFIX,
            loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFoundPage),
          },
        ],
      },
    ],
  },
  {
    path: 'patient',
    loadChildren: () => import('./features/patient/patient.routes').then((m) => m.PATIENT_ROUTES),
  },
  {
    path: '**',
    title: 'Page introuvable' + SUFFIX,
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFoundPage),
  },
];
