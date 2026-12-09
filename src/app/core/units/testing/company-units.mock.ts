import { computed, signal } from '@angular/core';
import { of } from 'rxjs';
import { CompanyUnits, UnitPreset } from '@core/units/models/unit.models';

export const TEST_UNIT_PRESETS: UnitPreset[] = [
  { code: 'RETAIL', label: 'Comercio / Retail', units: ['UNIT', 'KG'] },
  { code: 'CONSTRUCTION', label: 'Construcción / Ferretería', units: ['UNIT', 'KG', 'M'] },
];

export const TEST_COMPANY_UNITS: CompanyUnits = {
  preset: 'RETAIL',
  enabledUnits: ['UNIT', 'KG'],
  availableUnits: [
    { code: 'UNIT', label: 'Unidad', symbol: 'u', kind: 'COUNT', allowsDecimals: false },
    { code: 'KG', label: 'Kilogramo', symbol: 'kg', kind: 'WEIGHT', allowsDecimals: true },
    { code: 'M', label: 'Metro', symbol: 'm', kind: 'LENGTH', allowsDecimals: true },
  ],
};

export function companyUnitsMock(
  initial: CompanyUnits = TEST_COMPANY_UNITS,
  initialPresets: UnitPreset[] = TEST_UNIT_PRESETS,
) {
  const units = signal<CompanyUnits>(initial);
  const presets = signal<UnitPreset[]>(initialPresets);

  const allowsDecimals = (code: string | null | undefined): boolean => {
    if (!code) return true;
    const unit = units().availableUnits.find((option) => option.code === code);
    return unit?.allowsDecimals ?? code !== 'UNIT';
  };

  const normalizeCodes = (codes: readonly string[]): string[] => {
    const selected = new Set(codes);
    selected.add('UNIT');
    return units()
      .availableUnits.map((unit) => unit.code)
      .filter((code) => selected.has(code));
  };

  return {
    units,
    presets,
    loading: signal(false),
    presetsLoading: signal(false),
    saving: signal(false),
    error: signal<string | null>(null),
    presetsError: signal<string | null>(null),
    availableUnits: computed(() => units().availableUnits),
    enabledCodes: computed(() => new Set(units().enabledUnits)),
    enabledUnitOptions: computed(() =>
      units().availableUnits.filter((unit) => units().enabledUnits.includes(unit.code)),
    ),
    unitGroups: computed(() =>
      ['COUNT', 'WEIGHT', 'VOLUME', 'LENGTH', 'AREA']
        .map((kind) => ({
          kind,
          units: units().availableUnits.filter((unit) => unit.kind === kind),
        }))
        .filter((group) => group.units.length > 0),
    ),
    load: () => of(units()),
    ensureLoaded: () => of(units()),
    loadPresets: () => of(presets()),
    update: (data: { preset: string; units: string[] }) => {
      units.set({ ...units(), preset: data.preset, enabledUnits: normalizeCodes(data.units) });
      return of(units());
    },
    unit: (code: string | null | undefined) =>
      units().availableUnits.find((option) => option.code === code) ?? null,
    label: (code: string | null | undefined) =>
      units().availableUnits.find((option) => option.code === code)?.label ?? code ?? '',
    symbol: (code: string | null | undefined) =>
      units().availableUnits.find((option) => option.code === code)?.symbol ?? code ?? '',
    displayLabel: (code: string | null | undefined) => {
      const unit = units().availableUnits.find((option) => option.code === code);
      return unit ? `${unit.label} (${unit.symbol})` : (code ?? '');
    },
    allowsDecimals,
    normalizeCodes,
    clear: () => units.set(initial),
  };
}
