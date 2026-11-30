
import { Routes } from '@angular/router';
import { Dashboard } from './features/dashboard/dashboard';
import { Plans } from './features/plans/plans';
import { PlanDetail } from './features/plan-detail/plan-detail';
import { Repas } from './features/repas/repas';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'dashboard', component: Dashboard },
  { path: 'plans', component: Plans },
  { path: 'plans/:id', component: PlanDetail },
  { path: 'repas', component: Repas },
  { path: '**', redirectTo: 'dashboard' }
];
