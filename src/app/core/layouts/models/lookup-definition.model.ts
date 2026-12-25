import { Injector } from '@angular/core';
import type { TextBadgeVariant } from '@shared/components/ui/text-badge/text-badge.component';
import { Observable } from 'rxjs';

export interface LookupFilterOption {
  label: string;
  value: string;
}

export type LookupFilterKind = 'select' | 'multiselect' | 'date';

export type LookupFilterValue = string | string[];

export interface LookupFilterDefinition {
  key: string;
  label: string;
  kind?: LookupFilterKind;
  options?: readonly LookupFilterOption[];
  defaultValue: LookupFilterValue;
  resetKeys?: readonly string[];
  lookup?: {
    route: string;
    title?: string;
  };
}

export interface LookupFilterValueMap {
  readonly [key: string]: LookupFilterValue;
}

export interface LookupFilterSources {
  values: LookupFilterValueMap;
  categories: readonly LookupFilterOption[];
  registers: readonly LookupFilterOption[];
  roles: readonly LookupFilterOption[];
  actionLabel?: string;
}

export interface LookupQuery {
  label: string;
  search: string;
  page: number;
  size: number;
  filters: Readonly<Record<string, LookupFilterValue>>;
}

export type LookupDetailValue = string | number;

export interface LookupBadge {
  variant: TextBadgeVariant;
}

export interface LookupColumn {
  key: string;
  label: string;
  width?: string;
  format?: 'text' | 'date' | 'number' | 'currency';
  translate?: boolean;
  mono?: boolean;
  muted?: boolean;
  emphasis?: boolean;
  alignRight?: boolean;
  unit?: boolean;
  badge?: boolean;
}

export interface LookupStockControl {
  mode: 'inline' | 'button';
  labelKey: string;
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  maxFractionDigits?: number;
  disabled?: boolean;
  change?: (value: number) => void;
  action?: () => void | Promise<void>;
  actionLabelKey?: string;
  sellByLot?: boolean;
  lotLabel?: string;
  lot?: {
    sellByLot: boolean;
    label: string;
    change: (sellByLot: boolean) => void;
  };
}

export type LookupDetailTone = 'default' | 'success' | 'info' | 'warning' | 'danger';

export interface LookupDetailRow {
  labelKey: string;
  value: string;
  tone?: LookupDetailTone;
}

export interface LookupDetail {
  rows: readonly LookupDetailRow[];
}

export interface LookupItem {
  id: string;
  label: string;
  description: string;
  cells?: Readonly<Record<string, string>>;
  badges?: Readonly<Record<string, LookupBadge>>;
  detail?: LookupDetail;
  details?: readonly Readonly<Record<string, LookupDetailValue>>[];
  loadDetails?: () => Observable<readonly Readonly<Record<string, LookupDetailValue>>[]>;
  disabled?: boolean;
  stock?: LookupStockControl;
  unit?: string;
  lot?: {
    sellByLot: boolean;
    label: string;
    change: (sellByLot: boolean) => void;
  };
  data?: unknown;
}

export interface LookupResult {
  items: LookupItem[];
  total: number;
}

export interface LookupRecordRoutes {
  detail: (id: string) => readonly string[];
  edit: (id: string) => readonly string[];
}

export interface LookupDefinition {
  route: string;
  columns?: readonly LookupColumn[];
  load: (injector: Injector, query: LookupQuery) => Observable<LookupResult>;
  filters: (sources: LookupFilterSources) => readonly LookupFilterDefinition[];
  loadFilterSources?: (injector: Injector, sources: LookupFilterSources) => void;
  recordRoutes: LookupRecordRoutes;
}
