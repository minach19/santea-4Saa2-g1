import { Routes } from '@angular/router';

const SUFFIX = ' · SANTÉA Dossier patient';

/** Routes du dossier patient 360° (administration et médecin) : `/dossier` propose la recherche, `/dossier/:id` ouvre un patient. */
export function dossierRoutes(area: 'admin' | 'medecin'): Routes {
  const route = (path: string) => ({
    path,
    title: 'Dossier patient' + SUFFIX,
    data: { area },
    loadComponent: () => import('./dossier').then((m) => m.DossierPage),
  });
  return [route('dossier'), route('dossier/:id')];
}
