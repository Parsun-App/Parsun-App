import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import {
  ListNavigationColumn,
  ListNavigationService,
  NavigationRecord,
} from '@shared/components/list/list-navigation.service';
import { NavigationActionDefinition } from '@core/layouts/config/list-navigation.config';
import {
  LookupColumn,
  LookupDefinition,
  LookupFilterDefinition,
  LookupFilterOption,
  LookupFilterSources,
  LookupFilterValue,
  LookupItem,
  LookupQuery,
  LookupResult,
} from '@core/layouts/models/lookup-definition.model';
import { LookupDefinitionRegistry } from '@shared/services/lookup-definition.registry';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { MessageService } from 'primeng/api';

export interface LookupSessionConfig {
  route: string;
  label: string;
  module: BusinessModule;
  definitionAction: NavigationActionDefinition;
  queryParams?: Record<string, string>;
  onSelect: (item: LookupItem) => void;
}

export interface LookupSelectionConfig {
  route: string;
  label: string;
  module: BusinessModule;
  multiple?: boolean;
  selectedIds?: readonly string[];
  confirmLabel?: string;
  selectedLabel?: string;
  filters?: Record<string, LookupFilterValue>;
  loader?: (query: LookupQuery) => Observable<LookupResult>;
  columns?: readonly LookupColumn[];
  detailColumns?: readonly LookupColumn[];
  stockMultiplier?: number;
  filterDefinitions?: (sources: LookupFilterSources) => readonly LookupFilterDefinition[];
  isItemDisabled?: (item: LookupItem, selected: readonly LookupItem[]) => boolean;
  onConfirm: (items: readonly LookupItem[]) => void;
  onCancel?: () => void;
}

interface LookupSessionStart {
  columns?: () => readonly ListNavigationColumn[];
  action?: NavigationActionDefinition;
  selection?: {
    multiple: boolean;
    selectedIds: readonly string[];
    confirmLabel?: string;
    selectedLabel?: string;
    filters?: Record<string, LookupFilterValue>;
    loader?: (query: LookupQuery) => Observable<LookupResult>;
    columns?: readonly LookupColumn[];
    detailColumns?: readonly LookupColumn[];
    stockMultiplier?: number;
    filterDefinitions?: (sources: LookupFilterSources) => readonly LookupFilterDefinition[];
    isItemDisabled?: (item: LookupItem, selected: readonly LookupItem[]) => boolean;
    onConfirm: (items: readonly LookupItem[]) => void;
    onCancel?: () => void;
  };
}

@Injectable({ providedIn: 'root' })
export class LookupSessionService {
  private readonly injector = inject(Injector);
  private readonly navigation = inject(ListNavigationService);
  private readonly messages = inject(MessageService, { optional: true });
  private readonly registry = inject(LookupDefinitionRegistry);

  open(config: LookupSessionConfig): void {
    const { route, label, module, definitionAction, onSelect } = config;
    this.start(route, label, module, {
      action: definitionAction,
      selection: undefined,
      onSelect,
    });
  }

  openSelection(config: LookupSelectionConfig): void {
    const {
      route,
      label,
      module,
      multiple,
      selectedIds,
      confirmLabel,
      selectedLabel,
      onConfirm,
      onCancel,
    } = config;
    this.start(route, label, module, {
      selection: {
        multiple: multiple ?? false,
        selectedIds: selectedIds ?? [],
        confirmLabel,
        selectedLabel,
        filters: config.filters,
        loader: config.loader,
        columns: config.columns,
        detailColumns: config.detailColumns,
        stockMultiplier: config.stockMultiplier,
        filterDefinitions: config.filterDefinitions,
        isItemDisabled: config.isItemDisabled,
        onConfirm,
        onCancel,
      },
    });
  }

