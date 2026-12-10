export type UnitKind = 'COUNT' | 'WEIGHT' | 'VOLUME' | 'LENGTH' | 'AREA';

export const UNIT_KINDS: readonly UnitKind[] = ['COUNT', 'WEIGHT', 'VOLUME', 'LENGTH', 'AREA'];

export const UNIT_KIND_LABEL_KEYS: Readonly<Record<UnitKind, string>> = {
  COUNT: 'platform.company.unitKinds.count',
  WEIGHT: 'platform.company.unitKinds.weight',
  VOLUME: 'platform.company.unitKinds.volume',
  LENGTH: 'platform.company.unitKinds.length',
  AREA: 'platform.company.unitKinds.area',
};

export const ALWAYS_ENABLED_UNIT = 'UNIT';

export const UNIT_SYMBOLS: Readonly<Record<string, string>> = {
  UNIT: 'u',
  KG: 'kg',
  G: 'g',
  MG: 'mg',
  L: 'L',
  ML: 'ml',
  M: 'm',
  CM: 'cm',
  MM: 'mm',
  M2: 'm²',
  M3: 'm³',
  T: 't',
  LB: 'lb',
  OZ: 'oz',
  GAL: 'gal',
  QT: 'qt',
  PT: 'pt',
  FLOZ: 'fl oz',
  IN: 'in',
  FT: 'ft',
  YD: 'yd',
};

export interface UnitOption {
  code: string;
  label: string;
  symbol: string;
  kind: UnitKind;
  allowsDecimals: boolean;
}

export interface CompanyUnits {
  preset: string;
  enabledUnits: string[];
  availableUnits: UnitOption[];
}

export interface UnitPreset {
  code: string;
  label: string;
  units: string[];
}

export interface UpdateCompanyUnits {
  preset: string;
  units: string[];
}
