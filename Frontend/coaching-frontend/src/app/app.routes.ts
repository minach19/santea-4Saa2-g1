import { Routes } from '@angular/router';

const formulaire = () =>
  import('./coaching/programmes/programme-formulaire').then((m) => m.ProgrammeFormulaire);

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'programmes' },
  {
    path: 'programmes',
    children: [
      {
        path: '',
        title: 'Programmes sportifs | Santéa',
        loadComponent: () =>
          import('./coaching/programmes/programmes-liste').then((m) => m.ProgrammesListe),
      },
      { path: 'nouveau', title: 'Nouveau programme | Santéa', loadComponent: formulaire },
      { path: ':id/modifier', title: 'Modifier un programme | Santéa', loadComponent: formulaire },
      {
        path: ':id',
        title: 'Détail du programme | Santéa',
        loadComponent: () =>
          import('./coaching/programmes/programme-detail').then((m) => m.ProgrammeDetail),
      },
    ],
  },
  { path: '**', redirectTo: 'programmes' },
];
