export interface CompanySettings {
  unitsEnabled: boolean;
  sellByLotEnabled: boolean;
}

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  unitsEnabled: true,
  sellByLotEnabled: true,
};
