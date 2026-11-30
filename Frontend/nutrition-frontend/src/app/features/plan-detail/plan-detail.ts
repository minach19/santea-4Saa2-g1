
import {
  Component,
  OnInit,
  inject,
  signal,
  computed
} from '@angular/core';

import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe, SlicePipe } from '@angular/common';
import { forkJoin } from 'rxjs';

import {
  LucideAngularModule,
  ArrowLeft,
  UserRound,
  CalendarDays,
  CalendarCheck,
  Utensils,
  Flame,
  Plus,
  Sunrise,
  Sun,
  Moon,
  Apple,
  Target,
  Stethoscope
} from 'lucide-angular';

import { Nutrition } from '../../core/services/nutrition';

import {
  PlanNutritionnel,
  RepasPlanifie,
  TypeRepas
} from '../../core/models/nutrition.model';

@Component({
  selector: 'app-plan-detail',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    SlicePipe,
    LucideAngularModule
  ],
  templateUrl: './plan-detail.html',
  styleUrl: './plan-detail.css'
})
export class PlanDetail implements OnInit {

  readonly ArrowLeft = ArrowLeft;
  readonly UserRound = UserRound;
  readonly CalendarDays = CalendarDays;
  readonly CalendarCheck = CalendarCheck;
  readonly Utensils = Utensils;
  readonly Flame = Flame;
  readonly Plus = Plus;
  readonly Target = Target;
  readonly Stethoscope = Stethoscope;

  private route = inject(ActivatedRoute);
  private service = inject(Nutrition);

  plan = signal<PlanNutritionnel | null>(null);
  repas = signal<RepasPlanifie[]>([]);

  loading = signal(true);
  error = signal('');

  totalCalories = computed(() =>
    this.repas().reduce(
      (total, r) => total + (r.caloriesEstimees || 0),
      0
    )
  );

  sortedRepas = computed(() =>
    [...this.repas()].sort((a, b) =>
      (a.heurePrevue || '').localeCompare(
        b.heurePrevue || ''
      )
    )
  );

  ngOnInit(): void {

    const id = Number(
      this.route.snapshot.paramMap.get('id')
    );

    if (!Number.isInteger(id) || id <= 0) {
      this.error.set('Identifiant du plan invalide.');
      this.loading.set(false);
      return;
    }

    this.loadPlan(id);
  }

  loadPlan(id: number): void {

    this.loading.set(true);
    this.error.set('');

    forkJoin({
      plan: this.service.getPlan(id),
      repas: this.service.getRepasByPlan(id)
    }).subscribe({

      next: data => {
        this.plan.set(data.plan);
        this.repas.set(data.repas);
        this.loading.set(false);
      },

      error: () => {
        this.error.set(
          'Impossible de charger ce plan nutritionnel.'
        );
        this.loading.set(false);
      }

    });
  }

  getTypeLabel(type: TypeRepas): string {

    switch (type) {
      case 'PETIT_DEJEUNER':
        return 'Petit-déjeuner';
      case 'DEJEUNER':
        return 'Déjeuner';
      case 'COLLATION':
        return 'Collation';
      case 'DINER':
        return 'Dîner';
      default:
        return type;
    }
  }

  getTypeIcon(type: TypeRepas) {

    switch (type) {
      case 'PETIT_DEJEUNER':
        return Sunrise;
      case 'DEJEUNER':
        return Sun;
      case 'COLLATION':
        return Apple;
      case 'DINER':
        return Moon;
      default:
        return Utensils;
    }
  }
}
