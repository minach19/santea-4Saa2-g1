import { Routes } from '@angular/router';

import { CoachLayout } from './coach-layout';

const formulaire = () =>
  import('./programmes/programme-formulaire').then((m) => m.ProgrammeFormulaire);

/** Espace Coach sportif : chargé à la demande sous /coach. */
export const COACH_ROUTES: Routes = [
  {
    path: '',
    component: CoachLayout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'programmes' },
      {
        path: 'programmes',
        title: 'Programmes sportifs | Santéa',
        loadComponent: () => import('./programmes/programmes-liste').then((m) => m.ProgrammesListe),
      },
      {
        path: 'programmes/nouveau',
        title: 'Nouveau programme | Santéa',
        loadComponent: formulaire,
      },
      {
        path: 'programmes/:id/modifier',
        title: 'Modifier un programme | Santéa',
        loadComponent: formulaire,
      },
      {
        path: 'programmes/:id',
        title: 'Détail du programme | Santéa',
        loadComponent: () => import('./programmes/programme-detail').then((m) => m.ProgrammeDetail),
      },
      { path: '**', redirectTo: 'programmes' },
    ],
  },
];
