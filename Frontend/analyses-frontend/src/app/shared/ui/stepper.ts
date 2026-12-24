import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Indicateur d'étapes d'un assistant (la page gère le contenu de chaque étape). */
@Component({
  selector: 'app-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="steps" aria-label="Étapes">
      @for (s of steps(); track s; let i = $index) {
        <li [class.done]="i < current()" [class.on]="i === current()" [attr.aria-current]="i === current() ? 'step' : null">
          <span class="dot num">{{ i + 1 }}</span><span class="lbl">{{ s }}</span>
        </li>
      }
    </ol>
  `,
  styles: `
    .steps { display: flex; gap: 12px; margin: 0; padding: 0; list-style: none; }
    li { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; color: var(--muted); font-weight: 600; font-size: .9rem; }
    li::after { content: ''; flex: 1; height: 2px; background: var(--border); border-radius: 2px; }
    li:last-child { flex: none; }
    li:last-child::after { display: none; }
    .dot { display: inline-grid; place-items: center; flex: none; width: 30px; height: 30px; border-radius: 50%; border: 2px solid var(--border); background: var(--surface); font-size: .85rem; }
    li.on { color: var(--text); }
    li.on .dot { border-color: var(--acc, var(--primary)); color: var(--acc, var(--primary)); }
    li.done .dot { background: var(--acc, var(--primary)); border-color: var(--acc, var(--primary)); color: var(--btn-fg); }
    li.done::after { background: var(--acc, var(--primary)); }
    .lbl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    @media (max-width: 640px) { li:not(.on) .lbl { display: none; } li.on { flex: 2 0 auto; } }
  `,
})
export class StepperComponent {
  readonly steps = input.required<string[]>();
  /** Index (à partir de 0) de l'étape courante. */
  readonly current = input.required<number>();
}
