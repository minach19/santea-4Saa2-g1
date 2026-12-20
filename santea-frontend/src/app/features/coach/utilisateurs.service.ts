import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, map, Observable, throwError } from 'rxjs';

import { API_URL } from '../../core/services/api-url';

export type RoleUtilisateur = 'PATIENT' | 'COACH';

/** Seules données gardées par l'interface : ni email, ni téléphone, ni date de naissance. */
export interface Utilisateur {
  id: number;
  /** Prénom et nom, ou chaîne vide s'ils ne sont pas renseignés. */
  nom: string;
}

/** Champs utilisés dans la réponse de User Service (GET /api/users?role=...). */
interface UserResponse {
  id: number;
  nom?: string | null;
  prenom?: string | null;
  role?: string | null;
  statut?: string | null;
}

/** Lecture des utilisateurs de User Service via l'API Gateway. Les erreurs portent un message affichable. */
@Injectable({ providedIn: 'root' })
export class UtilisateursService {
  /** Adresse commune du groupe (API_URL) : l'API Gateway transmet /api/users/** à User Service. */
  private readonly url = `${API_URL}/users`;

  constructor(private readonly http: HttpClient) {}

  /** Utilisateurs actifs de ce rôle (Coaching refuse un compte suspendu), par ordre alphabétique. */
  lister(role: RoleUtilisateur): Observable<Utilisateur[]> {
    return this.http.get<UserResponse[]>(this.url, { params: { role } }).pipe(
      map((utilisateurs) =>
        utilisateurs
          .filter((u) => u.role === role && u.statut === 'ACTIF' && Number.isSafeInteger(u.id))
          .map((u) => ({ id: u.id, nom: [u.prenom, u.nom].filter(Boolean).join(' ').trim() }))
          .sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.id - b.id),
      ),
      catchError((e: unknown) => throwError(() => new Error(messageErreur(e)))),
    );
  }
}

function messageErreur(e: unknown): string {
  switch (e instanceof HttpErrorResponse ? e.status : -1) {
    case 0:
      return 'impossible de joindre le serveur.';
    case 401:
      return 'User Service demande une authentification.';
    case 403:
      return 'accès refusé par User Service.';
    case 404:
      return 'User Service n’est pas accessible par la passerelle.';
    case 500:
    case 502:
    case 503:
    case 504:
      return 'User Service est momentanément indisponible.';
    default:
      return 'réponse inattendue du serveur.';
  }
}
