import { AfterViewInit, Directive, ElementRef, OnDestroy, inject, output } from '@angular/core';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Piège le focus dans un dialogue : focus initial, Tab/Shift+Tab cycliques,
 * Échap émet `escape`, le focus revient à l'élément d'origine à la fermeture.
 */
@Directive({
  selector: '[appFocusTrap]',
  host: { '(keydown)': 'onKeydown($event)', tabindex: '-1' },
})
export class FocusTrapDirective implements AfterViewInit, OnDestroy {
  readonly escape = output<void>();
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly previous = document.activeElement as HTMLElement | null;
  private readonly prevOverflow = document.body.style.overflow;

  constructor() { document.body.style.overflow = 'hidden'; }

  ngAfterViewInit(): void {
    setTimeout(() => {
      const root = this.el.nativeElement;
      const target = root.querySelector<HTMLElement>('[data-autofocus]') ?? this.items()[0] ?? root;
      target.focus();
    });
  }

  ngOnDestroy(): void {
    document.body.style.overflow = this.prevOverflow;
    this.previous?.focus?.();
  }

  protected onKeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape') { e.stopPropagation(); this.escape.emit(); return; }
    if (e.key !== 'Tab') return;
    const items = this.items();
    if (!items.length) { e.preventDefault(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === this.el.nativeElement)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  }

  private items(): HTMLElement[] {
    return Array.from(this.el.nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((x) => x.offsetParent !== null);
  }
}
