
import {
  Component,
  OnInit,
  inject,
  signal,
  computed
} from '@angular/core';

import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { forkJoin } from 'rxjs';

import {
  LucideAngularModule,
  ClipboardList,
  Activity,
  Utensils,
  CircleCheck,
  Plus,
  ArrowRight,
  Leaf,
  RefreshCw
} from 'lucide-angular';

import { Nutrition } from '../../core/services/nutrition';

import {
  PlanNutritionnel,
  RepasPlanifie
} from '../../core/models/nutrition.model';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    LucideAngularModule
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {

  readonly ClipboardList = ClipboardList;
  readonly Activity = Activity;
  readonly Utensils = Utensils;
  readonly CircleCheck = CircleCheck;
  readonly Plus = Plus;
  readonly ArrowRight = ArrowRight;
  readonly Leaf = Leaf;
  readonly RefreshCw = RefreshCw;

  private nutritionService = inject(Nutrition);

  plans = signal<PlanNutritionnel[]>([]);
  repas = signal<RepasPlanifie[]>([]);

  loading = signal(true);
  error = signal('');

  totalPlans = computed(() =>
    this.plans().length
  );

  plansActifs = computed(() =>
    this.plans().filter(p => p.statut === 'ACTIF').length
  );

  totalRepas = computed(() =>
    this.repas().length
  );

  plansTermines = computed(() =>
    this.plans().filter(p => p.statut === 'TERMINE').length
  );

  recentPlans = computed(() =>
    [...this.plans()]
      .sort((a, b) => b.id - a.id)
      .slice(0, 5)
  );

  ngOnInit(): void {
    this.loadDashboard();
  }

  loadDashboard(): void {

    this.loading.set(true);
    this.error.set('');

    forkJoin({
      plans: this.nutritionService.getPlans(),
      repas: this.nutritionService.getRepas()
    }).subscribe({

      next: (data) => {
        this.plans.set(data.plans);
        this.repas.set(data.repas);
        this.loading.set(false);
      },

      error: () => {
        this.error.set(
          'Impossible de charger les données. Vérifiez la connexion au serveur.'
        );
        this.loading.set(false);
      }

    });
  }
}
