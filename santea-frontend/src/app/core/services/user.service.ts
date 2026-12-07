
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, from, switchMap, throwError } from 'rxjs';

import { API_URL } from './api-url';
import { NutritionnisteOption, User } from '../models/user';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class UserService {

  private http = inject(HttpClient);
  private authService = inject(AuthService);

  private readonly apiUrl = `${API_URL}/users`;

  getMe(): Observable<User> {
    return from(this.authService.getValidToken()).pipe(
      switchMap(token => {
        if (!token) {
          return throwError(() => new Error('Token Keycloak absent'));
        }

        const headers = new HttpHeaders({
          Authorization: `Bearer ${token}`
        });

        return this.http.get<User>(`${this.apiUrl}/me`, { headers });
      })
    );
  }

  getNutritionnistes(): Observable<NutritionnisteOption[]> {
    return this.http.get<NutritionnisteOption[]>(
      `${this.apiUrl}/nutritionnistes`
    );
  }
}
