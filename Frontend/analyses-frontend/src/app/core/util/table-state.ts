import { Signal, computed, signal } from '@angular/core';

export interface TableOptions<T> {
  search: (row: T, q: string) => boolean;
  sorters: Record<string, (a: T, b: T) => number>;
  defaultSort: string;
  defaultDir?: 'asc' | 'desc';
  pageSize?: number;
}

/** Recherche + tri + pagination côté client, avec des signals. */
export function createTableState<T>(rows: Signal<T[]>, opts: TableOptions<T>) {
  const query = signal('');
  const sortKey = signal(opts.defaultSort);
  const sortDir = signal<'asc' | 'desc'>(opts.defaultDir ?? 'asc');
  const page = signal(1);
  const pageSize = signal(opts.pageSize ?? 8);

  const filtered = computed(() => {
    const q = query().trim().toLowerCase();
    return q ? rows().filter((r) => opts.search(r, q)) : rows();
  });
  const sorted = computed(() => {
    const cmp = opts.sorters[sortKey()];
    const dir = sortDir() === 'asc' ? 1 : -1;
    return cmp ? [...filtered()].sort((a, b) => cmp(a, b) * dir) : filtered();
  });
  const totalPages = computed(() => Math.max(1, Math.ceil(sorted().length / pageSize())));
  const currentPage = computed(() => Math.min(page(), totalPages()));
  const paged = computed(() => {
    const start = (currentPage() - 1) * pageSize();
    return sorted().slice(start, start + pageSize());
  });

  return {
    query, sortKey, sortDir, page: currentPage, pageSize, filtered, sorted, paged, totalPages,
    setQuery(q: string) { query.set(q); page.set(1); },
    setPage(p: number) { page.set(p); },
    toggleSort(key: string) {
      if (sortKey() === key) sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
      else { sortKey.set(key); sortDir.set('asc'); }
      page.set(1);
    },
    ariaSort(key: string): 'ascending' | 'descending' | 'none' {
      return sortKey() === key ? (sortDir() === 'asc' ? 'ascending' : 'descending') : 'none';
    },
  };
}
