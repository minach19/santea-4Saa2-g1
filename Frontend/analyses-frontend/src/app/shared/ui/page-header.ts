import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface Crumb {
  label: string;
  /** Absent pour la page courante. */
  link?: string;
}

/** En-tête de page : fil d'Ariane, titre, sous-titre et zone d'actions (contenu projeté). */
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
      <div>
        <h1>{{ title() }}</h1>
        @if (subtitle()) { <p class="sub">{{ subtitle() }}</p> }
      </div>
      <div class="actions"><ng-content /></div>
    </div>
  `,
  styles: `
    :host { display: block; margin-bottom: var(--s3); }
    ol { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 var(--s1); padding: 0; list-style: none; font-size: .88rem; color: var(--muted); }
    li + li::before { content: '›'; margin-right: 6px; }
    a { color: var(--muted); text-decoration: none; }
    a:hover { color: var(--text); text-decoration: underline; }
    .row { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--s2); flex-wrap: wrap; }
    .sub { color: var(--muted); margin-top: 4px; }
    .actions { display: flex; gap: var(--s1); flex-wrap: wrap; }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly crumbs = input<Crumb[]>([]);
}
