import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthSession } from '../../../core/session/auth-session';
import { toIsoDate } from '../../../core/util/dates';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { SanteStore } from '../data/sante-store';
import { SanteFormComponent } from '../ui/sante-form';
import { VigilanceCardComponent } from '../ui/vigilance-card';

/** Saisie rapide : la journée choisie (aujourd'hui par défaut, ?date=AAAA-MM-JJ) se crée ou se modifie ici. */
@Component({
  selector: 'app-sante-today',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ErrorStateComponent, SanteFormComponent, VigilanceCardComponent],
  template: `
    <div class="pt-page" style="--acc: var(--mod-sante)">
      <header class="pt-page-head rise">
        <h1>Ma journée</h1>
      </header>
      @if (userId(); as id) { <app-vigilance-card [userId]="id" [compact]="true" /> }

      @switch (store.status()) {
        @case ('loading') {
          <div class="pt-card pt-skel-card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:240px"></div></div>
        }
        @case ('error') {
          <app-error-state [error]="store.error()" title="Impossible de charger votre suivi" (retry)="store.reload()" />
        }
        @default {
          @if (userId(); as id) {
            <app-sante-form [userId]="id" [date]="date()" [journee]="journee()" [catalogue]="store.catalogue()" (dateChange)="changeDate($event)" />
          }
        }
      }
    </div>
  `,
})
export class SanteTodayPage {
  protected readonly store = inject(SanteStore);
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  protected readonly userId = computed(() => this.session.user()?.id ?? null);
  protected readonly date = computed(() => {
    const d = this.params().get('date');
    const today = toIsoDate(new Date());
    return d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today ? d : today;
  });
  protected readonly journee = computed(() => this.store.journees().find((j) => j.date === this.date()) ?? null);

  constructor() {
    effect(() => {
      const id = this.userId();
      if (id !== null) this.store.ensureLoaded(id);
    });
    this.store.loadCatalogue();
  }

  protected changeDate(date: string): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { date }, replaceUrl: true });
  }
}
