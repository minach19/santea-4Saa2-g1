import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { UserApi } from '../../../core/api/user.api';
import { User } from '../../../core/api/user.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { TabItem, TabsComponent } from '../../../shared/ui/tabs';
import { SanteStore } from '../data/sante-store';
import { SanteHistoryComponent } from '../ui/sante-history';
import { SanteTrendsComponent } from '../ui/sante-trends';

/**
 * Suivi de santé quotidienne d'un patient, en lecture seule, pour l'administration et les médecins.
 * Le patient est choisi par son numéro (?patient=) ; l'onglet courant est dans l'URL (?onglet=tendances|historique).
 */
@Component({
  selector: 'app-sante-patient',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent, TabsComponent, SanteHistoryComponent,
    SanteTrendsComponent,
  ],
  templateUrl: './sante-patient.html',
})
export class SantePatientPage {
  /** Donnée de route : zone d'appartenance (pour le fil d'Ariane). */
  readonly area = input.required<'admin' | 'medecin'>();

  protected readonly store = inject(SanteStore);
  private readonly users = inject(UserApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  protected readonly patientId = computed(() => {
    const n = Number(this.params().get('patient'));
    return Number.isInteger(n) && n > 0 ? n : null;
  });
  protected readonly tab = computed(() => (this.params().get('onglet') === 'historique' ? 'historique' : 'tendances'));
  protected readonly patient = signal<User | null>(null);
  protected readonly lookup = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  protected readonly lookupError = signal<ApiError | null>(null);
  protected readonly inputError = signal<string | null>(null);
  protected readonly tabs = computed<TabItem[]>(() => [
    { id: 'tendances', label: 'Tendances' },
    { id: 'historique', label: 'Historique', count: this.store.journees().length },
  ]);

  constructor() {
    effect(() => {
      const id = this.patientId();
      this.patient.set(null);
      this.lookupError.set(null);
      if (id === null) { this.lookup.set('idle'); return; }
      this.lookup.set('loading');
      this.users.getFull(id).subscribe({
        next: (u) => {
          if (u.role !== 'PATIENT') {
            this.lookupError.set({ status: 400, title: 'Compte non patient', detail: 'Ce numéro ne correspond pas à un compte patient.' });
            this.lookup.set('error');
            return;
          }
          this.patient.set(u);
          this.lookup.set('ready');
          this.store.ensureLoaded(u.id);
        },
        error: (e: unknown) => {
          this.lookupError.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
          this.lookup.set('error');
        },
      });
    });
  }

  protected search(raw: string): void {
    const t = raw.trim();
    if (!/^\d+$/.test(t) || Number(t) <= 0) {
      this.inputError.set('Saisissez un numéro de patient (nombre entier).');
      return;
    }
    this.inputError.set(null);
    this.router.navigate([], { relativeTo: this.route, queryParams: { patient: t }, queryParamsHandling: 'merge' });
  }

  protected selectTab(id: string): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { onglet: id }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
