import { Injectable, inject, signal } from '@angular/core';
import { catchError, of } from 'rxjs';
import { UserApi } from '../../../core/api/user.api';
import { User } from '../../../core/api/user.models';

/**
 * Noms des utilisateurs référencés par les rendez-vous (les ids sont des chaînes côté appointment-service).
 * GET /api/users/{id} est ouvert ; la liste complète demande un jeton, donc on résout les ids un par un.
 */
@Injectable({ providedIn: 'root' })
export class UserDirectory {
  private readonly api = inject(UserApi);
  private readonly cache = signal<Readonly<Record<string, User | null>>>({});
  private readonly requested = new Set<string>();

  ensure(ids: readonly string[]): void {
    for (const id of new Set(ids)) {
      if (this.requested.has(id) || !/^\d+$/.test(id)) continue;
      this.requested.add(id);
      this.api.getFull(Number(id)).pipe(catchError(() => of(null))).subscribe((u) => this.cache.update((c) => ({ ...c, [id]: u })));
    }
  }

  user(id: string): User | null {
    return this.cache()[id] ?? null;
  }

  /** « Prénom Nom », ou « n°id » tant que le nom n'est pas connu. */
  name(id: string): string {
    const u = this.user(id);
    return u ? `${u.prenom} ${u.nom}` : `n°${id}`;
  }
}
