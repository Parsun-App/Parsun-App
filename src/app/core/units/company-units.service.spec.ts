import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { CompanyUnits, UnitPreset } from '@core/units/models/unit.models';

const units: CompanyUnits = {
  preset: 'RETAIL',
  enabledUnits: ['UNIT', 'KG'],
  availableUnits: [
    { code: 'UNIT', label: 'Unidad', symbol: 'u', kind: 'COUNT', allowsDecimals: false },
    { code: 'KG', label: 'Kilogramo', symbol: 'kg', kind: 'WEIGHT', allowsDecimals: true },
    { code: 'M', label: 'Metro', symbol: 'm', kind: 'LENGTH', allowsDecimals: true },
  ],
};

const presets: UnitPreset[] = [
  { code: 'RETAIL', label: 'Comercio / Retail', units: ['UNIT', 'KG', 'M'] },
];

describe('CompanyUnitsService', () => {
  let service: CompanyUnitsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CompanyUnitsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    service.clear();
    http.verify();
  });

  it('loads the catalog and derives enabled options', () => {
    service.load().subscribe();
    http.expectOne('/api/company/units').flush(units);

    expect(service.units()).toEqual(units);
    expect(service.enabledUnitOptions().map((unit) => unit.code)).toEqual(['UNIT', 'KG']);
    expect(service.displayLabel('KG')).toBe('Kilogramo (kg)');
    expect(service.allowsDecimals('UNIT')).toBe(false);
    expect(service.allowsDecimals('KG')).toBe(true);
  });

  it('reuses the loaded catalog without another request', () => {
    service.load().subscribe();
    http.expectOne('/api/company/units').flush(units);

    service.load().subscribe((response) => expect(response).toEqual(units));
    http.expectNone('/api/company/units');
  });

  it('loads the presets', () => {
    service.loadPresets().subscribe();
    http.expectOne('/api/company/units/presets').flush(presets);
    expect(service.presets()).toEqual(presets);
  });

  it('always keeps UNIT enabled and preserves catalog order', () => {
    service.load().subscribe();
    http.expectOne('/api/company/units').flush(units);
    const normalized = service.normalizeCodes(['M']);
    expect(normalized).toEqual(['UNIT', 'M']);
  });

  it('stores the updated units returned by the API', () => {
    service.load().subscribe();
    http.expectOne('/api/company/units').flush(units);

    service.update({ preset: 'CONSTRUCTION', units: ['UNIT', 'M'] }).subscribe();
    const request = http.expectOne('/api/company/units');
    expect(request.request.body).toEqual({ preset: 'CONSTRUCTION', units: ['UNIT', 'M'] });
    request.flush({ ...units, preset: 'CONSTRUCTION', enabledUnits: ['UNIT', 'M'] });

    expect(service.units()?.preset).toBe('CONSTRUCTION');
    expect(service.units()?.enabledUnits).toEqual(['UNIT', 'M']);
  });

  it('exposes the API error without losing the current catalog', () => {
    service.load().subscribe();
    http.expectOne('/api/company/units').flush(units);

    service.update({ preset: 'RETAIL', units: ['UNIT'] }).subscribe({ error: () => undefined });
    http
      .expectOne('/api/company/units')
      .flush({ message: 'bad unit' }, { status: 400, statusText: 'Bad Request' });

    expect(service.error()).toBeTruthy();
    expect(service.units()).toEqual(units);
  });

  it('treats unknown measurement codes as decimal quantities', () => {
    service.load().subscribe();
    http.expectOne('/api/company/units').flush(units);
    expect(service.allowsDecimals('UNKNOWN')).toBe(true);
    expect(service.allowsDecimals(undefined)).toBe(true);
    expect(service.allowsDecimals('UNIT')).toBe(false);
  });
});
