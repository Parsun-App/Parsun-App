import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { companyUnitsMock } from '@core/units/testing/company-units.mock';
import { CompanyUnitsSectionComponent } from '@features/platform/company/units/components/company-units-section/company-units-section.component';

describe('CompanyUnitsSectionComponent', () => {
  let component: CompanyUnitsSectionComponent;
  let service: ReturnType<typeof companyUnitsMock>;

  beforeEach(() => {
    service = companyUnitsMock();
    service.load = vi.fn(() => of(service.units()));
    service.loadPresets = vi.fn(() => of(service.presets()));
    service.update = vi.fn((data: { preset: string; units: string[] }) => {
      const normalized = service.normalizeCodes(data.units);
      service.units.set({ ...service.units(), preset: data.preset, enabledUnits: normalized });
      return of(service.units());
    });

    TestBed.configureTestingModule({
      imports: [CompanyUnitsSectionComponent],
      providers: [
        MessageService,
        { provide: CompanyUnitsService, useValue: service },
      ],
    });
    const fixture = TestBed.createComponent(CompanyUnitsSectionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads the current preset and units', () => {
    expect(component.selectedPreset()).toBe('RETAIL');
    expect(component.selectedUnits()).toEqual(['UNIT', 'KG']);
    expect(component.hasChanges()).toBe(false);
  });

  it('pre-selects the units of the chosen company type', () => {
    component.onPresetChange('CONSTRUCTION');
    expect(component.selectedPreset()).toBe('CONSTRUCTION');
    expect(component.selectedUnits()).toEqual(['UNIT', 'KG', 'M']);
    expect(component.hasChanges()).toBe(true);
  });

  it('keeps UNIT when the user removes other units', () => {
    component.onUnitsChange(['KG']);
    expect(component.selectedUnits()).toEqual(['UNIT', 'KG']);
    component.onUnitsChange([]);
    expect(component.selectedUnits()).toEqual(['UNIT']);
  });

  it('emits the selected company type and units for the parent form', () => {
    let selection: { preset: string; units: string[] } | undefined;
    component.selectionChange.subscribe((value) => (selection = value));
    component.onPresetChange('CONSTRUCTION');
    expect(selection).toEqual({ preset: 'CONSTRUCTION', units: ['UNIT', 'KG', 'M'] });
  });

  it('emits whether the selection differs from the saved units', () => {
    let dirty: boolean | undefined;
    component.dirtyChange.subscribe((value) => (dirty = value));
    component.onPresetChange('CONSTRUCTION');
    expect(dirty).toBe(true);
    component.onPresetChange('RETAIL');
    expect(dirty).toBe(false);
  });

  it('builds the unit options with UNIT locked', () => {
    const options = component.unitOptions();
    expect(options.find((item) => item.value === 'KG')?.label).toBe('Kilogramo (kg)');
    expect(options.find((item) => item.value === 'UNIT')?.disabled).toBe(true);
  });
});
