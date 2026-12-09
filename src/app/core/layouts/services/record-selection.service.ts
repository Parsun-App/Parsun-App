import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { LookupSessionService } from '@core/layouts/services/lookup-session.service';
import {
  LookupColumn,
  LookupFilterDefinition,
  LookupFilterSources,
  LookupItem,
  LookupQuery,
  LookupResult,
} from '@core/layouts/models/lookup-definition.model';
import { moduleForUrl } from '@features/platform/auth/authorization/models/permission-context';

export interface RecordSelectionOptions {
  title?: string;
  multiple?: boolean;
  selectedIds?: readonly string[];
  confirmLabel?: string;
  selectedLabel?: string;
  filters?: Record<string, string | string[]>;
  loader?: (query: LookupQuery) => Observable<LookupResult>;
  columns?: readonly LookupColumn[];
  detailColumns?: readonly LookupColumn[];
  stockMultiplier?: number;
  filterDefinitions?: (sources: LookupFilterSources) => readonly LookupFilterDefinition[];
  isItemDisabled?: (item: LookupItem, selected: readonly LookupItem[]) => boolean;
  onConfirm: (items: readonly LookupItem[]) => void;
  onCancel?: () => void;
}

@Injectable({ providedIn: 'root' })
export class RecordSelectionService {
  private readonly lookup = inject(LookupSessionService);

  open(route: string, options: RecordSelectionOptions): void {
    const module = moduleForUrl(route);
    if (!module) return;
    this.lookup.openSelection({
      route,
      module,
      label: options.title ?? 'shared.selectRecord',
      multiple: options.multiple,
      selectedIds: options.selectedIds,
      filters: options.filters,
      loader: options.loader,
      columns: options.columns,
      detailColumns: options.detailColumns,
      stockMultiplier: options.stockMultiplier,
      filterDefinitions: options.filterDefinitions,
      isItemDisabled: options.isItemDisabled,
      confirmLabel:
        options.confirmLabel ?? (options.multiple ? 'sales.orders.useSelected' : 'shared.accept'),
      selectedLabel: options.selectedLabel,
      onConfirm: options.onConfirm,
      onCancel: options.onCancel,
    });
  }
}
