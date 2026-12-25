import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { TranslationService } from '@core/i18n/translation.service';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { ButtonModule } from 'primeng/button';
import { Popover, PopoverModule } from 'primeng/popover';
import { PaginatorState } from 'primeng/paginator';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
import { MultiSelectComponent } from '@shared/components/ui/selection/multi-select/multi-select.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';
import { InputNumberModule } from 'primeng/inputnumber';
import { TooltipModule } from 'primeng/tooltip';
import { LanguageService } from '@core/i18n/language.service';
import {
  ListNavigationColumn,
  ListNavigationService,
  ListNavigationSession,
  NavigationRecord,
} from '@shared/components/list/list-navigation.service';
import {
  LocalizedCurrencyPipe,
  LocalizedDatePipe,
  LocalizedNumberPipe,
} from '@core/i18n/localized-format.pipe';
import { StockQuantityPipe } from '@core/i18n/stock-quantity.pipe';
import { lotTypeLabel, maxQuantityForStock } from '@core/units/lot.models';
import { CompanySettingsService } from '@core/company/company-settings.service';

import { LookupDetail } from '@core/layouts/models/lookup-definition.model';
import { ListFilterComponent } from '@shared/components/list/list-filter/list-filter.component';
import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { TableCardComponent } from '@shared/components/ui/table-card/table-card.component';
import { DialogHeaderComponent } from '@shared/components/ui/dialog-header/dialog-header.component';
import { DataTableComponent } from '@shared/components/ui/data-table/data-table.component';
import {
  TextBadgeComponent,
  TextBadgeVariant,
} from '@shared/components/ui/text-badge/text-badge.component';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';

const STATUS_LABEL_KEYS: Record<string, string> = {
  DRAFT: 'navigation.options.draft',
  CONFIRMED: 'navigation.options.confirmed',
  CANCELLED: 'navigation.options.cancelled',
  INVOICED: 'navigation.options.invoiced',
  CONVERTED_TO_ORDER: 'navigation.options.convertedToOrder',
  CONVERTED_TO_INVOICE: 'navigation.options.convertedToInvoice',
  PENDING_PAYMENT: 'navigation.options.pendingPayment',
  PARTIALLY_PAID: 'navigation.options.partiallyPaid',
  PAID: 'navigation.options.paid',
  FULLY_RETURNED: 'navigation.options.fullyReturned',
};

