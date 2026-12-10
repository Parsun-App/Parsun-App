import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, of, shareReplay, tap, throwError } from 'rxjs';
import { CompanySettingsApiService } from './company-settings-api.service';
import { CompanySettings, DEFAULT_COMPANY_SETTINGS } from './models/company-settings.model';

@Injectable({ providedIn: 'root' })
export class CompanySettingsService {
  private readonly api = inject(CompanySettingsApiService);

  readonly settings = signal<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  readonly loaded = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly unitsEnabled = computed(() => this.settings().unitsEnabled);
  readonly sellByLotEnabled = computed(() => this.settings().sellByLotEnabled);

  private inFlight$: Observable<CompanySettings> | null = null;

  load(force = false): Observable<CompanySettings> {
    if (!force && this.loaded()) return of(this.settings());
    if (this.inFlight$) return this.inFlight$;
    this.loading.set(true);
    this.error.set(null);
    this.inFlight$ = this.api.get().pipe(
      tap((settings) => {
        this.settings.set(settings);
        this.loaded.set(true);
      }),
      catchError((error: unknown) => {
        this.error.set(this.errorMessage(error));
        return throwError(() => error);
      }),
      finalize(() => {
        this.loading.set(false);
        this.inFlight$ = null;
      }),
      shareReplay(1),
    );
    return this.inFlight$;
  }

  ensureLoaded(): Observable<CompanySettings> {
    return this.loaded() ? of(this.settings()) : this.load();
  }

  update(data: CompanySettings): Observable<CompanySettings> {
    this.saving.set(true);
    this.error.set(null);
    return this.api.update(data).pipe(
      tap((settings) => {
        this.settings.set(settings);
        this.loaded.set(true);
      }),
      catchError((error: unknown) => {
        this.error.set(this.errorMessage(error));
        return throwError(() => error);
      }),
      finalize(() => this.saving.set(false)),
    );
  }

  patch(partial: Partial<CompanySettings>): Observable<CompanySettings> {
    return this.update({ ...this.settings(), ...partial });
  }

  clear(): void {
    this.settings.set(DEFAULT_COMPANY_SETTINGS);
    this.loaded.set(false);
    this.loading.set(false);
    this.saving.set(false);
    this.error.set(null);
    this.inFlight$ = null;
  }

  private errorMessage(error: unknown): string {
    if (error instanceof Error && error.message) return error.message;
    return 'platform.company.couldNotUpdateSettings';
  }
}
