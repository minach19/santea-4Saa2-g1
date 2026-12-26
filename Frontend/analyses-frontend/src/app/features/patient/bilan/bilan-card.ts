import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, exhaustMap, timer } from 'rxjs';
import { Bilan, BilanApi } from '../../../core/api/bilan.api';
import { formatDateFr } from '../../../core/util/dates';
import { IconComponent } from '../../../shared/ui/icon';

const POLL_MS = 1500;

/** Bilan des analyses, calculé en arrière-plan : la page reste utilisable et suit l'avancement. */
@Component({
  selector: 'app-bilan-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe, IconComponent],
  template: `
    <section class="pt-card" aria-labelledby="h-bilan">
      <header>
        <span class="ico"><app-icon name="activity" /></span>
        <div class="head">
          <h2 id="h-bilan">Mon bilan d’analyses</h2>
          <p role="status" aria-live="polite">
            @if (failed()) { Le bilan est indisponible pour le moment. Réessayez dans un instant. }
            @else if (bilan(); as b) {
              @switch (b.statut) {
                @case ('EN_ATTENTE') { <span class="state wait"><i></i> En attente</span> Vous pouvez continuer à naviguer. }
                @case ('TERMINE') { <span class="state ok"><app-icon name="check" size="sm" /> Terminé</span> le {{ b.dateFin | date: 'dd/MM/yyyy à HH:mm' }} }
                @case ('ECHEC') { <span class="state ko">Échec</span> Le calcul n’a pas abouti. }
              }
            } @else { Minimum, maximum, moyenne et évolution de chaque analyse. }
          </p>
        </div>
        <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="request()">
          <app-icon [name]="bilan() ? 'refresh' : 'clipboard'" size="sm" /> {{ bilan() ? 'Actualiser le bilan' : 'Demander mon bilan' }}
        </button>
      </header>

      @if (bilan()?.statut === 'TERMINE' && bilan()!.lignes.length) {
        <div class="pt-table-wrap">
          <table class="pt-table">
            <thead><tr><th scope="col">Analyse</th><th scope="col">Dernière valeur</th><th scope="col">Évolution</th><th scope="col">Minimum</th><th scope="col">Maximum</th><th scope="col">Moyenne</th><th scope="col">Résultats</th></tr></thead>
            <tbody>
              @for (l of bilan()!.lignes; track $index) {
                <tr>
                  <th scope="row">{{ l.analyse }}<small>{{ l.unite }}</small></th>
                  <td><strong>{{ l.derniereValeur | number: '1.0-2' }}</strong><small>{{ formatDate(l.derniereDate) }}</small></td>
                  <td>
                    @if (l.variation === null) { <span class="muted">Premier résultat</span> }
                    @else if (l.variation === 0) { Stable }
                    @else { <span class="var"><app-icon [name]="l.variation > 0 ? 'arrow-up' : 'arrow-down'" size="sm" /> {{ l.variation > 0 ? '+' : '' }}{{ l.variation | number: '1.0-2' }}</span> }
                  </td>
                  <td>{{ l.minimum | number: '1.0-2' }}</td><td>{{ l.maximum | number: '1.0-2' }}</td><td>{{ l.moyenne | number: '1.0-2' }}</td><td>{{ l.nombre }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    section { display: grid; gap: var(--s2); }
    header { display: flex; align-items: center; gap: var(--s2); }
    .ico { display: grid; place-items: center; flex: none; width: 48px; height: 48px; border-radius: 14px; color: var(--mod-analyses); background: color-mix(in srgb, var(--mod-analyses) 16%, transparent); }
    .head { flex: 1; min-width: 0; }
    h2 { margin: 0; font-size: 1.2rem; }
    p { margin: 4px 0 0; color: var(--muted); font-size: .95rem; }
    .btn { flex: none; }
    .state { display: inline-flex; align-items: center; gap: 6px; margin-right: 6px; padding: 2px 10px; border-radius: 99px; background: var(--tint); color: var(--text); font-size: .86rem; font-weight: 650; }
    .state.ko { background: color-mix(in srgb, #D92D3A 16%, transparent); }
    .wait i { width: 8px; height: 8px; border-radius: 50%; background: var(--primary); animation: pulse 1.1s ease-in-out infinite; }
    .pt-table small { display: block; color: var(--muted); font-size: .8rem; font-weight: 500; }
    .pt-table thead th { white-space: nowrap; }
    .var { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
    @keyframes pulse { 50% { opacity: .25; } }
    @media (max-width: 640px) { header { flex-wrap: wrap; } .head { flex-basis: calc(100% - 80px); } header .btn { width: 100%; } }
    @media (prefers-reduced-motion: reduce) { .wait i { animation: none; } }
    @media print { header .btn { display: none; } }
  `,
})
export class BilanCardComponent {
  private readonly api = inject(BilanApi);
  private readonly destroyRef = inject(DestroyRef);
  private polling?: Subscription;

  protected readonly bilan = signal<Bilan | null>(null);
  protected readonly failed = signal(false);
  private readonly sending = signal(false);
  protected readonly busy = computed(() => this.sending() || this.bilan()?.statut === 'EN_ATTENTE');
  protected readonly formatDate = formatDateFr;

  constructor() {
    // Un bilan demandé avant de quitter la page a pu se terminer entre-temps.
    this.api.list().pipe(takeUntilDestroyed()).subscribe({ next: (l) => { if (l.length && !this.sending()) this.follow(l[0]); }, error: () => undefined });
  }

  protected request(): void {
    this.sending.set(true);
    this.failed.set(false);
    this.api.request().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (b) => { this.sending.set(false); this.follow(b); },
      error: () => { this.sending.set(false); this.failed.set(true); },
    });
  }

  private follow(b: Bilan): void {
    this.bilan.set(b);
    this.polling?.unsubscribe();
    if (b.statut !== 'EN_ATTENTE') return;
    this.polling = timer(POLL_MS, POLL_MS)
      .pipe(exhaustMap(() => this.api.get(b.id)), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (x) => { this.bilan.set(x); if (x.statut !== 'EN_ATTENTE') this.polling?.unsubscribe(); },
        error: () => { this.bilan.set(null); this.failed.set(true); },
      });
  }
}
