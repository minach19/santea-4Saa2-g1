import { Routes } from '@angular/router';

const SUFFIX = ' · SANTÉA Coaching';
const formulaire = () => import('./programmes/programme-formulaire').then((m) => m.ProgrammeFormulaire);

/** Pages Coaching sportif, montées sous /coach et sous /admin (liens internes : voir adresseProgrammes). */
export const COACHING_ROUTES: Routes = [
  {
    path: 'programmes',
    loadComponent: () => import('./coaching-shell').then((m) => m.CoachingShell),
    children: [
      { path: '', pathMatch: 'full', title: 'Programmes sportifs' + SUFFIX, loadComponent: () => import('./programmes/programmes-liste').then((m) => m.ProgrammesListe) },
      { path: 'nouveau', title: 'Nouveau programme' + SUFFIX, loadComponent: formulaire },
      { path: ':id/modifier', title: 'Modifier un programme' + SUFFIX, loadComponent: formulaire },
      { path: ':id', title: 'Détail du programme' + SUFFIX, loadComponent: () => import('./programmes/programme-detail').then((m) => m.ProgrammeDetail) },
    ],
  },
];
