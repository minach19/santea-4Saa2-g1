import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { UserProfile } from './models';
import { Role, StatistiquesUsers, StatutCompte, User, UserRequest } from './user.models';

/** user-service. GET /{id} est ouvert ; le reste demande un jeton (liste) ou le rôle ADMIN (écriture). */
@Injectable({ providedIn: 'root' })
export class UserApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/users';

  /** Détail d'un utilisateur (ouvert, sans jeton). */
  get(id: number): Observable<UserProfile> { return this.http.get<UserProfile>(`${this.base}/${id}`); }
  getFull(id: number): Observable<User> { return this.http.get<User>(`${this.base}/${id}`); }

  list(role?: Role): Observable<User[]> {
    let params = new HttpParams();
    if (role) params = params.set('role', role);
    return this.http.get<User[]>(this.base, { params });
  }
  search(q: string): Observable<User[]> { return this.http.get<User[]>(`${this.base}/recherche`, { params: { q } }); }
  statistics(): Observable<StatistiquesUsers> { return this.http.get<StatistiquesUsers>(`${this.base}/statistiques`); }

  create(body: UserRequest): Observable<User> { return this.http.post<User>(this.base, body); }
  update(id: number, body: UserRequest): Observable<User> { return this.http.put<User>(`${this.base}/${id}`, body); }
  setStatus(id: number, statut: StatutCompte): Observable<User> {
    return this.http.patch<User>(`${this.base}/${id}/statut`, { statut });
  }
  delete(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`); }
}
