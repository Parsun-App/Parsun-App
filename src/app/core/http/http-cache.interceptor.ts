import { HttpEvent, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, finalize, of, shareReplay, tap } from 'rxjs';

interface CacheEntry {
  response: HttpResponse<unknown>;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 8000;
const MAX_ENTRIES = 200;
const BYPASS_PREFIXES = ['/api/auth/', '/api/notifications'];

@Injectable({ providedIn: 'root' })
export class HttpCacheStore {
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, Observable<HttpEvent<unknown>>>();

  handle(
    req: HttpRequest<unknown>,
    next: (request: HttpRequest<unknown>) => Observable<HttpEvent<unknown>>,
  ): Observable<HttpEvent<unknown>> {
    if (req.method !== 'GET') {
      this.cache.clear();
      return next(req);
    }

    if (!this.isCacheable(req)) return next(req);

    const key = this.key(req);
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return of(cached.response.clone());
    }
    if (cached) this.cache.delete(key);

    const pending = this.inFlight.get(key);
    if (pending) return pending;

    const ttl = this.ttl(req);
    const request$ = next(req).pipe(
      tap((event) => {
        if (event instanceof HttpResponse && event.ok) {
          if (this.cache.size >= MAX_ENTRIES) this.cache.clear();
          this.cache.set(key, { response: event.clone(), expiresAt: Date.now() + ttl });
        }
      }),
      finalize(() => this.inFlight.delete(key)),
      shareReplay({ bufferSize: 1, refCount: true }),
    );

    this.inFlight.set(key, request$);
    return request$;
  }

  clear(): void {
    this.cache.clear();
    this.inFlight.clear();
  }

  private isCacheable(req: HttpRequest<unknown>): boolean {
    if (req.responseType !== 'json') return false;
    const ttlHeader = req.headers.get('X-Cache-Ttl');
    if (ttlHeader === '0') return false;
    return !BYPASS_PREFIXES.some((prefix) => req.url.includes(prefix));
  }

  private ttl(req: HttpRequest<unknown>): number {
    const header = req.headers.get('X-Cache-Ttl');
    if (!header) return DEFAULT_TTL_MS;
    const seconds = Number(header);
    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : DEFAULT_TTL_MS;
  }

  private key(req: HttpRequest<unknown>): string {
    return [
      req.urlWithParams,
      req.headers.get('Authorization') ?? '',
      req.headers.get('Accept-Language') ?? '',
      req.responseType,
    ].join('\u0000');
  }
}

export const httpCacheInterceptor: HttpInterceptorFn = (req, next) =>
  inject(HttpCacheStore).handle(req, next);