@Component({
  selector: 'app-list-navigation-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextBadgeComponent,
    DataTableComponent,
    DialogHeaderComponent,
    TableCardComponent,
    CancelButtonComponent,
    ListFilterComponent,
    PaginatorComponent,
    TranslateOptionsPipe,
    TranslatePipe,
    FormsModule,
    SelectModule,
    ModalComponent,
    LoadingSpinnerComponent,
    ButtonModule,
    PopoverModule,
    SearchFieldComponent,
    DateInputComponent,
    MultiSelectComponent,
    LookupMultiSelectComponent,
    InputNumberModule,
    TooltipModule,
    LocalizedDatePipe,
    LocalizedNumberPipe,
    LocalizedCurrencyPipe,
    StockQuantityPipe,
  ],
  templateUrl: './list-navigation-picker.component.html',
})
export class ListNavigationPickerComponent {
  readonly navigation = inject(ListNavigationService);
  readonly changeDetector = inject(ChangeDetectorRef);
  readonly locale = inject(LanguageService).locale;
  private readonly translations = inject(TranslationService);
  private readonly settings = inject(CompanySettingsService);
  private readonly lotEnabled = computed(() => this.settings.sellByLotEnabled());
  private readonly descriptionCache = new Map<string, string>();
  readonly search = signal('');
  readonly activeDetail = signal<LookupDetail | null>(null);
  private detailPinned = false;
  private detailHideTimer: ReturnType<typeof setTimeout> | null = null;
  readonly accepting = signal(false);
  readonly columns = computed(() => this.navigation.session()?.columns?.() ?? null);
  readonly detailColumns = computed(() => this.navigation.session()?.detailColumns?.() ?? null);
  readonly hasStockControls = computed(() =>
    (this.navigation.session()?.records() ?? []).some((record) => !!record.stock),
  );
  readonly columnCount = computed(
    () => (this.columns()?.length ?? 2) + 2 + (this.hasStockControls() ? 1 : 0),
  );
  readonly expandedIds = signal<readonly string[]>([]);
  readonly loadedDetails = signal<
    Record<string, readonly Readonly<Record<string, string | number>>[]>
  >({});
  readonly loadingDetailsIds = signal<readonly string[]>([]);
  readonly activeFilterCount = computed(
    () =>
      (this.navigation.session()?.filters?.() ?? []).filter((filter) =>
        Array.isArray(filter.value) ? filter.value.length > 0 : !!filter.value,
      ).length,
  );
  readonly selectionMode = computed(() => this.navigation.session()?.selection ?? null);
  readonly customerCount = computed(() => Math.max(1, this.selectionMode()?.stockMultiplier ?? 1));
  readonly selectedSelectionIds = signal<readonly string[]>([]);
  private readonly selectedRecordCache = new Map<string, NavigationRecord>();
  readonly selectedSelectionRecords = computed(() =>
    this.selectedSelectionIds()
      .map((id) => this.selectedRecordCache.get(id))
      .filter((record): record is NavigationRecord => !!record),
  );
  private readonly selection = signal<{
    session: ListNavigationSession;
    record: NavigationRecord;
  } | null>(null);
  readonly selectedRecord = computed(() => {
    const selected = this.selection();
    const session = this.navigation.session();
    if (
      !selected ||
      !session ||
      selected.session !== session ||
      !session.records().includes(selected.record) ||
      !this.navigation.available(selected.record)
    )
      return null;
    return selected.record;
  });

  constructor() {
    effect(() => {
      const session = this.navigation.session();
      const ids = session?.selection ? [...session.selection.selectedIds] : [];
      this.selectedSelectionIds.set(ids);
      untracked(() => {
        for (const record of session?.records() ?? []) {
          if (ids.includes(this.recordId(record))) {
            this.selectedRecordCache.set(this.recordId(record), record);
          }
        }
      });
    });

    effect(() => {
      const records = this.navigation.session()?.records() ?? [];
      const selectedIds = this.selectedSelectionIds();
      untracked(() => {
        for (const record of records) {
          const id = this.recordId(record);
          if (selectedIds.includes(id)) {
            this.selectedRecordCache.set(id, record);
          }
        }
      });
    });
    effect(() => {
      if (this.selection() && !this.selectedRecord()) this.selection.set(null);
    });
  }

  onStockChange(record: NavigationRecord, value: number | null): void {
    const stock = record.stock;
    const raw = value ?? 0;
    const next = (stock?.maxFractionDigits ?? 4) === 0 ? Math.round(raw) : raw;
    stock?.change?.(next);
  }

  lotOptions(lot: { label: string }): { value: boolean; label: string }[] {
    return [
      { value: false, label: 'Unidad' },
      { value: true, label: lot.label },
    ];
  }

  canChooseLot(record: NavigationRecord): { label: string } | null {
    if (!this.lotEnabled()) return null;
    if (record.lot) return record.lot;
    const product = record.data as
      | { sellByLot?: boolean; lotType?: string | null; unitsPerLot?: number | null }
      | undefined;
    if (!product?.sellByLot || !product.lotType || !(product.unitsPerLot ?? 0)) return null;
    return { label: lotTypeLabel(product.lotType as never) };
  }

  lotModeFor(record: NavigationRecord): boolean {
    if (!this.lotEnabled()) return false;
    return this.lotModes()[this.recordId(record)] ?? record.lot?.sellByLot ?? false;
  }

  private isLotMode(record: NavigationRecord): boolean {
    if (!this.lotEnabled()) return false;
    return record.stock?.sellByLot ?? this.lotModeFor(record);
  }

  private lotLabelFor(record: NavigationRecord): string {
    return record.stock?.lotLabel ?? record.lot?.label ?? '';
  }

