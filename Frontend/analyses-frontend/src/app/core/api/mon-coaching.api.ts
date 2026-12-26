import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ProgrammeDetailResponse } from '../../features/coaching/coaching.models';

/** Programmes sportifs du patient connecté (coaching-service, qui le reconnaît à son jeton). Lecture seule. */
@Injectable({ providedIn: 'root' })
export class MonCoachingApi {
  private readonly http = inject(HttpClient);

  programmes(): Observable<ProgrammeDetailResponse[]> { return this.http.get<ProgrammeDetailResponse[]>('/api/coaching/mes-programmes'); }
}
