import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { GoogleApi, GoogleHealthResult, GoogleHealthStatus, googleConnectError, openGoogle } from '../../../core/api/google.api';
import { isApiError } from '../../../core/http/api-error';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { HeaderStat, PageHeaderComponent } from '../../../shared/ui/page-header';
import { SectionState } from '../../dossier/data/section-state';

/** Pas et calories lus dans Google Health. */
@Component({
  selector: 'app-google-health-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe, ErrorStateComponent, IconComponent, PageHeaderComponent],
  template: `
    <div class="page" style="--acc: var(--mod-sante)">
      <app-page-header title="Mon activité physique" subtitle="Vos pas et vos calories, lus automatiquement depuis Google Health."
        [crumbs]="[{ label: 'Accueil', link: '/patient' }, { label: 'Santé quotidienne', link: '/patient/sante' }, { label: 'Activité' }]" [stats]="stats()">
        @if (status.data()?.connected) {
          <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="sync()"><app-icon name="refresh" size="sm" /> Synchroniser</button>
          <button type="button" class="btn btn-ghost" [disabled]="busy()" (click)="disconnect()">Déconnecter</button>
        }
      </app-page-header>

      @switch (status.status()) {
        @case ('error') { <app-error-state [error]="status.error()" title="Google Health est indisponible" (retry)="load()" /> }
        @case ('ready') {
          @if (!status.data()?.connected) {
            <section class="card connect">
              <span class="ic"><app-icon name="heart" /></span>
              <h2>Reliez Google Health</h2>
              <p class="muted">Vos pas et vos calories brûlées s’ajoutent ici sans saisie. Vous pouvez vous déconnecter à tout moment.</p>
              <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="connect()"><app-icon name="link" size="sm" /> Relier mon compte</button>
            </section>
          } @else {
            <section class="card" aria-labelledby="gh-h">
              <div class="card-head"><h2 id="gh-h">Pas par jour</h2><p>Objectif : {{ status.data()?.dailyGoalSteps | number }} pas</p></div>
              @if (days().length === 0) { <p class="muted">Aucune donnée. Lancez une synchronisation.</p> }
              <ul class="days">
                @for (d of days(); track d.date) {
                  <li><span class="num">{{ d.date | date: 'dd/MM' }}</span><div class="bar"><i [style.width.%]="ratio(d.steps)"></i></div><strong class="num">{{ (d.steps | number) ?? '—' }}</strong><small class="muted num">{{ d.caloriesBurned === null ? '' : (d.caloriesBurned | number: '1.0-0') + ' kcal' }}</small></li>
                }
              </ul>
            </section>
          }
        }
        @default { <div class="card"><div class="skeleton" style="height:180px"></div></div> }
      }
    </div>
  `,
  styles: `
    .connect { display: grid; justify-items: center; gap: 12px; padding: 48px 24px; text-align: center; }
    .connect p { max-width: 46ch; margin: 0; }
    .ic { display: grid; place-items: center; width: 64px; height: 64px; border-radius: 20px; color: var(--mod-sante); background: color-mix(in srgb, var(--mod-sante) 16%, transparent); }
    .days { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .days li { display: grid; grid-template-columns: 52px 1fr 70px 80px; gap: 12px; align-items: center; }
    .bar { height: 12px; border-radius: 99px; background: var(--surface-2); overflow: hidden; }
    .bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--mod-sante), var(--primary)); }
  `,
})
export class GoogleHealthPage {
  private readonly api = inject(GoogleApi);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly status = new SectionState<GoogleHealthStatus>();
  protected readonly data = signal<GoogleHealthResult | null>(null);
  protected readonly busy = signal(false);
  protected readonly days = computed(() => [...(this.data()?.history ?? [])].sort((a, b) => b.date.localeCompare(a.date)));
  protected readonly stats = computed<HeaderStat[]>(() => {
    const d = this.data();
    return d ? [{ label: 'Pas aujourd’hui', value: d.totalStepsToday?.toLocaleString('fr-FR') ?? '—' }, { label: 'Objectif atteint', value: d.progressPercent === null ? '—' : `${Math.round(d.progressPercent)} %` }] : [];
  });

  constructor() {
    this.load();
    const route = inject(ActivatedRoute), q = route.snapshot.queryParamMap;
    if (q.has('googleHealth')) {
      const message = q.get('googleHealthMessage');
      if (message) this.toast.error(message);
      void inject(Router).navigate([], { relativeTo: route, queryParams: {}, replaceUrl: true });
    }
  }

  protected load(): void {
    this.status.load(this.api.healthStatus());
    this.api.healthHistory().subscribe({ next: (d) => this.data.set(d), error: () => this.data.set(null) });
  }

  protected ratio(steps: number | null): number {
    return Math.min(100, ((steps ?? 0) / (this.status.data()?.dailyGoalSteps || 10_000)) * 100);
  }

  protected connect(): void {
    this.busy.set(true);
    this.api.healthUrl().subscribe({
      next: (r) => { this.busy.set(false); if (!openGoogle(r.authorizationUrl)) this.toast.error('Adresse de connexion Google inattendue.'); },
      error: (e: unknown) => { this.busy.set(false); this.toast.error(googleConnectError(e)); },
    });
  }

  protected sync(): void {
    this.busy.set(true);
    this.api.healthSync().subscribe({ next: (d) => { this.busy.set(false); this.data.set(d); this.toast.success(d.noData ? 'Aucune nouvelle donnée.' : 'Activité synchronisée.'); }, error: (e: unknown) => this.failed(e) });
  }

  protected async disconnect(): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Déconnecter Google Health ?', message: 'La lecture automatique de vos pas s’arrêtera.', confirmLabel: 'Déconnecter', danger: true });
    if (!ok) return;
    this.busy.set(true);
    this.api.healthDisconnect().subscribe({ next: () => { this.busy.set(false); this.load(); this.toast.success('Google Health déconnecté.'); }, error: (e: unknown) => this.failed(e) });
  }

  private failed(e: unknown): void {
    this.busy.set(false);
    this.toast.error(isApiError(e) ? e.detail : 'Opération impossible.');
  }
}
