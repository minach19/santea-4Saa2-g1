import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthSession } from '../../../core/session/auth-session';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { SanteStore } from '../data/sante-store';
import { SanteTrendsComponent } from '../ui/sante-trends';
import { VigilanceCardComponent } from '../ui/vigilance-card';

/** Tendances du patient : courbes et statistiques descriptives de ses saisies. */
@Component({
  selector: 'app-sante-trends-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent, ErrorStateComponent, SanteTrendsComponent, VigilanceCardComponent],
  template: `
    <div class="pt-page" style="--acc: var(--mod-sante)">
      <header class="pt-page-head rise">
        <h1>Mes tendances</h1>
        <p class="pt-lead">Suivez l’évolution de vos mesures au fil des jours.</p>
      </header>

      @switch (store.status()) {
        @case ('loading') {
          <div class="pt-card pt-skel-card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:260px"></div></div>
        }
        @case ('error') {
          <app-error-state [error]="store.error()" title="Impossible de charger vos tendances" (retry)="store.reload()" />
        }
        @default {
          @if (store.journees().length === 0) {
            <app-empty-state art="chart" title="Pas encore de données" message="Vos courbes apparaîtront dès que vous aurez noté quelques journées.">
              <a class="btn btn-primary" routerLink="/patient/sante">Noter ma journée</a>
            </app-empty-state>
          } @else {
            @if (userId(); as id) { <app-vigilance-card [userId]="id" /> }
            <app-sante-trends [journees]="store.journees()" />
          }
        }
      }
    </div>
  `,
})
export class SanteTrendsPage {
  protected readonly store = inject(SanteStore);
  private readonly session = inject(AuthSession);
  protected readonly userId = computed(() => this.session.user()?.id ?? null);

  constructor() {
    effect(() => {
      const id = this.session.user()?.id;
      if (id !== undefined) this.store.ensureLoaded(id);
    });
  }
}
