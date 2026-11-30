
import {
  Component,
  OnInit,
  inject,
  signal,
  computed
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';

import {
  LucideAngularModule,
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  X,
  ClipboardList,
  Filter
} from 'lucide-angular';

import { Nutrition } from '../../core/services/nutrition';

import {
  PlanNutritionnel,
  PlanRequest,
  StatutPlan
} from '../../core/models/nutrition.model';

@Component({
  selector: 'app-plans',
  standalone: true,
  imports: [
    FormsModule,
    DatePipe,
    RouterLink,
    LucideAngularModule
  ],
  templateUrl: './plans.html',
  styleUrl: './plans.css'
})
export class Plans implements OnInit {

  readonly Plus = Plus;
  readonly Search = Search;
  readonly Eye = Eye;
  readonly Pencil = Pencil;
  readonly Trash2 = Trash2;
  readonly X = X;
  readonly ClipboardList = ClipboardList;
  readonly Filter = Filter;

  private service = inject(Nutrition);
  private route = inject(ActivatedRoute);

  plans = signal<PlanNutritionnel[]>([]);

  search = signal('');
  statutFilter = signal('');

  loading = signal(true);
  saving = signal(false);

  error = signal('');
  success = signal('');

  showModal = signal(false);
  editingId = signal<number | null>(null);

  statuts: StatutPlan[] = [
    'BROUILLON',
    'ACTIF',
    'TERMINE',
    'ANNULE'
  ];

  form: PlanRequest = this.emptyForm();

  filteredPlans = computed(() => {

    const term = this.search().toLowerCase().trim();
    const statut = this.statutFilter();

    return this.plans().filter(plan => {

      const matchSearch =
        plan.titre.toLowerCase().includes(term) ||
        String(plan.patientId).includes(term);

      const matchStatut =
        !statut || plan.statut === statut;

      return matchSearch && matchStatut;

    });
  });
  showAdvancedFilters = signal(false);

filterPatientId: number | null = null;
filterNutritionistId: number | null = null;

filterDateDebut = '';
filterDateFin = '';

  ngOnInit(): void {

    this.loadPlans();

    this.route.queryParamMap.subscribe(params => {
      if (params.get('action') === 'create') {
        this.openCreate();
      }
    });

  }

  emptyForm(): PlanRequest {
    return {
      patientId: 0,
      nutritionistId: 0,
      titre: '',
      description: '',
      dateDebut: '',
      dateFin: '',
      objectifNutritionnel: '',
      statut: 'BROUILLON'
    };
  }

  loadPlans(): void {

    this.loading.set(true);

    this.service.getPlans().subscribe({

      next: data => {
        this.plans.set(data);
        this.loading.set(false);
      },

      error: () => {
        this.error.set(
          'Impossible de charger les plans.'
        );
        this.loading.set(false);
      }

    });
  }

  openCreate(): void {

    this.editingId.set(null);
    this.form = this.emptyForm();
    this.error.set('');
    this.success.set('');
    this.showModal.set(true);

  }

  openEdit(plan: PlanNutritionnel): void {

    this.editingId.set(plan.id);

    this.form = {
      patientId: plan.patientId,
      nutritionistId: plan.nutritionistId,
      titre: plan.titre,
      description: plan.description,
      dateDebut: plan.dateDebut,
      dateFin: plan.dateFin,
      objectifNutritionnel: plan.objectifNutritionnel,
      statut: plan.statut
    };

    this.error.set('');
    this.success.set('');
    this.showModal.set(true);

  }

  closeModal(): void {
    if (!this.saving()) {
      this.showModal.set(false);
    }
  }

  savePlan(): void {

    if (this.saving()) return;

    this.error.set('');
    this.success.set('');

    if (
      !this.form.titre.trim() ||
      !this.form.patientId ||
      !this.form.nutritionistId ||
      !this.form.dateDebut ||
      !this.form.dateFin
    ) {
      this.error.set(
        'Veuillez remplir les champs obligatoires.'
      );
      return;
    }

    if (this.form.dateFin < this.form.dateDebut) {

      this.error.set(
        'La date de fin doit être supérieure ou égale à la date de début.'
      );

      return;
    }

    this.saving.set(true);

    const id = this.editingId();

    const request = id !== null
      ? this.service.updatePlan(id, this.form)
      : this.service.createPlan(this.form);

    request.subscribe({

      next: () => {

        this.saving.set(false);
        this.showModal.set(false);

        this.success.set(
          id !== null
            ? 'Plan modifié avec succès.'
            : 'Plan créé avec succès.'
        );

        this.loadPlans();

      },

      error: () => {

        this.saving.set(false);

        this.error.set(
          'Impossible d’enregistrer le plan. Vérifiez les informations.'
        );

      }

    });

  }

  deletePlan(plan: PlanNutritionnel): void {

    const confirmed = confirm(
      `Voulez-vous supprimer le plan "${plan.titre}" et ses repas associés ?`
    );

    if (!confirmed) return;

    this.error.set('');
    this.success.set('');

    this.service.deletePlan(plan.id).subscribe({

      next: () => {

        this.success.set(
          'Plan supprimé avec succès.'
        );

        this.loadPlans();

      },

      error: () => {

        this.error.set(
          'Impossible de supprimer ce plan.'
        );

      }

    });
  }
  toggleAdvancedFilters(): void {
  this.showAdvancedFilters.update(value => !value);
}

applyAdvancedFilters(): void {

  this.error.set('');
  this.success.set('');

  const patient = this.filterPatientId;
  const nutritionist = this.filterNutritionistId;
  const debut = this.filterDateDebut;
  const fin = this.filterDateFin;

  if ((debut && !fin) || (!debut && fin)) {
    this.error.set('Veuillez saisir les deux dates.');
    return;
  }

  if (debut && fin && fin < debut) {
    this.error.set('La période sélectionnée est invalide.');
    return;
  }

  this.loading.set(true);

  const request = patient
    ? this.service.getPlansByPatient(patient)
    : nutritionist
      ? this.service.getPlansByNutritionist(nutritionist)
      : debut && fin
        ? this.service.getPlansByPeriode(debut, fin)
        : this.service.getPlans();

  request.subscribe({

    next: data => {

      this.plans.set(data.filter(plan =>
        (!patient || plan.patientId === patient) &&
        (!nutritionist || plan.nutritionistId === nutritionist) &&
        (!debut || plan.dateDebut >= debut) &&
        (!fin || plan.dateDebut <= fin)
      ));

      this.loading.set(false);
    },

    error: () => {
      this.error.set('Impossible de rechercher les plans.');
      this.loading.set(false);
    }

  });
}

resetAdvancedFilters(): void {

  this.filterPatientId = null;
  this.filterNutritionistId = null;
  this.filterDateDebut = '';
  this.filterDateFin = '';

  this.search.set('');
  this.statutFilter.set('');
  this.error.set('');

  this.loadPlans();
}
}
