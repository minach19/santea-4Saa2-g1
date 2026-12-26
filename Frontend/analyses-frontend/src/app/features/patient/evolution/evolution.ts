import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { PatientData } from '../data/patient-data';
import { PERIODS, Period, periodStart, statsOf } from '../data/series';
import { ChartBlockComponent } from '../ui/chart-block';
import { DataTableComponent } from '../ui/data-table';

/** Évolution d'une analyse : ?analyse=<id>&periode=3m|6m|1y|all */
@Component({
  selector: 'app-patient-evolution',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, EmptyStateComponent, ErrorStateComponent, ChartBlockComponent, DataTableComponent],
  templateUrl: './evolution.html',
})
export class EvolutionPage {
  protected readonly data = inject(PatientData);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  protected readonly periods = PERIODS;
  protected readonly period = computed<Period>(() => {
    const p = this.params().get('periode');
    return PERIODS.find((x) => x.value === p)?.value ?? 'all';
  });
  protected readonly selected = computed(() => {
    const series = this.data.series();
    const id = Number(this.params().get('analyse'));
    return series.find((s) => s.analyse.id === id) ?? series[0] ?? null;
  });
  /** Du plus ancien au plus récent, limités à la période choisie. */
  protected readonly visible = computed(() => {
    const s = this.selected();
    const start = periodStart(this.period());
    return s ? s.results.filter((r) => !start || r.dateResultat >= start) : [];
  });
  protected readonly visibleDesc = computed(() => [...this.visible()].reverse());
  protected readonly stats = computed(() => statsOf(this.visible()));

  constructor() { this.data.ensureLoaded(); }

  protected select(name: 'analyse' | 'periode', value: string): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { [name]: value }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
