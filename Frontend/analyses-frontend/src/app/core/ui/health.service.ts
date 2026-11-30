import { Injectable, inject, signal } from '@angular/core';
import { switchMap, timer } from 'rxjs';
import { HealthApi } from '../api/health.api';
import { HealthStatus } from '../api/models';

/** Interroge /actuator/health toutes les 30 s. */
@Injectable({ providedIn: 'root' })
export class HealthService {
  private readonly api = inject(HealthApi);
  readonly health = signal<HealthStatus | null>(null);
  readonly lastCheck = signal<Date | null>(null);

  constructor() {
    timer(0, 30_000).pipe(switchMap(() => this.api.health())).subscribe((h) => {
      this.health.set(h);
      this.lastCheck.set(new Date());
    });
  }
}
