import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { retry, throwError, timer } from 'rxjs';
import { HealixApi, HealixPrediction } from '../../../core/api/healix.api';
import { isApiError } from '../../../core/http/api-error';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { SectionState } from '../../dossier/data/section-state';

/** Orientation par symptômes (Healix) et historique du patient connecté. */
@Component({
  selector: 'app-healix-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe, ErrorStateComponent, IconComponent, PageHeaderComponent],
  template: `
    <div class="page" style="--acc: var(--mod-sante)">
      <app-page-header title="Analyse de symptômes" subtitle="Sélectionnez ce que vous ressentez : Healix propose une piste à discuter avec votre médecin."
        [crumbs]="[{ label: 'Accueil', link: '/patient' }, { label: 'Santé quotidienne', link: '/patient/sante' }, { label: 'Analyse de symptômes' }]" />

      <p class="banner info"><app-icon name="info" size="sm" /> <span>Ce résultat est une estimation automatique, pas un diagnostic. En cas de symptôme grave, contactez les urgences. Seuls les symptômes choisis sont envoyés au service externe Healix.</span></p>

      <div class="cols">
        <section class="card" aria-labelledby="hx-s">
          <div class="card-head"><h2 id="hx-s">Vos symptômes</h2><p>{{ selected().length }} sélectionné(s)</p></div>
          @switch (symptoms.status()) {
            @case ('error') { <app-error-state [error]="symptoms.error()" title="Healix est indisponible" (retry)="loadSymptoms()" /> }
            @case ('ready') {
              @if (selected().length) {
                <div class="chips">@for (s of selected(); track s) { <button type="button" class="on" (click)="toggle(s)" [attr.aria-label]="'Retirer ' + label(s)">{{ label(s) }} <app-icon name="x" size="sm" /></button> }</div>
              }
              <input class="input" type="search" placeholder="Rechercher un symptôme (en anglais, ex. headache)" aria-label="Rechercher un symptôme" [value]="query()" (input)="query.set($any($event.target).value)" />
              <div class="chips all">
                @for (s of choices(); track s) { <button type="button" (click)="toggle(s)">{{ label(s) }}</button> } @empty { <p class="muted">Aucun symptôme trouvé.</p> }
              </div>
              @if (error()) { <p class="banner danger" role="alert">{{ error() }}</p> }
              <button type="button" class="btn btn-primary" [disabled]="!selected().length || busy()" (click)="predict()"><app-icon name="activity" size="sm" /> {{ busy() ? 'Analyse en cours…' : 'Analyser' }}</button>
            }
            @default { <p class="muted" role="status">{{ waking() ? 'Healix se réveille : la liste s’affichera toute seule, cela peut prendre une à deux minutes.' : 'Chargement de la liste des symptômes…' }}</p><div class="skeleton" style="height:160px"></div> }
          }
        </section>

        <div class="side">
          @if (result(); as r) {
            <section class="card res" aria-live="polite">
              <p class="muted">Piste la plus probable</p>
              <h2>{{ r.result.prediction?.disease || 'Aucune piste identifiée' }}</h2>
              @if (percent(r.result.prediction?.probability); as p) {
                <div class="bar"><i [style.width.%]="p"></i></div><p class="num"><strong>{{ p | number: '1.0-1' }} %</strong> de probabilité estimée</p>
              }
              @if (r.result.prediction?.risk_level; as k) { <span class="badge plain warning">Niveau de risque : {{ k }}</span> }
              @if (r.result.explanations?.length) { <ul>@for (e of r.result.explanations; track $index) { <li>{{ e }}</li> }</ul> }
            </section>
          }
          <section class="card" aria-labelledby="hx-h">
            <div class="card-head"><h2 id="hx-h">Historique</h2></div>
            @switch (history.status()) {
              @case ('error') { <app-error-state [error]="history.error()" title="Historique indisponible" (retry)="loadHistory()" /> }
              @case ('ready') {
                <ul class="hist">
                  @for (h of history.data() ?? []; track h.id) {
                    <li><button type="button" (click)="result.set(h)"><strong>{{ h.result.prediction?.disease || 'Sans résultat' }}</strong><small class="muted">{{ h.createdAt | date: 'dd/MM/yyyy à HH:mm' }} · {{ h.symptoms.length }} symptôme(s)</small></button></li>
                  } @empty { <li class="muted">Aucune analyse pour le moment.</li> }
                </ul>
              }
              @default { <div class="skeleton" style="height:90px"></div> }
            }
          </section>
        </div>
      </div>
    </div>
  `,
  styles: `
    .cols { display: grid; gap: var(--s3); grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); align-items: start; }
    .side { display: grid; gap: var(--s3); }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
    .chips.all { max-height: 300px; overflow-y: auto; margin-top: 14px; }
    .chips button { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 14px; border: 1px solid var(--border); border-radius: 99px; background: var(--surface); color: var(--text); font-size: .88rem; font-weight: 600; }
    .chips button:hover { border-color: var(--mod-sante); }
    .chips .on { border-color: transparent; background: color-mix(in srgb, var(--mod-sante) 20%, transparent); }
    .res { border-top: 3px solid var(--mod-sante); }
    .bar { height: 10px; margin: 12px 0 6px; border-radius: 99px; background: var(--surface-2); overflow: hidden; }
    .bar i { display: block; height: 100%; background: var(--mod-sante); }
    .hist { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .hist button { width: 100%; display: grid; gap: 2px; padding: 10px 14px; border: 0; border-radius: var(--radius); background: var(--surface-2); color: var(--text); text-align: left; font: inherit; }
    @media (max-width: 900px) { .cols { grid-template-columns: 1fr; } }
  `,
})
export class HealixPage {
  private readonly api = inject(HealixApi);
  protected readonly symptoms = new SectionState<{ symptoms: string[] }>();
  protected readonly history = new SectionState<HealixPrediction[]>();
  protected readonly selected = signal<string[]>([]);
  protected readonly query = signal('');
  protected readonly busy = signal(false);
  protected readonly waking = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal<HealixPrediction | null>(null);
  protected readonly choices = computed(() => {
    const q = this.query().trim().toLowerCase(), on = this.selected();
    return (this.symptoms.data()?.symptoms ?? []).filter((s) => !on.includes(s) && (!q || this.label(s).toLowerCase().includes(q)));
  });

