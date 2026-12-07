import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';

import { HealixService } from './healix.service';

describe('HealixService', () => {
  let service: HealixService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(HealixService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the symptoms through the SANTEA backend', () => {
    service.getSymptoms().subscribe(response => {
      expect(response.count).toBe(2);
      expect(response.symptoms).toEqual(['cough', 'high_fever']);
    });

    const request = http.expectOne('/api/healix/symptoms');
    expect(request.request.method).toBe('GET');
    request.flush({ count: 2, symptoms: ['cough', 'high_fever'] });
  });

  it('sends the selected symptom codes to the SANTEA backend', () => {
    const symptoms = ['high_fever', 'cough'];
    service.predict(symptoms).subscribe();

    const request = http.expectOne('/api/healix/predictions');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ symptoms });
    request.flush({
      id: 4,
      symptoms,
      result: { status: 'success', prediction: { disease: 'Cold', probability: 0.4 } },
      createdAt: '2026-12-07T10:00:00'
    });
  });

  it('loads only the authenticated patient history route', () => {
    service.getHistory().subscribe(records => expect(records).toEqual([]));

    const request = http.expectOne('/api/healix/predictions/history');
    expect(request.request.method).toBe('GET');
    request.flush([]);
  });

  it('proxies the HEALIX health check through SANTEA', () => {
    service.health().subscribe(status => expect(status.status).toBe('healthy'));

    const request = http.expectOne('/api/healix/health');
    expect(request.request.method).toBe('GET');
    request.flush({ status: 'healthy', system: 'running' });
  });
});
