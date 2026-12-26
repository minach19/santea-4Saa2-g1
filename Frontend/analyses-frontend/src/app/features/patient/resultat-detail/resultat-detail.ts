import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthSession } from '../../../core/session/auth-session';
import { formatDateFr, toIsoDate } from '../../../core/util/dates';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { LogoComponent } from '../../../shared/ui/logo';
import { PatientData } from '../data/patient-data';
import { statsOf, trendOf } from '../data/series';
import { ChartBlockComponent } from '../ui/chart-block';
import { DataTableComponent } from '../ui/data-table';
import { TrendComponent } from '../ui/trend';

/** Détail d'un résultat. Les données viennent de la liste du patient connecté : un résultat d'un autre patient reste introuvable. */
@Component({
  selector: 'app-patient-resultat-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, DecimalPipe, EmptyStateComponent, ErrorStateComponent, IconComponent, LogoComponent,
    ChartBlockComponent, DataTableComponent, TrendComponent,
  ],
  templateUrl: './resultat-detail.html',
})
export class ResultatDetailPage {
  /** Paramètre de route :id (withComponentInputBinding). */
  readonly id = input.required<string>();

  protected readonly data = inject(PatientData);
  protected readonly patient = inject(AuthSession).user;
  protected readonly today = formatDateFr(toIsoDate(new Date()));
  protected readonly formatDate = formatDateFr;

  protected readonly result = computed(() => {
    const id = Number(this.id());
    return this.data.results().find((r) => r.id === id) ?? null;
  });
  /** Résultats de la même analyse, du plus ancien au plus récent. */
  protected readonly history = computed(() => {
    const r = this.result();
    return r ? this.data.series().find((s) => s.analyse.id === r.analyse.id)?.results ?? [] : [];
  });
  protected readonly historyDesc = computed(() => [...this.history()].reverse());
  protected readonly stats = computed(() => statsOf(this.history()));
  /** Variation par rapport au résultat précédent de la même analyse. */
  protected readonly trend = computed(() => {
    const r = this.result();
    if (!r) return null;
    const list = this.history();
    const i = list.findIndex((x) => x.id === r.id);
    return i > 0 ? trendOf(r.valeur, list[i - 1].valeur) : null;
  });

  constructor() { this.data.ensureLoaded(); }

  protected print(): void { window.print(); }
}
