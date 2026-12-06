
import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { from, switchMap } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/') || req.headers.has('Authorization')) {
    return next(req);
  }

  const authService = inject(AuthService);

  return from(authService.getValidToken()).pipe(
    switchMap(token => token
      ? next(req.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`
          }
        }))
      : next(req)
    )
  );
};
