import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { HealthStatus } from './models';

/** Instance telle que renvoyée par GET /eureka/apps (Accept: application/json). */
interface EurekaInstance {
  instanceId: string;
  app: string;
  status: string;
  port: { $: number };
}

interface EurekaApps {
  applications: { application?: { name: string; instance: EurekaInstance[] }[] };
}

export interface RegisteredService {
  name: string;
  status: string;
  port: number;
  instances: number;
}

/** Chemin proxy de l'actuator de chaque service connu (le port n'apparaît que dans proxy.conf.json). */
const HEALTH_PATHS: Readonly<Record<string, string>> = {
  USER: '/svc/user/actuator/health',
  'ANALYSE-SERVICE': '/svc/analyse/actuator/health',
  APPOINTMENT: '/svc/appointment/actuator/health',
};

@Injectable({ providedIn: 'root' })
export class EurekaApi {
  private readonly http = inject(HttpClient);

  /** Services enregistrés. Erreur si Eureka est arrêté. */
  services(): Observable<RegisteredService[]> {
    return this.http.get<EurekaApps>('/eureka/apps', { headers: { Accept: 'application/json' } }).pipe(
      map((r) =>
        (r.applications.application ?? []).map((a) => ({
          name: a.name,
          status: a.instance.every((i) => i.status === 'UP') ? 'UP' : (a.instance[0]?.status ?? 'UNKNOWN'),
          port: a.instance[0]?.port.$ ?? 0,
          instances: a.instance.length,
        })),
      ),
    );
  }

  /** Santé Actuator d'un service ; null si le service n'expose pas Actuator (ex. santé quotidienne). */
  health(serviceName: string): Observable<HealthStatus | null> {
    const path = HEALTH_PATHS[serviceName.toUpperCase()];
    if (!path) return of(null);
    return this.http.get<HealthStatus>(path).pipe(catchError(() => of({ status: 'DOWN' } as HealthStatus)));
  }
}
