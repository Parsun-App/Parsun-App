import { Injectable, isDevMode } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { Observable, Subject, of, timer } from 'rxjs';
import { catchError, concatMap, mergeMap, tap } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class IdlePreloadingStrategy implements PreloadingStrategy {
  private static readonly DELAY_MS = 3000;
  private readonly queue = new Subject<() => Observable<unknown>>();

  constructor() {
    this.queue
      .pipe(concatMap((load) => load().pipe(catchError(() => of(null)))))
      .subscribe();
  }

  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    if (isDevMode() || route.data?.['preload'] === false) return of(null);
    return timer(IdlePreloadingStrategy.DELAY_MS).pipe(
      mergeMap(
        () =>
          new Observable<unknown>((subscriber) => {
            this.queue.next(() =>
              load().pipe(
                tap({
                  next: (value) => subscriber.next(value),
                  error: (error) => subscriber.error(error),
                  complete: () => subscriber.complete(),
                }),
                catchError(() => of(null)),
              ),
            );
          }),
      ),
    );
  }
}
