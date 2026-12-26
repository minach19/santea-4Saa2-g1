import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { ResultatAnalyse } from '../../../core/api/models';
import { BilanCardComponent } from '../bilan/bilan-card';
import { PatientData } from '../data/patient-data';
import { monthLabel } from '../data/series';
import { ResultCardComponent } from '../ui/result-card';

interface MonthGroup { key: string; label: string; items: ResultatAnalyse[] }

/** Tous les résultats du patient, par mois. Les filtres vivent dans l'URL (?q=&analyse=&du=&au=). */
@Component({
  selector: 'app-patient-resultats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BilanCardComponent, EmptyStateComponent, ErrorStateComponent, IconComponent, ResultCardComponent],
  templateUrl: './resultats.html',
})
export class ResultatsPage {
  protected readonly data = inject(PatientData);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  protected readonly q = computed(() => this.params().get('q') ?? '');
  protected readonly analyseId = computed(() => {
    const n = Number(this.params().get('analyse'));
    return Number.isInteger(n) && n > 0 ? n : null;
  });
  protected readonly from = computed(() => this.params().get('du') ?? '');
  protected readonly to = computed(() => this.params().get('au') ?? '');
  protected readonly hasFilters = computed(() => !!(this.q() || this.analyseId() || this.from() || this.to()));

  protected readonly filtered = computed(() => {
    const q = this.q().trim().toLowerCase();
    const id = this.analyseId();
    const from = this.from();
    const to = this.to();
    return this.data.results().filter(
      (r) =>
        (!id || r.analyse.id === id) &&
        (!from || r.dateResultat >= from) &&
        (!to || r.dateResultat <= to) &&
        (!q || `${r.analyse.nom} ${r.commentaire ?? ''}`.toLowerCase().includes(q)),
    );
  });

  protected readonly months = computed<MonthGroup[]>(() => {
    const groups: MonthGroup[] = [];
    for (const r of this.filtered()) {
      const key = r.dateResultat.slice(0, 7);
      const last = groups[groups.length - 1];
      if (last && last.key === key) last.items.push(r);
      else groups.push({ key, label: monthLabel(r.dateResultat), items: [r] });
    }
    return groups;
  });

  constructor() { this.data.ensureLoaded(); }

  protected set(name: 'q' | 'analyse' | 'du' | 'au', value: string): void {
    const queryParams: Params = { [name]: value.trim() === '' ? null : value };
    this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected reset(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { q: null, analyse: null, du: null, au: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
