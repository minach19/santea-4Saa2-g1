import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, forkJoin, map, merge, of, switchMap, timer } from 'rxjs';
import { EurekaApi, RegisteredService } from '../../core/api/eureka.api';
import { ApiError, isApiError } from '../../core/http/api-error';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { IconComponent } from '../../shared/ui/icon';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { StatCardComponent } from '../../shared/ui/stat-card';

interface ServiceRow extends RegisteredService {
  /** Santé Actuator ; null si le service n'expose pas Actuator. */
  health: string | null;
}

/** Services enregistrés dans Eureka, avec leur santé Actuator quand elle existe. Actualisé toutes les 30 s. */
@Component({
  selector: 'app-supervision',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ErrorStateComponent, EmptyStateComponent, IconComponent, PageHeaderComponent, StatCardComponent],
  templateUrl: './supervision.html',
})
export class SupervisionPage {
  private readonly eureka = inject(EurekaApi);
  private readonly refresh$ = new Subject<void>();

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly rows = signal<ServiceRow[]>([]);
  protected readonly checkedAt = signal<Date | null>(null);

  protected readonly healthy = computed(() => this.rows().filter((r) => this.isUp(r)).length);
  protected readonly unhealthy = computed(() => this.rows().length - this.healthy());

  constructor() {
    merge(timer(0, 30_000), this.refresh$)
      .pipe(
        switchMap(() =>
          this.eureka.services().pipe(
            switchMap((services) =>
              services.length
                ? forkJoin(services.map((s) => this.eureka.health(s.name).pipe(map((h): ServiceRow => ({ ...s, health: h?.status ?? null })))))
                : of<ServiceRow[]>([]),
            ),
            map((rows) => ({ rows, error: null as ApiError | null })),
            catchError((e: unknown) =>
              of({ rows: [] as ServiceRow[], error: isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' } }),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ rows, error }) => {
        this.rows.set(rows);
        this.error.set(error);
        this.state.set(error ? 'error' : 'ready');
        this.checkedAt.set(new Date());
      });
  }

  protected reload(): void {
    this.state.set('loading');
    this.refresh$.next();
  }

  protected isUp(r: ServiceRow): boolean {
    return r.status === 'UP' && (r.health === null || r.health === 'UP');
  }
}
