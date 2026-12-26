import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from './icon';

@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @if (total() > 0) {
      <nav class="pager" aria-label="Pagination">
        <span class="num" aria-live="polite">{{ from() }}–{{ to() }} sur {{ total() }}</span>
        @if (totalPages() > 1) {
          <div class="pages">
            <button type="button" class="page-btn" aria-label="Page précédente" [disabled]="page() <= 1" (click)="pageChange.emit(page() - 1)">
              <app-icon name="chevron-left" size="sm" />
            </button>
            @for (p of window(); track $index) {
              @if (p === 0) { <span aria-hidden="true">…</span> }
              @else {
                <button type="button" class="page-btn num" [attr.aria-current]="p === page() ? 'page' : null"
                        [attr.aria-label]="'Page ' + p" (click)="pageChange.emit(p)">{{ p }}</button>
              }
            }
            <button type="button" class="page-btn" aria-label="Page suivante" [disabled]="page() >= totalPages()" (click)="pageChange.emit(page() + 1)">
              <app-icon name="chevron-right" size="sm" />
            </button>
          </div>
        }
      </nav>
    }
  `,
})
export class PaginationComponent {
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly total = input.required<number>();
  readonly pageChange = output<number>();

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  protected readonly from = computed(() => (this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1));
  protected readonly to = computed(() => Math.min(this.total(), this.page() * this.pageSize()));

  /** Fenêtre de pages ; 0 = points de suspension. */
  protected readonly window = computed(() => {
    const n = this.totalPages();
    const p = this.page();
    const set = new Set([1, n, p - 1, p, p + 1].filter((x) => x >= 1 && x <= n));
    const sorted = [...set].sort((a, b) => a - b);
    const out: number[] = [];
    sorted.forEach((x, i) => {
      if (i > 0 && x - sorted[i - 1] > 1) out.push(0);
      out.push(x);
    });
    return out;
  });
}
