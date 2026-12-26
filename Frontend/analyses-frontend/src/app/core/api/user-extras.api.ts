import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, shareReplay } from 'rxjs';

export interface PaysUtilisateur {
  id: number;
  telephone: string | null;
  indicatif: string | null;
  pays: string | null;
  drapeau: string | null;
}

/** API externes du service utilisateur de l'équipe : avatar (DiceBear) et pays du numéro de téléphone. Un échec ne bloque aucune page. */
@Injectable({ providedIn: 'root' })
export class UserExtrasApi {
  private readonly http = inject(HttpClient);
  private readonly avatars = new Map<number, Observable<string | null>>();

  /** Adresse `blob:` de l'avatar, ou null s'il est indisponible. */
  avatar(id: number): Observable<string | null> {
    let url = this.avatars.get(id);
    if (!url) {
      url = this.http.get(`/api/users/${id}/avatar`, { responseType: 'blob' }).pipe(
        map((b) => URL.createObjectURL(new Blob([b], { type: 'image/svg+xml' }))),
        catchError(() => { this.avatars.delete(id); return of(null); }),
        shareReplay(1),
      );
      this.avatars.set(id, url);
    }
    return url;
  }

  pays(id: number): Observable<PaysUtilisateur | null> {
    return this.http.get<PaysUtilisateur>(`/api/users/${id}/pays`).pipe(catchError(() => of(null)));
  }
}