  constructor() { this.loadSymptoms(); this.loadHistory(); }

  /** Healix est hébergé gratuitement et s'endort sans visiteur : le premier appel échoue souvent, on insiste donc avant d'afficher une erreur. */
  protected loadSymptoms(): void {
    this.waking.set(false);
    this.symptoms.load(
      this.api.symptoms().pipe(
        retry({
          count: 4,
          delay: (e: unknown) => {
            if (!isApiError(e) || ![0, 502, 503, 504].includes(e.status)) return throwError(() => e);
            this.waking.set(true);
            return timer(5000);
          },
        }),
      ),
    );
  }
  protected loadHistory(): void { this.history.load(this.api.history()); }
  protected label(s: string): string { return s.replaceAll('_', ' '); }
  protected toggle(s: string): void { this.selected.update((l) => (l.includes(s) ? l.filter((x) => x !== s) : [...l, s])); }
  /** Healix répond tantôt une proportion (0 à 1), tantôt un pourcentage. */
  protected percent(v: number | null | undefined): number | null { return v == null || !Number.isFinite(v) ? null : Math.min(100, Math.abs(v) <= 1 ? v * 100 : v); }

  protected predict(): void {
    this.busy.set(true);
    this.error.set('');
    this.api.predict(this.selected()).subscribe({
      next: (r) => { this.busy.set(false); this.result.set(r); this.loadHistory(); },
      error: (e: unknown) => { this.busy.set(false); this.error.set(isApiError(e) ? e.detail : 'Analyse impossible pour le moment.'); },
    });
  }
}
