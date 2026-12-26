import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthSession } from '../../../core/session/auth-session';
import { formatDateFr } from '../../../core/util/dates';
import { SparklineComponent } from '../../../shared/charts/sparkline';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { PatientData } from '../data/patient-data';
import { ResultCardComponent } from '../ui/result-card';
import { TrendComponent } from '../ui/trend';

const RECENT_COUNT = 3;

@Component({
  selector: 'app-patient-accueil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, DecimalPipe, SparklineComponent, EmptyStateComponent, ErrorStateComponent, IconComponent,
    ResultCardComponent, TrendComponent,
  ],
  templateUrl: './accueil.html',
})
export class AccueilPage {
  protected readonly data = inject(PatientData);
  private readonly session = inject(AuthSession);
  protected readonly firstName = computed(() => this.session.user()?.prenom ?? '');
  protected readonly latest = computed(() => this.data.results()[0] ?? null);
  protected readonly recent = computed(() => this.data.results().slice(0, RECENT_COUNT));
  protected readonly formatDate = formatDateFr;

  constructor() { this.data.ensureLoaded(); }

  protected values(results: { valeur: number }[]): number[] { return results.map((r) => r.valeur); }
}