  cellDisplay(record: NavigationRecord, key: string): string {
    const lots = this.lotsLabel(record, key);
    return lots ?? (this.cell(record, key) || '—');
  }

  lotsLabel(record: NavigationRecord, key: string): string | null {
    if (!this.lotEnabled()) return null;
    if (key !== 'available' && key !== 'reserved') return null;
    if (!this.isLotMode(record)) return null;
    const product = record.data as
      | {
          stockItems?: { available: number; reserved: number }[];
          unitsPerLot?: number | null;
        }
      | undefined;
    if (!product?.stockItems?.length) return null;
    const unitsPerLot = Math.max(1, product.unitsPerLot ?? 1);
    const total = product.stockItems.reduce(
      (sum, item) => sum + (key === 'available' ? item.available : item.reserved),
      0,
    );
    const lots = Math.floor(total / unitsPerLot);
    return `${lots} ${this.lotLabelFor(record)}`.trim();
  }

  private readonly lotModes = signal<Record<string, boolean>>({});

  onLotChange(record: NavigationRecord, sellByLot: boolean): void {
    this.lotModes.update((modes) => ({ ...modes, [this.recordId(record)]: sellByLot }));
    const product = record.data as { sellByLot?: boolean; unitsPerLot?: number | null } | undefined;
    if (product) product.sellByLot = sellByLot;
    if (record.lot) {
      record.lot.sellByLot = sellByLot;
      record.lot.change(sellByLot);
    }
    if (record.stock?.lot) {
      record.stock.lot.sellByLot = sellByLot;
      record.stock.lot.change(sellByLot);
    } else if (record.stock) {
      record.stock.max = maxQuantityForStock({
        available: record.stock.max ?? 0,
        sellByLot,
        unitsPerLot: product?.unitsPerLot,
      });
    }
    if (record.stock) {
      record.stock.value = 1;
      record.stock.change?.(1);
    }
    this.changeDetector.detectChanges();
  }

  runStockAction(record: NavigationRecord, event: Event): void {
    event.stopPropagation();
    const result = record.stock?.action?.();
    if (result instanceof Promise) {
      void result.then(() => this.changeDetector.detectChanges());
    }
  }

  selectRecord(record: NavigationRecord): void {
    const session = this.navigation.session();
    if (!session || !session.records().includes(record) || !this.navigation.available(record))
      return;
    const selection = session.selection;
    if (selection) {
      const id = this.recordId(record);
      if (!this.isSelected(record) && this.isRecordDisabled(record)) return;
      if (selection.multiple) {
        this.selectedSelectionIds.update((ids) =>
          ids.includes(id) ? ids.filter((current) => current !== id) : [...ids, id],
        );
      } else {
        this.selectedSelectionIds.set([id]);
      }
      if (this.selectedSelectionIds().includes(id)) {
        this.selectedRecordCache.set(id, record);
      } else {
        this.selectedRecordCache.delete(id);
      }
      return;
    }
    this.selection.set({ session, record });
  }

  isRecordDisabled(record: NavigationRecord): boolean {
    const session = this.navigation.session();
    if (!session?.selection) return false;
    if (record.disabled) return true;
    const isDisabled = session.selection.isDisabled;
    if (!isDisabled) return false;
    const id = this.recordId(record);
    const selected = [...this.selectedRecordCache.values()].filter(
      (entry) => this.recordId(entry) !== id,
    );
    return isDisabled(record, selected);
  }

  isSelected(record: NavigationRecord): boolean {
    if (this.selectionMode()) return this.selectedSelectionIds().includes(this.recordId(record));
    return this.selectedRecord() === record;
  }

  removeSelection(record: NavigationRecord, event: Event): void {
    event.stopPropagation();
    const id = this.recordId(record);
    this.selectedSelectionIds.update((ids) => ids.filter((current) => current !== id));
    this.selectedRecordCache.delete(id);
  }

  private recordId(record: NavigationRecord): string {
    return record.id ?? record.key ?? record.label;
  }

