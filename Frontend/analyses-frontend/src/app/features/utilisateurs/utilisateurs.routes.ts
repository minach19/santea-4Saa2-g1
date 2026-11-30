import { Routes } from '@angular/router';

const SUFFIX = ' · SANTÉA Utilisateurs';

/** Routes du module Utilisateurs (administration). `nouveau` doit précéder `:id`. */
export const UTILISATEURS_ROUTES: Routes = [
  {
    path: 'utilisateurs',
    title: 'Utilisateurs' + SUFFIX,
    loadComponent: () => import('./users-list').then((m) => m.UsersListPage),
  },
  {
    path: 'utilisateurs/nouveau',
    title: 'Nouvel utilisateur' + SUFFIX,
    loadComponent: () => import('./user-form-page').then((m) => m.UserFormPage),
  },
  {
    path: 'utilisateurs/:id/modifier',
    title: 'Modifier un utilisateur' + SUFFIX,
    loadComponent: () => import('./user-form-page').then((m) => m.UserFormPage),
  },
  {
    path: 'utilisateurs/:id',
    title: 'Utilisateur' + SUFFIX,
    loadComponent: () => import('./user-detail').then((m) => m.UserDetailPage),
  },
];
