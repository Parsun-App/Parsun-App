import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CompanySettingsService } from './company-settings.service';
import { CompanySettings } from './models/company-settings.model';

describe('CompanySettingsService', () => {
  let service: CompanySettingsService;
  let http: HttpTestingController;

  const disabled: CompanySettings = { unitsEnabled: false, sellByLotEnabled: false };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CompanySettingsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    service.clear();
    http.verify();
  });

  it('starts with both settings enabled by default', () => {
    expect(service.unitsEnabled()).toBe(true);
    expect(service.sellByLotEnabled()).toBe(true);
    expect(service.loaded()).toBe(false);
  });

  it('loads the global settings once', () => {
    service.load().subscribe();
    http.expectOne('/api/company/settings').flush(disabled);

    expect(service.unitsEnabled()).toBe(false);
    expect(service.sellByLotEnabled()).toBe(false);
    expect(service.loaded()).toBe(true);

    service.load().subscribe();
    http.expectNone('/api/company/settings');
  });

  it('updates both settings with a PUT', () => {
    service.update(disabled).subscribe();

    const request = http.expectOne('/api/company/settings');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(disabled);
    request.flush(disabled);

    expect(service.unitsEnabled()).toBe(false);
    expect(service.sellByLotEnabled()).toBe(false);
  });

  it('patches a single setting while keeping the other value', () => {
    service.update({ unitsEnabled: true, sellByLotEnabled: false }).subscribe();
    http.expectOne('/api/company/settings').flush({ unitsEnabled: true, sellByLotEnabled: false });

    service.patch({ unitsEnabled: false }).subscribe();

    const request = http.expectOne('/api/company/settings');
    expect(request.request.body).toEqual({ unitsEnabled: false, sellByLotEnabled: false });
    request.flush(disabled);
  });

  it('falls back to defaults after clearing', () => {
    service.load().subscribe();
    http.expectOne('/api/company/settings').flush(disabled);

    service.clear();

    expect(service.unitsEnabled()).toBe(true);
    expect(service.sellByLotEnabled()).toBe(true);
    expect(service.loaded()).toBe(false);
  });
});
