import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CompanyUnitsApiService } from '@core/units/company-units-api.service';
import { CompanyUnits, UnitPreset } from '@core/units/models/unit.models';

const units: CompanyUnits = {
  preset: 'RETAIL',
  enabledUnits: ['UNIT', 'KG'],
  availableUnits: [
    { code: 'UNIT', label: 'Unidad', symbol: 'u', kind: 'COUNT', allowsDecimals: false },
    { code: 'KG', label: 'Kilogramo', symbol: 'kg', kind: 'WEIGHT', allowsDecimals: true },
  ],
};

const presets: UnitPreset[] = [
  { code: 'RETAIL', label: 'Comercio / Retail', units: ['UNIT', 'KG'] },
];

describe('CompanyUnitsApiService', () => {
  let service: CompanyUnitsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CompanyUnitsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the company units', () => {
    service.get().subscribe((response) => expect(response).toEqual(units));
    const request = http.expectOne('/api/company/units');
    expect(request.request.method).toBe('GET');
    request.flush(units);
  });

  it('loads the available presets', () => {
    service.presets().subscribe((response) => expect(response).toEqual(presets));
    const request = http.expectOne('/api/company/units/presets');
    expect(request.request.method).toBe('GET');
    request.flush(presets);
  });

  it('updates the enabled units', () => {
    const payload = { preset: 'CONSTRUCTION', units: ['UNIT', 'KG', 'M2'] };
    service.update(payload).subscribe((response) => expect(response).toEqual(units));
    const request = http.expectOne('/api/company/units');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(payload);
    request.flush(units);
  });
});
