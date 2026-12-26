import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SanteQuotidienneApi } from '../../../core/api/sante-quotidienne.api';
import { Vigilance } from '../../../core/api/sante.models';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { SectionState } from '../../dossier/data/section-state';
import { SanteStore } from '../data/sante-store';

const NIVEAUX: Readonly<Record<Vigilance['niveau'], { label: string; tone: string }>> = {
  STABLE: { label: 'Comme d’habitude', tone: 'success' },
  A_SURVEILLER: { label: 'À surveiller', tone: 'warning' },
  ALERTE: { label: 'Plusieurs changements', tone: 'danger' },
};

/** Détection précoce : score expliqué des derniers jours. `compact` : seulement un rappel quand quelque chose change. */
@Component({
  selector: 'app-vigilance-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ErrorStateComponent, IconComponent, RouterLink],
  template: `
    @if (compact()) {
      @if (data.data(); as v) {
        @if (v.niveau !== 'STABLE') {
          <p [class]="'banner ' + (v.niveau === 'ALERTE' ? 'danger' : 'warning')" role="status">
            <app-icon name="alert" size="sm" />
            <span>{{ v.urgence ? v.conseil : 'Vos derniers jours sont différents de vos habitudes.' }} <a routerLink="/patient/sante/tendances">Voir pourquoi</a></span>
          </p>
        }
      }
    } @else {
      <section class="pt-card" aria-labelledby="vg-t">
        <header>
          <h2 id="vg-t"><app-icon name="shield" /> Mes derniers jours</h2>
          @if (data.data(); as v) {
            @if (v.score !== null || v.urgence) { <span [class]="'badge ' + niveau(v).tone">{{ niveau(v).label }}</span> }
          }
        </header>
        @switch (data.status()) {
          @case ('error') { <app-error-state [error]="data.error()" title="Comparaison indisponible" (retry)="load()" /> }
          @case ('ready') {
            @if (data.data(); as v) {
              @if (v.urgence) { <p class="banner danger" role="alert"><app-icon name="alert" size="sm" /> <span>{{ v.conseil }}</span></p> }
              @if (v.score === null) {
                <p class="muted">Pas encore assez de jours pour comparer. Il faut {{ v.joursRecentsRequis }} jours remplis sur les 4 derniers (vous en avez {{ v.joursRecents }}) et {{ v.joursHabituelsRequis }} jours remplis dans le mois précédent (vous en avez {{ v.joursHabituels }}).</p>
              } @else {
                <div class="score">
                  <strong>{{ v.score }}<small> / 100</small></strong>
                  <div>
                    <progress [class]="niveau(v).tone" [value]="v.score" max="100" aria-label="Score de changement"></progress>
                    <span class="muted">Plus le score est haut, plus vos derniers jours s’éloignent de vos habitudes.</span>
                  </div>
                </div>
                @if (v.signaux.length) {
                  <h3>Pourquoi ce score</h3>
                  <ul>
                    @for (s of v.signaux; track s.code) {
                      <li><span><strong>{{ s.titre }}</strong><span class="muted">{{ s.detail }}</span></span><span class="pts">+{{ s.points }}</span></li>
                    }
                  </ul>
                } @else {
                  <p>Vos mesures ressemblent à vos habitudes.</p>
                }
                @if (v.conseil && !v.urgence) { <p class="conseil">{{ v.conseil }}</p> }
              }
              @if (v.niveau !== 'STABLE') { <a class="btn btn-primary" routerLink="/patient/rendez-vous/nouveau"><app-icon name="calendar" size="sm" /> Prendre rendez-vous</a> }
              <p class="muted note">Ce score compare vos saisies entre elles. Ce n’est pas un diagnostic et il ne remplace pas l’avis d’un médecin.</p>
            }
          }
          @default { <div class="skeleton" style="height:120px" aria-busy="true" aria-label="Chargement"></div> }
        }
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    section { display: grid; gap: var(--s2); margin-bottom: var(--s3); }
    header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
    h2 { display: flex; align-items: center; gap: 10px; margin: 0; font-size: 1.15rem; }
    h2 app-icon { color: var(--mod-sante); }
    h3 { margin: 0; font-size: 1rem; }
    p { margin: 0; }
    .banner a { color: inherit; font-weight: 700; text-decoration: underline; }
    :host > .banner { margin-bottom: var(--s2); }
    .score { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 20px; }
    .score > strong { font-size: 2.4rem; line-height: 1; letter-spacing: -.02em; }
    .score small { font-size: 1rem; color: var(--muted); }
    .score > div { flex: 1 1 220px; display: grid; gap: 6px; }
    progress { appearance: none; width: 100%; height: 10px; border: 0; border-radius: 999px; overflow: hidden; background: var(--surface-2); }
    progress::-webkit-progress-bar { background: var(--surface-2); }
    progress::-webkit-progress-value { background: var(--bar); border-radius: 999px; }
    progress::-moz-progress-bar { background: var(--bar); }
    .success { --bar: var(--success-text); } .warning { --bar: var(--warning-text); } .danger { --bar: var(--danger-text); }
    ul { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
    li { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 14px; }
    li > span:first-child { display: grid; gap: 2px; }
    .pts { font-weight: 700; white-space: nowrap; }
    .conseil { font-weight: 600; }
    .btn { justify-self: start; }
    .note { font-size: .84rem; }
  `,
})
export class VigilanceCardComponent {
  private readonly api = inject(SanteQuotidienneApi);
  private readonly store = inject(SanteStore);

  readonly userId = input.required<number>();
  readonly compact = input(false);
  protected readonly data = new SectionState<Vigilance>();
  protected readonly niveau = (v: Vigilance) => NIVEAUX[v.niveau];
  private readonly cle = computed(() => ({ id: this.userId(), journees: this.store.journees() }));

  constructor() {
    // Relu après chaque saisie : les journées sont alors rechargées.
    effect(() => {
      this.cle();
      untracked(() => this.load());
    });
  }

  protected load(): void { this.data.load(this.api.vigilanceOf(this.userId())); }
}
