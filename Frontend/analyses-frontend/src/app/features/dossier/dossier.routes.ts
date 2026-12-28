import { Routes } from '@angular/router';

const loadComponent = () => import('./dossier').then((m) => m.DossierPage);
const title = 'Dossier patient · SANTÉA Dossier patient';

/** Routes du dossier patient 360° (médecin) : `/dossier` liste ses patients, `/dossier/:id` en ouvre un. */
export const DOSSIER_ROUTES: Routes = [
  { path: 'dossier', title, loadComponent },
  { path: 'dossier/:id', title, loadComponent },
];
