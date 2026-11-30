import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { SanteQuotidienneApi } from '../../../core/api/sante-quotidienne.api';
import { JourneeSante } from '../../../core/api/sante.models';
import { isApiError } from '../../../core/http/api-error';
import { AuthSession } from '../../../core/session/auth-session';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { formatDateFr } from '../../../core/util/dates';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { SanteStore } from '../data/sante-store';
import { SanteHistoryComponent } from '../ui/sante-history';

/** Historique des journées du patient, filtrable par dates (?du=&au=). */
@Component({
  selector: 'app-sante-history-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent, SanteHistoryComponent],
  template: `
    <div class="pt-page" style="--acc: var(--mod-sante)">
      <header class="pt-page-head rise">
        <h1>Mon historique</h1>
        <p class="pt-lead">Toutes vos journées enregistrées, de la plus récente à la plus ancienne.</p>
      </header>

      @switch (store.status()) {
        @case ('loading') {
          <div class="pt-grid" aria-busy="true" aria-label="Chargement">
            @for (i of [1, 2, 3]; track i) { <div class="pt-card pt-skel-card"><div class="skeleton" style="height:18px;width:40%"></div><div class="skeleton" style="height:48px"></div></div> }
          </div>
        }
        @case ('error') {
          <app-error-state [error]="store.error()" title="Impossible de charger votre historique" (retry)="store.reload()" />
        }
        @default {
          @if (store.journees().length === 0) {
            <app-empty-state art="chart" title="Aucune journée enregistrée" message="Commencez par noter votre première journée.">
              <a class="btn btn-primary" routerLink="/patient/sante">Noter ma journée</a>
            </app-empty-state>
          } @else {
            <form novalidate class="pt-card pt-filters" role="search" aria-label="Filtrer par dates" (submit)="$event.preventDefault()">
              <div class="field"><label for="h-du">Du</label><input #hd id="h-du" class="input" type="date" [value]="du()" (change)="setFilter('du', hd.value)" /></div>
              <div class="field"><label for="h-au">Au</label><input #ha id="h-au" class="input" type="date" [value]="au()" (change)="setFilter('au', ha.value)" /></div>
              @if (du() || au()) { <button type="button" class="btn btn-ghost" (click)="reset()"><app-icon name="x" size="sm" /> Effacer</button> }
            </form>
            <p class="muted" role="status" aria-live="polite">{{ filtered().length }} journée{{ filtered().length > 1 ? 's' : '' }}</p>
            @if (filtered().length === 0) {
              <app-empty-state art="search" title="Aucune journée sur cette période" message="Modifiez ou effacez les dates.">
                <button type="button" class="btn btn-primary" (click)="reset()">Effacer les dates</button>
              </app-empty-state>
            } @else {
              <app-sante-history [journees]="filtered()" [editable]="true" (edit)="edit($event)" (remove)="remove($event)" />
            }
          }
        }
      }
    </div>
  `,
})
export class SanteHistoryPage {
  protected readonly store = inject(SanteStore);
  private readonly api = inject(SanteQuotidienneApi);
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  protected readonly du = computed(() => this.params().get('du') ?? '');
  protected readonly au = computed(() => this.params().get('au') ?? '');
  protected readonly filtered = computed(() =>
    this.store.journees().filter((j) => (!this.du() || j.date >= this.du()) && (!this.au() || j.date <= this.au())),
  );

  constructor() {
    effect(() => {
      const id = this.session.user()?.id;
      if (id !== undefined) this.store.ensureLoaded(id);
    });
  }

  protected setFilter(name: 'du' | 'au', value: string): void {
    const queryParams: Params = { [name]: value || null };
    this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected reset(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { du: null, au: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected edit(j: JourneeSante): void {
    this.router.navigate(['/patient/sante'], { queryParams: { date: j.date } });
  }

  protected async remove(j: JourneeSante): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Supprimer cette journée ?',
      message: `La journée du ${formatDateFr(j.date)} et ses symptômes seront supprimés définitivement.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    this.api.deleteJournee(j.id).subscribe({
      next: () => {
        this.toast.success('Journée supprimée.');
        this.store.reload();
      },
      error: (e: unknown) => this.toast.error(isApiError(e) ? e.detail : 'Suppression impossible.'),
    });
  }
}
