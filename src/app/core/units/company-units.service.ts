import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, of, tap, throwError } from 'rxjs';
import { CompanyUnitsApiService } from '@core/units/company-units-api.service';
import {
  ALWAYS_ENABLED_UNIT,
  CompanyUnits,
  UNIT_KINDS,
  UnitKind,
  UnitOption,
  UnitPreset,
  UpdateCompanyUnits,
} from '@core/units/models/unit.models';

export interface UnitKindGroup {
  kind: UnitKind;
  units: UnitOption[];
}

@Injectable({ providedIn: 'root' })
export class CompanyUnitsService {
  private readonly api = inject(CompanyUnitsApiService);

  readonly units = signal<CompanyUnits | null>(null);
  readonly presets = signal<UnitPreset[]>([]);
  readonly loading = signal(false);
  readonly presetsLoading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly presetsError = signal<string | null>(null);

  readonly availableUnits = computed(() => this.units()?.availableUnits ?? []);
  readonly enabledCodes = computed(() => new Set(this.units()?.enabledUnits ?? []));
  readonly enabledUnitOptions = computed(() =>
    this.availableUnits().filter((unit) => this.enabledCodes().has(unit.code)),
  );
  readonly unitGroups = computed<UnitKindGroup[]>(() =>
    UNIT_KINDS.map((kind) => ({
      kind,
      units: this.availableUnits().filter((unit) => unit.kind === kind),
    })).filter((group) => group.units.length > 0),
  );

  private readonly unitsByCode = computed(
    () => new Map(this.availableUnits().map((unit) => [unit.code, unit])),
  );

  load(force = false): Observable<CompanyUnits> {
    const current = this.units();
    if (!force && current) return of(current);
    this.loading.set(true);
    this.error.set(null);
    return this.api.get().pipe(
      tap((units) => this.units.set(units)),
      catchError((error: unknown) => {
        this.error.set(this.errorMessage(error));
        return throwError(() => error);
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  ensureLoaded(): Observable<CompanyUnits> {
    const current = this.units();
    return current ? of(current) : this.load();
  }

  loadPresets(force = false): Observable<UnitPreset[]> {
    const current = this.presets();
    if (!force && current.length > 0) return of(current);
    this.presetsLoading.set(true);
    this.presetsError.set(null);
    return this.api.presets().pipe(
      tap((presets) => this.presets.set(presets)),
      catchError((error: unknown) => {
        this.presetsError.set(this.errorMessage(error));
        return throwError(() => error);
      }),
      finalize(() => this.presetsLoading.set(false)),
    );
  }

  update(data: UpdateCompanyUnits): Observable<CompanyUnits> {
    this.saving.set(true);
    this.error.set(null);
    const payload: UpdateCompanyUnits = {
      preset: data.preset,
      units: this.normalizeCodes(data.units),
    };
    return this.api.update(payload).pipe(
      tap((units) => this.units.set(units)),
      catchError((error: unknown) => {
        this.error.set(this.errorMessage(error));
        return throwError(() => error);
      }),
      finalize(() => this.saving.set(false)),
    );
  }

  unit(code: string | null | undefined): UnitOption | null {
    return code ? (this.unitsByCode().get(code) ?? null) : null;
  }

  label(code: string | null | undefined): string {
    const unit = this.unit(code);
    return unit?.label ?? code ?? '';
  }

  symbol(code: string | null | undefined): string {
    const unit = this.unit(code);
    return unit?.symbol ?? code ?? '';
  }

  displayLabel(code: string | null | undefined): string {
    const unit = this.unit(code);
    if (!unit) return code ?? '';
    return `${unit.label} (${unit.symbol})`;
  }

  allowsDecimals(code: string | null | undefined): boolean {
    if (!code) return true;
    const unit = this.unit(code);
    if (unit) return unit.allowsDecimals;
    return code !== ALWAYS_ENABLED_UNIT;
  }

  normalizeCodes(codes: readonly string[]): string[] {
    const selected = new Set(codes);
    selected.add(ALWAYS_ENABLED_UNIT);
    return this.availableUnits()
      .map((unit) => unit.code)
      .filter((code) => selected.has(code));
  }

  clear(): void {
    this.units.set(null);
    this.presets.set([]);
    this.error.set(null);
    this.presetsError.set(null);
  }

  private errorMessage(error: unknown): string {
    if (error instanceof Error && error.message) return error.message;
    return 'platform.company.couldNotUpdateUnits';
  }
}
