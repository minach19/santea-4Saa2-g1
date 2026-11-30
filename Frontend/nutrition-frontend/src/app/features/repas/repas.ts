
import {
  Component,
  OnInit,
  inject,
  signal,
  computed
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { SlicePipe } from '@angular/common';

import {
  LucideAngularModule,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Utensils,
  Sunrise,
  Sun,
  Moon,
  Apple,
  Clock,
  Flame,
  ClipboardList
} from 'lucide-angular';

import { Nutrition } from '../../core/services/nutrition';

import {
  PlanNutritionnel,
  RepasPlanifie,
  RepasRequest,
  TypeRepas
} from '../../core/models/nutrition.model';

@Component({
  selector: 'app-repas',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    LucideAngularModule,
    SlicePipe
  ],
  templateUrl: './repas.html',
  styleUrl: './repas.css'
})
export class Repas implements OnInit {

  readonly Plus = Plus;
  readonly Search = Search;
  readonly Pencil = Pencil;
  readonly Trash2 = Trash2;
  readonly X = X;
  readonly Utensils = Utensils;
  readonly Clock = Clock;
  readonly Flame = Flame;
  readonly ClipboardList = ClipboardList;

  private service = inject(Nutrition);
  private route = inject(ActivatedRoute);

  plans = signal<PlanNutritionnel[]>([]);
  repas = signal<RepasPlanifie[]>([]);

  loading = signal(true);
  saving = signal(false);

  error = signal('');
  success = signal('');

  search = signal('');
  typeFilter = signal('');
  planFilter = signal(0);

  showModal = signal(false);
  editingId = signal<number | null>(null);

  selectedPlanId = 0;

  form: RepasRequest = this.emptyForm();

  types = [
    { value: 'PETIT_DEJEUNER', label: 'Petit-déjeuner' },
    { value: 'DEJEUNER', label: 'Déjeuner' },
    { value: 'COLLATION', label: 'Collation' },
    { value: 'DINER', label: 'Dîner' }
  ];

  filteredRepas = computed(() => {

    const term = this.search().toLowerCase().trim();
    const type = this.typeFilter();
    const plan = this.planFilter();

    return this.repas()
      .filter(r =>
        (!term || r.nomRepas.toLowerCase().includes(term)) &&
        (!type || r.typeRepas === type) &&
        (!plan || r.planId === plan)
      )
      .sort((a, b) =>
        (a.heurePrevue || '').localeCompare(
          b.heurePrevue || ''
        )
      );
  });

  ngOnInit(): void {

    const planId = Number(
      this.route.snapshot.queryParamMap.get('planId')
    );

    if (planId > 0) {
      this.planFilter.set(planId);
    }

    this.loadData();
  }

  emptyForm(): RepasRequest {

    return {
      nomRepas: '',
      typeRepas: 'PETIT_DEJEUNER',
      description: '',
      caloriesEstimees: 0,
      heurePrevue: '08:00'
    };

  }

  loadData(): void {

    this.loading.set(true);
    this.error.set('');

    forkJoin({
      plans: this.service.getPlans(),
      repas: this.service.getRepas()
    }).subscribe({

      next: data => {

        this.plans.set(data.plans);
        this.repas.set(data.repas);
        this.loading.set(false);

      },

      error: () => {

        this.error.set(
          'Impossible de charger les données.'
        );

        this.loading.set(false);

      }

    });
  }

  getPlanName(id: number): string {

    return this.plans().find(p => p.id === id)?.titre
      || `Plan #${id}`;

  }

  getTypeLabel(type: TypeRepas): string {

    return this.types.find(t => t.value === type)?.label
      || type;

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

  openCreate(): void {

    this.error.set('');
    this.success.set('');

    if (this.plans().length === 0) {

      this.error.set(
        'Créez d’abord un plan nutritionnel.'
      );

      return;

    }

    this.editingId.set(null);

    this.selectedPlanId =
      this.planFilter() || this.plans()[0].id;

    this.form = this.emptyForm();

    this.showModal.set(true);

  }

  openEdit(repas: RepasPlanifie): void {

    this.editingId.set(repas.id);
    this.selectedPlanId = repas.planId;

    this.form = {
      nomRepas: repas.nomRepas,
      typeRepas: repas.typeRepas,
      description: repas.description || '',
      caloriesEstimees: repas.caloriesEstimees,
      heurePrevue: repas.heurePrevue?.slice(0, 5) || '08:00'
    };

    this.error.set('');
    this.success.set('');
    this.showModal.set(true);

  }

  closeModal(): void {

    if (!this.saving()) {
      this.showModal.set(false);
      this.error.set('');
    }

  }

  saveRepas(): void {

    if (this.saving()) return;

    this.error.set('');
    this.success.set('');

    if (
      !this.form.nomRepas.trim() ||
      !this.selectedPlanId ||
      !this.form.heurePrevue ||
      this.form.caloriesEstimees == null ||
      this.form.caloriesEstimees < 0
    ) {

      this.error.set(
        'Veuillez vérifier les champs obligatoires.'
      );

      return;

    }

    this.saving.set(true);

    const id = this.editingId();

    const request = id !== null
      ? this.service.updateRepas(id, this.form)
      : this.service.createRepas(
          this.selectedPlanId,
          this.form
        );

    request.subscribe({

      next: () => {

        this.saving.set(false);
        this.showModal.set(false);

        this.success.set(
          id !== null
            ? 'Repas modifié avec succès.'
            : 'Repas ajouté avec succès.'
        );

        this.loadData();

      },

      error: () => {

        this.saving.set(false);

        this.error.set(
          'Impossible d’enregistrer le repas.'
        );

      }

    });
  }

  deleteRepas(repas: RepasPlanifie): void {

    if (!confirm(`Supprimer "${repas.nomRepas}" ?`)) {
      return;
    }

    this.error.set('');
    this.success.set('');

    this.service.deleteRepas(repas.id).subscribe({

      next: () => {

        this.success.set(
          'Repas supprimé avec succès.'
        );

        this.loadData();

      },

      error: () => {

        this.error.set(
          'Impossible de supprimer le repas.'
        );

      }

    });
  }
}