  displayDescription(description: string): string {
    const cacheKey = this.translations.language.language() + '\u0000' + description;
    const cached = this.descriptionCache.get(cacheKey);
    if (cached !== undefined) return cached;

    const result = description
      .split(' · ')
      .map((part) =>
        STATUS_LABEL_KEYS[part]
          ? this.translations.t(STATUS_LABEL_KEYS[part])
          : this.translations.t(part),
      )
      .join(' · ');
    this.descriptionCache.set(cacheKey, result);
    return result;
  }

  cell(record: NavigationRecord, key: string): string | undefined {
    return record.cells?.[key];
  }

  cellNumber(record: NavigationRecord, key: string): number {
    const value = record.cells?.[key];
    return value === undefined || value === '' ? 0 : Number(value);
  }

  isExpanded(record: NavigationRecord): boolean {
    return this.expandedIds().includes(this.recordId(record));
  }

  canExpand(record: NavigationRecord): boolean {
    return !!record.details?.length || !!record.loadDetails;
  }

  isDetailsLoading(record: NavigationRecord): boolean {
    return this.loadingDetailsIds().includes(this.recordId(record));
  }

  detailsFor(record: NavigationRecord): readonly Readonly<Record<string, string | number>>[] {
    return this.loadedDetails()[this.recordId(record)] ?? record.details ?? [];
  }

  toggleDetails(record: NavigationRecord): void {
    if (!this.canExpand(record)) return;
    const id = this.recordId(record);
    if (this.isExpanded(record)) {
      this.expandedIds.update((ids) => ids.filter((current) => current !== id));
      return;
    }

    this.expandedIds.update((ids) => [...ids, id]);
    if (this.detailsFor(record).length > 0 || !record.loadDetails) return;
    if (this.isDetailsLoading(record)) return;

    this.loadingDetailsIds.update((ids) => [...ids, id]);
    record.loadDetails().subscribe({
      next: (details) => {
        this.loadedDetails.update((current) => ({ ...current, [id]: details }));
      },
      error: () => {
        this.loadingDetailsIds.update((ids) => ids.filter((current) => current !== id));
        this.expandedIds.update((ids) => ids.filter((current) => current !== id));
      },
      complete: () => {
        this.loadingDetailsIds.update((ids) => ids.filter((current) => current !== id));
      },
    });
  }

  detailValue(
    row: Readonly<Record<string, string | number>>,
    key: string,
  ): string | number | undefined {
    return row[key];
  }

  detailNumber(row: Readonly<Record<string, string | number>>, key: string): number {
    const value = row[key];
    return typeof value === 'number' ? value : Number(value) || 0;
  }

  detailClass(column: ListNavigationColumn): string {
    const base = 'px-3 py-2 align-middle';
    const align = column.alignRight ? ' text-right' : '';
    if (column.emphasis) return `${base}${align} font-medium text-surface-900 dark:text-surface-0`;
    if (column.mono) return `${base}${align} font-mono text-xs`;
    return `${base}${align} text-surface-600 dark:text-surface-300`;
  }

  badgeVariant(record: NavigationRecord, key: string): TextBadgeVariant {
    return record.badges?.[key]?.variant ?? 'label';
  }

  isBadgeColumn(record: NavigationRecord, column: ListNavigationColumn): boolean {
    return !!column.badge || !!record.badges?.[column.key];
  }

  translateCell(value: string | undefined): string {
    if (value === undefined || value === '') return '—';
    return this.displayDescription(value);
  }

  cellClass(column: ListNavigationColumn): string {
    const base = 'px-5 py-4 align-middle';
    const align = column.alignRight ? ' text-right' : '';
    if (column.emphasis) return `${base}${align} font-medium text-surface-900 dark:text-surface-0`;
    if (column.mono)
      return `${base}${align} font-mono text-xs text-surface-500 dark:text-surface-400`;
    return `${base}${align} text-surface-600 dark:text-surface-300`;
  }

