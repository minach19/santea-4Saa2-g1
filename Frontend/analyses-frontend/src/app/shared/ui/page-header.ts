import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface Crumb {
  label: string;
  /** Absent pour la page courante. */
  link?: string;
}

export interface HeaderStat {
  label: string;
  value: string | number;
}

/** Bandeau de page : fil d'Ariane, titre, sous-titre, chiffres clés et zone d'actions (contenu projeté). Habillage : `.hero` (styles.css). */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    @if (crumbs().length) {
      <nav class="crumbs" aria-label="Fil d’Ariane">
        <ol>
          @for (c of crumbs(); track $index; let last = $last) {
            <li>
              @if (c.link && !last) { <a [routerLink]="c.link">{{ c.label }}</a> } @else { <span [attr.aria-current]="last ? 'page' : null">{{ c.label }}</span> }
            </li>
          }
        </ol>
      </nav>
    }
    <div class="row">
      <div class="heading">
        <h1>{{ title() }}</h1>
        @if (subtitle()) { <p class="sub">{{ subtitle() }}</p> }
      </div>
      <div class="actions"><ng-content /></div>
    </div>
    @if (stats().length) {
      <dl class="stats">
        @for (s of stats(); track s.label) { <div><dt>{{ s.label }}</dt><dd>{{ s.value }}</dd></div> }
      </dl>
    }
  `,
  host: { class: 'hero' },
  styles: `
    ol { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 10px; padding: 0; list-style: none; font-size: .84rem; font-weight: 550; color: var(--muted); }
    li + li::before { content: '›'; margin-right: 6px; opacity: .6; }
    a { color: var(--muted); text-decoration: none; }
    a:hover { color: var(--text); text-decoration: underline; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: var(--s2) var(--s3); flex-wrap: wrap; }
    .heading { min-width: 0; flex: 1 1 300px; }
    .actions { display: flex; gap: var(--s1); flex-wrap: wrap; }
    .stats { display: flex; flex-wrap: wrap; gap: 10px; margin: 20px 0 0; }
    .stats div { display: grid; gap: 2px; min-width: 116px; padding: 10px 16px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); }
    .stats dt { color: var(--muted); font-size: .76rem; font-weight: 600; }
    .stats dd { margin: 0; font-size: 1.3rem; font-weight: 750; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly crumbs = input<Crumb[]>([]);
  readonly stats = input<HeaderStat[]>([]);
}