  private start(
    route: string,
    label: string,
    module: BusinessModule,
    options: LookupSessionStart & { onSelect?: (item: LookupItem) => void },
  ): void {
    const definition = this.registry.find(route);
    if (!definition) return;
    const items = signal<LookupItem[]>([]);
    const loading = signal(false);
    const total = signal(0);
    const first = signal(0);
    const rows = signal(10);
    const filterDefinitions = (sources: LookupFilterSources) =>
      options.selection?.filterDefinitions
        ? options.selection.filterDefinitions(sources)
        : definition.filters(sources);
    const filterValues = signal<Record<string, LookupFilterValue>>({
      ...this.defaultsFor(filterDefinitions),
      ...(options.selection?.filters ?? {}),
    });
    const filterSources: {
      values: Record<string, LookupFilterValue>;
      categories: LookupFilterOption[];
      registers: LookupFilterOption[];
      roles: LookupFilterOption[];
      actionLabel?: string;
    } = {
      values: filterValues(),
      categories: [],
      registers: [],
      roles: [],
      actionLabel: label,
    };
    const filters = () =>
      filterDefinitions({ ...filterSources, values: filterValues() }).map((filter) => ({
        label: filter.label,
        kind: filter.kind ?? 'select',
        value: filterValues()[filter.key] ?? filter.defaultValue,
        options: [...(filter.options ?? [])],
        lookup: filter.lookup,
        change: (value: string | string[]) => {
          filterValues.update((values) => {
            const next = { ...values, [filter.key]: value };
            for (const resetKey of filter.resetKeys ?? []) {
              next[resetKey] = Array.isArray(next[resetKey])
                ? []
                : typeof next[resetKey] === 'string'
                  ? ''
                  : next[resetKey];
            }
            return next;
          });
        },
      }));
    let search = '';
    let request: Subscription | undefined;
    const owner = {};
    const records = computed<NavigationRecord[]>(() =>
      items().map((item) => ({
        id: item.id,
        key: item.id,
        label: item.label,
        description: item.description,
        cells: item.cells,
        badges: item.badges,
        detail: item.detail,
        details: item.details,
        loadDetails: item.loadDetails,
        disabled: item.disabled,
        stock: item.stock,
        unit: item.unit,
        lot: item.lot,
        data: item.data,
        action: options.action
          ? () => ({
              ...options.action!,
              command: () => options.onSelect?.(item),
            })
          : () => undefined,
      })),
    );
    const load = () => {
      request?.unsubscribe();
      loading.set(true);
      const query = {
        label,
        search,
        page: Math.floor(first() / rows()),
        size: rows(),
        filters: filterValues(),
      };
      request = (
        options.selection?.loader
          ? options.selection.loader(query)
          : definition.load(this.injector, query)
      ).subscribe({
        next: (result) => {
          items.set(result.items);
          total.set(result.total);
          loading.set(false);
        },
        error: () => {
          items.set([]);
          total.set(0);
          loading.set(false);
          this.messages?.add({
            severity: 'error',
            summary: label,
            detail: 'No se pudieron cargar los registros. Intente buscar de nuevo.',
          });
        },
      });
    };
    definition.loadFilterSources?.(this.injector, filterSources);
    this.navigation.session.set({
      owner,
      title: label,
      module,
      records,
      filters,
      columns: options.selection?.columns
        ? () => options.selection!.columns ?? []
        : definition.columns
          ? () => definition.columns ?? []
          : undefined,
      detailColumns: options.selection?.detailColumns
        ? () => options.selection!.detailColumns ?? []
        : undefined,
      selection: options.selection
        ? {
            multiple: options.selection.multiple,
            selectedIds: options.selection.selectedIds,
            confirmLabel: options.selection.confirmLabel,
            selectedLabel: options.selection.selectedLabel,
            stockMultiplier: options.selection.stockMultiplier,
            isDisabled: options.selection.isItemDisabled
              ? (record, selected) => {
                  const item = items().find((entry) => entry.id === record.id);
                  if (!item) return false;
                  const selectedItems = selected
                    .map((entry) => items().find((itemEntry) => itemEntry.id === entry.id))
                    .filter((entry): entry is LookupItem => !!entry);
                  return options.selection!.isItemDisabled!(item, selectedItems);
                }
              : undefined,
            onConfirm: (selected) => {
              const selectedItems = selected
                .map((record) => items().find((item) => item.id === record.id))
                .filter((item): item is LookupItem => !!item);
              options.selection!.onConfirm(selectedItems);
            },
            onCancel: options.selection.onCancel,
          }
        : undefined,
      loading,
      total,
      first,
      rows,
      search: (term) => {
        search = term;
        first.set(0);
        load();
      },
      paginate: (event) => {
        first.set(event.first);
        rows.set(event.rows);
        load();
      },
      applyFilters: () => {
        first.set(0);
        load();
      },
      resetFilters: () => {
        filterValues.update((values) => {
          const next = { ...values };
          for (const filter of filterDefinitions({ ...filterSources, values })) {
            next[filter.key] = Array.isArray(filter.defaultValue)
              ? [...filter.defaultValue]
              : filter.defaultValue;
          }
          return next;
        });
        first.set(0);
        load();
      },
      onClose: () => request?.unsubscribe(),
    });
    load();
  }

  private defaultsFor(
    definitions: (sources: LookupFilterSources) => readonly LookupFilterDefinition[],
  ): Record<string, LookupFilterValue> {
    const defaults: Record<string, LookupFilterValue> = {};
    for (const filter of definitions({
      values: {},
      categories: [],
      registers: [],
      roles: [],
    })) {
      defaults[filter.key] = Array.isArray(filter.defaultValue)
        ? [...filter.defaultValue]
        : filter.defaultValue;
    }
    return defaults;
  }
}
