import { ChangeDetectionStrategy, Component, effect, input, signal } from '@angular/core';

/** Compteur animé (désactivé sous prefers-reduced-motion). */
@Component({
  selector: 'app-count-up',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ text() }}`,
})
export class CountUpComponent {
  readonly value = input.required<number>();
  readonly decimals = input(0);
  readonly duration = input(900);

  private readonly current = signal(0);
  protected readonly text = () =>
    this.current().toLocaleString('fr-FR', {
      minimumFractionDigits: this.decimals(),
      maximumFractionDigits: this.decimals(),
    });

  constructor() {
    effect((onCleanup) => {
      const target = this.value();
      const from = this.current();
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce || from === target) { this.current.set(target); return; }
      const start = performance.now();
      const dur = this.duration();
      let raf = 0;
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        this.current.set(from + (target - from) * eased);
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      onCleanup(() => cancelAnimationFrame(raf));
    });
  }
}
