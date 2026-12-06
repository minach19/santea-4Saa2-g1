import { TestBed } from '@angular/core/testing';
import { HttpRequest, HttpResponse } from '@angular/common/http';
import { firstValueFrom, of } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  it('attaches the refreshed Keycloak token to API requests', async () => {
    TestBed.configureTestingModule({
      providers: [{
        provide: AuthService,
        useValue: { getValidToken: async () => 'fresh-token' }
      }]
    });

    let outgoing: HttpRequest<unknown> | undefined;
    const response = TestBed.runInInjectionContext(() =>
      authInterceptor(
        new HttpRequest('POST', '/api/journees-sante', null),
        request => {
          outgoing = request;
          return of(new HttpResponse());
        }
      )
    );

    await firstValueFrom(response);

    expect(outgoing?.headers.get('Authorization')).toBe('Bearer fresh-token');
  });

  it('does not send the Keycloak token to non-API URLs', async () => {
    let tokenRequests = 0;
    TestBed.configureTestingModule({
      providers: [{
        provide: AuthService,
        useValue: {
          getValidToken: async () => {
            tokenRequests++;
            return 'fresh-token';
          }
        }
      }]
    });

    let outgoing: HttpRequest<unknown> | undefined;
    const response = TestBed.runInInjectionContext(() =>
      authInterceptor(
        new HttpRequest('GET', 'https://example.com/data'),
        request => {
          outgoing = request;
          return of(new HttpResponse());
        }
      )
    );

    await firstValueFrom(response);

    expect(tokenRequests).toBe(0);
    expect(outgoing?.headers.has('Authorization')).toBe(false);
  });
});
