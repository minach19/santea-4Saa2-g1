import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, from, map, mergeMap, of, switchMap, toArray } from 'rxjs';
import { SanteQuotidienneApi } from '../../../core/api/sante-quotidienne.api';
import { JourneeSante } from '../../../core/api/sante.models';
import { UserApi } from '../../../core/api/user.api';
import { User } from '../../../core/api/user.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { ActivityLevel, activityOf, dailyAverage, summarize } from './nutrition-utils';

type Status = 'idle' | 'loading' | 'ready' | 'error';

const CONCURRENCY = 6;

@Injectable({ providedIn: 'root' })
export class NutritionData {
  private readonly users = inject(UserApi);
  private readonly sante = inject(SanteQuotidienneApi);

  readonly status = signal<Status>('idle');
  readonly error = signal<ApiError | null>(null);
  readonly patients = signal<User[]>([]);
  readonly journees = signal<Readonly<Record<number, JourneeSante[] | null>>>({});

  readonly unavailable = computed(() => this.patients().filter((p) => this.journees()[p.id] === null).length);

  readonly rows = computed(() =>
    this.patients().map((patient) => {
      const list = this.journees()[patient.id] ?? [];
      return { patient, summary: summarize(list, 30), activity: activityOf(this.journees()[patient.id]) as ActivityLevel };
    }),
  );

  readonly overall = computed(() => {
    const groups = Object.values(this.journees()).filter((g): g is JourneeSante[] => g !== null);
    const all = groups.flat();
    const summary = summarize(all, 30);
    return {
      summary,
      activeRecent: this.rows().filter((r) => r.activity === 'recent').length,
      caloriesSeries: dailyAverage(groups, 30, (j) => j.calories),
      eauSeries: dailyAverage(groups, 30, (j) => j.eauBue),
    };
  });

  load(force = false): void {
    if (!force && (this.status() === 'loading' || this.status() === 'ready')) return;
    this.status.set('loading');
    this.error.set(null);
    this.users
      .list('PATIENT')
      .pipe(
        switchMap((patients) =>
          patients.length === 0
            ? of({ patients, entries: [] as { id: number; list: JourneeSante[] | null }[] })
            : from(patients).pipe(
                mergeMap(
                  (patient) =>
                    this.sante.journeesOf(patient.id).pipe(
                      map((list) => ({ id: patient.id, list: list as JourneeSante[] | null })),
                      catchError(() => of({ id: patient.id, list: null as JourneeSante[] | null })),
                    ),
                  CONCURRENCY,
                ),
                toArray(),
                map((entries) => ({ patients, entries })),
              ),
        ),
      )
      .subscribe({
        next: ({ patients, entries }) => {
          this.patients.set(patients);
          this.journees.set(Object.fromEntries(entries.map((e) => [e.id, e.list])));
          this.status.set('ready');
        },
        error: (e: unknown) => {
          this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
          this.status.set('error');
        },
      });
  }
}
