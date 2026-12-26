import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatDateFr } from '../../core/util/dates';
import { IconComponent } from './icon';

export interface TimelineItem {
  id: string;
  /** AAAA-MM-JJ */
  date: string;
  /** HH:mm, facultatif */
  time?: string;
  title: string;
  detail?: string;
  icon: string;
  /** Variable CSS d'accent du module, ex. `var(--mod-rdv)`. */
  accent: string;
  /** Lien de navigation facultatif (commandes du routerLink). */
  link?: string[];
}

/** Chronologie verticale d'événements (déjà triés par l'appelant). */
@Component({
  selector: 'app-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  template: `
    <ol class="tl" [attr.aria-label]="label()">
      @for (e of items(); track e.id) {
        <li [style.--acc]="e.accent">
          <span class="dot" aria-hidden="true"><app-icon [name]="e.icon" size="sm" /></span>
          <div class="body">
            <p class="when num">{{ fmt(e.date) }}@if (e.time) { · {{ e.time }} }</p>
            @if (e.link) { <a class="ttl" [routerLink]="e.link">{{ e.title }}</a> } @else { <p class="ttl">{{ e.title }}</p> }
            @if (e.detail) { <p class="det">{{ e.detail }}</p> }
          </div>
        </li>
      }
    </ol>
  `,
  styles: `
    .tl { margin: 0; padding: 0; list-style: none; display: grid; gap: 0; position: relative; }
    li { display: grid; grid-template-columns: 36px 1fr; gap: var(--s2); padding-bottom: var(--s3); position: relative; }
    li::before { content: ''; position: absolute; left: 17px; top: 36px; bottom: 0; width: 2px; background: var(--border); }
    li:last-child::before { display: none; }
    .dot { width: 36px; height: 36px; display: grid; place-items: center; border-radius: 50%; color: var(--acc); background: color-mix(in srgb, var(--acc) 16%, var(--surface)); }
    .when { margin: 0; color: var(--muted); font-size: .85rem; }
    .ttl { margin: 2px 0 0; font-weight: 650; color: var(--text); text-decoration: none; display: inline-block; }
    a.ttl:hover { color: var(--link); text-decoration: underline; }
    .det { margin: 2px 0 0; color: var(--muted); font-size: .92rem; overflow-wrap: anywhere; }
  `,
})
export class TimelineComponent {
  readonly items = input.required<TimelineItem[]>();
  readonly label = input('Chronologie');
  protected readonly fmt = formatDateFr;
}
