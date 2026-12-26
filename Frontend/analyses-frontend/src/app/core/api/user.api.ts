import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { isApiError } from '../http/api-error';
import { UserProfile } from './models';
import { Role, StatistiquesUsers, StatutCompte, User, UserRequest } from './user.models';

/** user-service. GET /{id} est ouvert ; le reste demande un jeton (liste) ou le rôle ADMIN (écriture). */
@Injectable({ providedIn: 'root' })
export class UserApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/users';
  /** Service utilisateur de l'équipe : refuse les e-mails jetables et conserve les soignants attitrés du patient. */
  private readonly equipe = '/api/users-equipe';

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

  /** Le service de l'équipe contrôle l'e-mail ; s'il est arrêté (503, ou passerelle injoignable), user-service prend le relais. */
  create(body: UserRequest): Observable<User> {
    return this.http.post<User>(this.equipe, body).pipe(
      catchError((e: unknown) => (isApiError(e) && (e.status === 503 || e.status === 0) ? this.http.post<User>(this.base, body) : throwError(() => e))),
    );
  }
  /** Un patient passe par le service de l'équipe : user-service effacerait son médecin et son nutritionniste attitrés. */
  update(id: number, body: UserRequest): Observable<User> { return this.http.put<User>(`${this.baseFor(body.role)}/${id}`, body); }
  setStatus(user: Pick<User, 'id' | 'role'>, statut: StatutCompte): Observable<User> {
    return this.http.patch<User>(`${this.baseFor(user.role)}/${user.id}/statut`, { statut });
  }
  delete(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`); }

  private baseFor(role: Role): string { return role === 'PATIENT' ? this.equipe : this.base; }
}
