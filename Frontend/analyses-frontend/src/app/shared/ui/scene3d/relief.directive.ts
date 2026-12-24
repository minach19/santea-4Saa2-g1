import { DestroyRef, Directive, ElementRef, afterNextRender, effect, inject, input } from '@angular/core';
import type { Scene } from './scene';

const BANNER = '.hero:not(img), .page-head, .pt-page-head, .coaching .intro';
const CARD = '.kpi, .pt-link-card';
const TRACE = { height: 98, max: 400, min: 110, gap: 22 };

/**
 * Relief des pages, posé sur <main> : l'objet 3D du module sur la pastille du bandeau (placé par styles.css), un tracé qui passe entre le texte et les boutons,
 * et des cartes qui s'inclinent sous la souris. Purement décoratif : sans WebGL, la page reste identique.
 */
@Directive({ selector: '[appRelief]' })
export class ReliefDirective {
  /** Module affiché (voir core/nav/areas). */
  readonly appRelief = input<string | undefined>();
  private readonly main = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private scene: Scene | null = null;
  private banner: HTMLElement | null = null;
  private card: HTMLElement | null = null;
  private queued = 0;
  private readonly resized = new ResizeObserver(() => this.later());
  private readonly changed = new MutationObserver(() => this.later());

  constructor() {
    const stop = new AbortController();
    let gone = false;
    afterNextRender(async () => {
      if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) this.tilt(stop.signal);
      const { Scene } = await import('./scene');
      if (gone) return;
      this.scene = new Scene();
      if (!this.scene.supported) return void (this.scene = null);
      this.changed.observe(this.main, { childList: true, subtree: true, characterData: true });
      this.resized.observe(this.main);
      this.later();
    });
    effect(() => { this.appRelief(); this.later(); });
    inject(DestroyRef).onDestroy(() => {
      gone = true;
      stop.abort();
      cancelAnimationFrame(this.queued);
      this.changed.disconnect();
      this.resized.disconnect();
      this.scene?.destroy();
    });
  }

  private later(): void {
    if (this.scene && !this.queued) this.queued = requestAnimationFrame(() => { this.queued = 0; this.settle(); });
  }

  private settle(): void {
    const scene = this.scene, banner = this.main.querySelector<HTMLElement>(BANNER);
    if (!scene) return;
    if (banner !== this.banner) {
      if (this.banner) this.resized.unobserve(this.banner);
      if (banner) this.resized.observe(banner);
      this.banner = banner;
    }
    if (!banner) return scene.canvas.remove();
    if (scene.canvas.parentElement !== banner) banner.append(scene.canvas);
    scene.show(this.appRelief() ?? '');
    this.clearTrace(banner);
  }

  /** Le tracé du bandeau occupe l'espace libre entre le texte et les boutons ; trop peu de place, il disparaît. */
  private clearTrace(banner: HTMLElement): void {
    const b = banner.getBoundingClientRect(), style = banner.style;
    if (b.width < 600) return void ['--trace-right', '--trace-width'].forEach((p) => style.removeProperty(p));
    const crosses = (r: DOMRect) => r.width > 0 && r.bottom > b.bottom - TRACE.height && r.top < b.bottom;
    const rects = [...banner.querySelectorAll('a, button, dl > div, img, app-user-avatar')].map((e) => e.getBoundingClientRect());
    const walk = document.createTreeWalker(banner, NodeFilter.SHOW_TEXT), line = document.createRange();
    while (walk.nextNode()) if (walk.currentNode.textContent?.trim()) { line.selectNodeContents(walk.currentNode); rects.push(...line.getClientRects()); }
    // le plus grand intervalle libre de la bande basse
    let from = b.left + 116, best = [0, 0];
    for (const [l, r] of [...rects.filter(crosses).map((r) => [r.left, r.right]).sort((x, y) => x[0] - y[0]), [b.right + TRACE.gap, b.right]]) {
      if (l - from > best[1] - best[0]) best = [from, l];
      from = Math.max(from, r);
    }
    const room = best[1] - best[0] - 2 * TRACE.gap;
    style.setProperty('--trace-right', `${Math.round(b.right - best[1] + TRACE.gap)}px`);
    style.setProperty('--trace-width', `${room < TRACE.min ? 0 : Math.round(Math.min(TRACE.max, room))}px`);
  }

  private tilt(signal: AbortSignal): void {
    const rest = () => { if (this.card) { this.card.classList.remove('relief'); this.card.style.removeProperty('transform'); this.card = null; } };
    this.main.addEventListener('pointermove', (e) => {
      const card = e.pointerType === 'mouse' ? (e.target as Element).closest<HTMLElement>(CARD) : null;
      if (card !== this.card) rest();
      if (!card) return;
      this.card = card;
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.classList.add('relief');
      card.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
      card.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
      card.style.transform = `perspective(800px) rotateX(${((0.5 - y) * 9).toFixed(2)}deg) rotateY(${((x - 0.5) * 11).toFixed(2)}deg) translateY(-3px)`;
    }, { signal, passive: true });
    this.main.addEventListener('pointerleave', rest, { signal });
  }
}