  async acceptSelection(): Promise<void> {
    const selection = this.selectionMode();
    if (selection) {
      if (this.accepting() || this.selectedSelectionIds().length === 0) return;
      this.accepting.set(true);
      try {
        const current = new Map(
          (this.navigation.session()?.records() ?? []).map((record) => [
            this.recordId(record),
            record,
          ]),
        );
        const records = this.selectedSelectionIds()
          .map((id) => current.get(id) ?? this.selectedRecordCache.get(id))
          .filter((record): record is NavigationRecord => !!record)
          .filter(
            (record) =>
              this.navigation.available(record) &&
              (current.has(this.recordId(record)) ? !this.isRecordDisabled(record) : true),
          );
        this.navigation.confirmSelection(records);
      } finally {
        this.accepting.set(false);
      }
      return;
    }
    const record = this.selectedRecord();
    if (!record || this.accepting()) return;
    this.accepting.set(true);
    try {
      await this.navigation.select(record);
    } finally {
      this.accepting.set(false);
    }
  }

  onDialogShow(): void {
    this.search.set('');
    this.selection.set(null);
    this.expandedIds.set([]);
    this.selectedRecordCache.clear();
    this.loadedDetails.set({});
    this.loadingDetailsIds.set([]);
  }

  changeFilter(change: (value: string | string[]) => void, value: string | string[]): void {
    this.selection.set(null);
    this.expandedIds.set([]);
    change(value);
  }

  multiValue(value: string | readonly string[] | null): readonly string[] {
    return Array.isArray(value) ? value : this.emptyMultiValue;
  }

  private readonly emptyMultiValue: readonly string[] = [];

  private readonly dateValueCache = new Map<string, Date>();

  dateValue(value: string | readonly string[] | null): Date | null {
    if (typeof value !== 'string' || value === '') return null;
    const cached = this.dateValueCache.get(value);
    if (cached) return cached;
    const [year, month, day] = value.split('-').map(Number);
    if (!year || !month || !day) return null;
    const date = new Date(year, month - 1, day);
    this.dateValueCache.set(value, date);
    return date;
  }

  changeDateFilter(
    change: (value: string | string[]) => void,
    current: string | readonly string[] | null,
    value: Date | null,
  ): void {
    const next = this.toDateParameter(value);
    if (String(current ?? '') === next) return;
    this.changeFilter(change, next);
  }

  private toDateParameter(value: Date | null): string {
    if (!value) return '';
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  readonly currentPage = computed(() => {
    const session = this.navigation.session();
    return session ? Math.floor(session.first() / session.rows()) : 0;
  });
  readonly totalPages = computed(() => {
    const session = this.navigation.session();
    return session ? Math.ceil(session.total() / session.rows()) : 0;
  });

  readonly rowsPerPageOptions = [10, 25, 50, 100, 200];

  changePage(event: PaginatorState): void {
    const session = this.navigation.session();
    if (!session || session.loading()) return;
    this.selection.set(null);
    this.expandedIds.set([]);
    session.paginate({ first: event.first ?? 0, rows: event.rows ?? session.rows() });
  }

  onSearch(value: string): void {
    this.selection.set(null);
    this.expandedIds.set([]);
    this.search.set(value);
    this.navigation.session()?.search(value);
  }

  showRecordDetail(event: Event, record: NavigationRecord, popover: Popover, pin = false): void {
    if (!record.detail) return;
    if (this.detailHideTimer) {
      clearTimeout(this.detailHideTimer);
      this.detailHideTimer = null;
    }
    if (pin) this.detailPinned = true;
    this.activeDetail.set(record.detail);
    popover.show(event);
  }

  toggleRecordDetail(event: Event, record: NavigationRecord, popover: Popover): void {
    if (!record.detail) return;
    if (this.detailPinned && this.activeDetail() === record.detail) {
      this.detailPinned = false;
      popover.hide();
      return;
    }
    this.showRecordDetail(event, record, popover, true);
  }

  hideRecordDetail(popover: Popover): void {
    if (this.detailPinned) return;
    if (this.detailHideTimer) clearTimeout(this.detailHideTimer);
    this.detailHideTimer = setTimeout(() => popover.hide(), 150);
  }

  onDetailPopoverHide(): void {
    this.detailPinned = false;
  }
}
