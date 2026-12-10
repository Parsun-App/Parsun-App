import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import { HttpCacheStore, httpCacheInterceptor } from '@core/http/http-cache.interceptor';

describe('httpCacheInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let store: HttpCacheStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([httpCacheInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    store = TestBed.inject(HttpCacheStore);
    store.clear();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('deduplicates concurrent identical GET requests', () => {
    const values: unknown[] = [];
    http.get('/api/products').subscribe((value) => values.push(value));
    http.get('/api/products').subscribe((value) => values.push(value));

    const requests = httpMock.match('/api/products');
    expect(requests.length).toBe(1);
    requests[0].flush([{ id: 1 }]);

    expect(values).toEqual([[{ id: 1 }], [{ id: 1 }]]);
  });

  it('serves cached responses within the TTL', () => {
    http.get('/api/categories').subscribe();
    httpMock.expectOne('/api/categories').flush([{ id: 1 }]);

    let cached: unknown;
    http.get('/api/categories').subscribe((value) => (cached = value));

    httpMock.expectNone('/api/categories');
    expect(cached).toEqual([{ id: 1 }]);
  });

  it('invalidates cached responses after a mutation', () => {
    http.get('/api/warehouses').subscribe();
    httpMock.expectOne('/api/warehouses').flush([{ id: 1 }]);

    http.post('/api/warehouses', {}).subscribe();
    httpMock.expectOne('/api/warehouses').flush({ id: 2 });

    http.get('/api/warehouses').subscribe();
    httpMock.expectOne('/api/warehouses').flush([{ id: 2 }]);
  });

  it('does not cache requests with X-Cache-Ttl 0', () => {
    http.get('/api/search', { headers: { 'X-Cache-Ttl': '0' } }).subscribe();
    httpMock.expectOne('/api/search').flush([]);

    http.get('/api/search', { headers: { 'X-Cache-Ttl': '0' } }).subscribe();
    httpMock.expectOne('/api/search').flush([]);
  });

  it('does not cache notification or auth requests', () => {
    http.get('/api/notifications').subscribe();
    httpMock.expectOne('/api/notifications').flush([]);

    http.get('/api/notifications').subscribe();
    httpMock.expectOne('/api/notifications').flush([]);
  });
});
