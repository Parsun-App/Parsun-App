import { TranslationService } from '@core/i18n/translation.service';
import { requiredFieldsMessage } from '@core/forms/utils/required-fields';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { FormContainerComponent } from '@core/forms/components/cards/form-container/form-container.component';
import { FormHeaderComponent } from '@core/forms/components/headers/form-header/form-header.component';

import { FormActionsComponent } from '@core/forms/components/headers/form-actions/form-actions.component';
import { OrderStatus } from '@features/sales/orders/models/enums/order-status.enum';
import { PendingTabsService } from '@core/pending-tabs';
import { PENDING_TABS_CONFIG } from '@core/pending-tabs/constants';
import { OrderApplicationService } from '@features/sales/orders/services/application/order-application.service';
import { LinesItemsTableComponent } from '@shared/components/lines-items-table/lines-items-table.component';
import {
  LineItemFormData,
  isSalesLineItem,
} from '@shared/components/lines-items-table/lines-items-table.models';
import { SingleWarehouseResolverService } from '@features/inventory/warehouses/services/application/single-warehouse-resolver.service';
import { SingleWarehouseContext } from '@features/inventory/warehouses/models/interfaces/single-warehouse.interface';
import {
  OrderFormData,
  OrderItemFormData,
} from '@features/sales/orders/models/interfaces/order-form-data.interface';
import { CustomerList } from '@features/partners/customers/models/interfaces/customer-list.interface';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { QuoteApiService } from '@features/sales/quotes/services/api/quote-api.service';
import { QuoteList } from '@features/sales/quotes/models/interfaces/quote-list.interface';
import {
  LookupItem,
  LookupQuery,
  LookupResult,
} from '@core/layouts/models/lookup-definition.model';
import {
  orderDetailsToForm,
  quoteItemsToForm,
  quoteLinesToForm,
  quoteLinesToLookupRows,
  quoteToLookupItem,
  SOURCE_DOCUMENT_COLUMNS,
  SOURCE_LINE_COLUMNS,
} from '@features/sales/shared/sales-line.mapper';
import { mergeOrderItems } from '@features/sales/orders/utils/merge-order-items';
import {
  findStockIssue,
  isQuoteStockInsufficient,
  quoteSelectionWouldExceedStock,
} from '@features/sales/orders/utils/quote-stock';
import { catchError, forkJoin, map, Observable, of, switchMap, tap } from 'rxjs';
import { ORDER_SUCCESS_MESSAGES } from '@features/sales/orders/messages/success-messages';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { PickerTriggerComponent } from '@shared/components/ui/picker-trigger/picker-trigger.component';
@Component({
  selector: 'app-order-form-page',
  standalone: true,
  imports: [
    PickerTriggerComponent,
    PanelCardComponent,
    TranslatePipe,
    ReactiveFormsModule,
    ButtonModule,
    TextareaModule,
    FormContainerComponent,
    FormHeaderComponent,
    FormActionsComponent,
    LinesItemsTableComponent,
  ],
  templateUrl: './order-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderFormPageComponent implements OnInit, OnDestroy {
  private readonly translations = inject(TranslationService);
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly orderService = inject(OrderApplicationService);
  private readonly singleWarehouseResolver = inject(SingleWarehouseResolverService);
  private readonly messageService = inject(MessageService);
  private readonly pendingTabsService = inject(PendingTabsService);
  private readonly selection = inject(RecordSelectionService);
  private readonly quoteApi = inject(QuoteApiService);
  private readonly quoteFormItemsCache = new Map<string, OrderItemFormData[]>();

  private autoSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private isSubmitted = false;
  private tabId = '';

  readonly isEditMode = signal<boolean>(false);
  readonly orderId = signal<string | null>(null);
  readonly orderNumber = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly isCustomerDraft = signal<boolean>(false);
  readonly selectedCustomer = signal<CustomerList | null>(null);
  readonly selectedCustomerLabel = signal<{ alias: string; legalName: string } | null>(null);

  readonly selectedCustomerId = computed(() => this.selectedCustomer()?.id ?? null);
  readonly singleWarehouse = signal<SingleWarehouseContext | null>(null);
  readonly sourceQuoteIds = signal<string[]>([]);

  readonly submitTooltip = signal('');

  private readonly FIELD_LABELS: Record<string, string> = {
    customerId: 'shared.fields.customer',
  };

  readonly items = signal<OrderItemFormData[]>([]);

  readonly total = computed(() =>
    this.items().reduce((sum, i) => sum + i.quantity * i.unitPrice, 0),
  );

  readonly form = this.fb.group({
    customerId: ['', [Validators.required]],
    notes: [''],
    itemsRevision: [0],
  });

  ngOnInit(): void {
    this.form.statusChanges.subscribe(() => this.updateSubmitTooltip());
    this.updateSubmitTooltip();
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode.set(true);
      this.orderId.set(id);
      this.tabId = `orders-edit-${id}`;
      this.loadOrder(id);
    } else {
      const queryTabId = this.route.snapshot.queryParamMap.get('tabId');
      this.tabId = queryTabId || `orders-create-${Date.now()}`;
      this.restoreFromPendingTab();
    }
    this.form.controls.notes.valueChanges.subscribe(() => this.scheduleAutoSave());
  }

  ngOnDestroy(): void {
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    if (this.form.dirty && !this.isSubmitted) {
      this.savePendingTab();
    }
  }

  private scheduleAutoSave(): void {
    if (this.isSubmitted) return;
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => this.savePendingTab(), PENDING_TABS_CONFIG.DEBOUNCE_TIME);
  }

  private savePendingTab(): void {
    const label = this.selectedCustomerLabel();
    const formData: OrderFormData = {
      customerId: this.form.value.customerId ?? '',
      customerAlias: label?.alias ?? '',
      customerLegalName: label?.legalName ?? '',
      notes: this.form.value.notes ?? '',
      items: this.items(),
      quoteIds: this.sourceQuoteIds(),
    };
    const title = this.orderNumber()
      ? `Editar Pedido ${this.orderNumber()}`
      : this.isEditMode()
        ? 'Editar Pedido'
        : 'Nuevo Pedido';
    const route = this.isEditMode()
      ? `/pedidos/${this.orderId()}/edit`
      : `/pedidos/new?tabId=${this.tabId}`;

    this.pendingTabsService.save(
      this.tabId,
      title,
      route,
      formData,
      this.isEditMode() ? 'edit' : 'create',
      'orders',
    );
  }

  private restoreFromPendingTab(): void {
    const tab = this.pendingTabsService.get<OrderFormData>(this.tabId);
    if (!tab) return;
    this.form.patchValue({ customerId: tab.formData.customerId, notes: tab.formData.notes });
    this.items.set(tab.formData.items);
    this.sourceQuoteIds.set(tab.formData.quoteIds ?? []);
    this.updateSubmitTooltip();
    if (tab.formData.customerId) {
      this.selectedCustomer.set({ id: tab.formData.customerId } as CustomerList);
      this.selectedCustomerLabel.set({
        alias: tab.formData.customerAlias,
        legalName: tab.formData.customerLegalName,
      });
      this.resolveSingleWarehouse(tab.formData.customerId);
    }
  }

  private markAsSubmitted(): void {
    this.isSubmitted = true;
    this.pendingTabsService.remove(this.tabId);
  }

  private updateSubmitTooltip(): void {
    const invalid = Object.entries(this.FIELD_LABELS)
      .filter(([key]) => this.form.get(key)?.invalid)
      .map(([, label]) => label);
    if (this.items().length === 0) invalid.push('shared.fields.product');
    this.submitTooltip.set(requiredFieldsMessage(this.translations, invalid));
  }

  private loadOrder(id: string): void {
    this.orderService.loadById(id).subscribe({
      next: (order) => {
        this.isCustomerDraft.set(order.status === OrderStatus.CUSTOMER_DRAFT);
        this.orderNumber.set(order.orderNumber ?? null);
        this.form.patchValue({ notes: order.notes ?? '' });
        this.selectedCustomerLabel.set({
          alias: order.customerAlias,
          legalName: order.customerLegalName,
        });
        this.form.patchValue({ customerId: order.customerId });
        this.selectedCustomer.set({ id: order.customerId } as CustomerList);
        this.resolveSingleWarehouse(order.customerId);
        this.items.set(orderDetailsToForm(order));
      },
    });
  }

  openPicker(): void {
    this.selection.open('/partners/customers', {
      title: 'shared.customer',
      onConfirm: (items) => {
        const customer = items[0]?.data as CustomerList | undefined;
        if (customer) this.onCustomerSelected(customer);
      },
    });
  }

  openQuotesPicker(): void {
    if (!this.selectedCustomerId()) return;
    this.selection.open('/sales/quotes', {
      title: 'sales.orders.loadQuotes',
      multiple: true,
      selectedIds: this.sourceQuoteIds(),
      confirmLabel: 'sales.orders.loadSelected',
      selectedLabel: 'sales.orders.selectedDocuments',
      loader: (query) => this.loadQuoteSources(query),
      columns: SOURCE_DOCUMENT_COLUMNS,
      detailColumns: SOURCE_LINE_COLUMNS,
      filterDefinitions: () => [
        { key: 'dateFrom', label: 'shared.dateFrom', kind: 'date', defaultValue: '' },
        { key: 'dateTo', label: 'shared.dateTo', kind: 'date', defaultValue: '' },
      ],
      isItemDisabled: (item, selected) => this.wouldExceedStock(item, selected),
      onConfirm: (items) => this.onQuotesConfirmed(items),
    });
  }

  private loadQuoteSources(query: LookupQuery): Observable<LookupResult> {
    const customerId = this.selectedCustomerId();
    if (!customerId) return of({ items: [], total: 0 });
    return this.quoteApi
      .getAll({
        customerId,
        statuses: ['DRAFT'],
        dateFrom: this.textFilter(query.filters['dateFrom']),
        dateTo: this.textFilter(query.filters['dateTo']),
        search: query.search || undefined,
        includeLines: true,
        page: query.page,
        size: query.size,
        orderBy: 'createdAt',
        orderDir: 'desc',
      })
      .pipe(
        switchMap((response) => {
          if (response.content.length === 0) {
            return of({ items: [], total: response.totalElements });
          }
          return forkJoin(response.content.map((quote) => this.ensureQuoteLines(quote))).pipe(
            map((quotes) => ({
              items: quotes.map((quote) => ({
                ...quoteToLookupItem(quote, () => this.loadQuoteDetailRows(quote.id)),
                disabled: isQuoteStockInsufficient(quote),
              })),
              total: response.totalElements,
            })),
          );
        }),
      );
  }

  private ensureQuoteLines(quote: QuoteList): Observable<QuoteList> {
    if (quote.lines?.length) return of(quote);
    return this.quoteApi.getLines(quote.id).pipe(
      catchError(() => this.quoteApi.getById(quote.id).pipe(map((detail) => detail.lines))),
      map((lines) => ({ ...quote, lines })),
      tap((quoteWithLines) =>
        this.quoteFormItemsCache.set(
          quoteWithLines.id,
          quoteLinesToForm(quoteWithLines.lines ?? []),
        ),
      ),
    );
  }

  private loadQuoteFormItems(quoteId: string): Observable<OrderItemFormData[]> {
    const cached = this.quoteFormItemsCache.get(quoteId);
    if (cached) return of(cached);
    return this.quoteApi.getLines(quoteId).pipe(
      catchError(() => this.quoteApi.getById(quoteId).pipe(map((detail) => detail.lines))),
      map((lines) => quoteLinesToForm(lines)),
      tap((items) => this.quoteFormItemsCache.set(quoteId, items)),
    );
  }

  private loadQuoteDetailRows(
    quoteId: string,
  ): Observable<readonly Readonly<Record<string, string | number>>[]> {
    return this.quoteApi.getLines(quoteId).pipe(
      catchError(() => this.quoteApi.getById(quoteId).pipe(map((detail) => detail.lines))),
      tap((lines) => this.quoteFormItemsCache.set(quoteId, quoteLinesToForm(lines))),
      map((lines) => quoteLinesToLookupRows(lines)),
    );
  }

  private onQuotesConfirmed(items: readonly LookupItem[]): void {
    const quotes = items.map((item) => item.data).filter((quote): quote is QuoteList => !!quote);
    const newQuotes = quotes.filter((quote) => !this.sourceQuoteIds().includes(quote.id));
    if (newQuotes.length === 0) return;

    const quoteIds = newQuotes.map((quote) => quote.id);
    const embedded = newQuotes.filter((quote) => quote.lines?.length);
    const missing = newQuotes.filter((quote) => !quote.lines?.length);
    const baseItems = embedded.flatMap(quoteItemsToForm);

    if (missing.length === 0) {
      this.applyQuoteSelection(quoteIds, baseItems);
      return;
    }

    forkJoin(missing.map((quote) => this.loadQuoteFormItems(quote.id))).subscribe({
      next: (items) => this.applyQuoteSelection(quoteIds, [...baseItems, ...items.flat()]),
      error: () => this.applyQuoteSelection(quoteIds, baseItems),
    });
  }

  private applyQuoteSelection(quoteIds: string[], items: OrderItemFormData[]): void {
    const merged = mergeOrderItems(this.items(), items);
    const issue = findStockIssue(merged);
    if (issue) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Stock insuficiente',
        detail: issue,
        life: 6000,
      });
      return;
    }
    this.sourceQuoteIds.update((ids) => [...new Set([...ids, ...quoteIds])]);
    this.items.set(merged);
    this.updateSubmitTooltip();
    this.scheduleAutoSave();
  }

  private wouldExceedStock(candidate: LookupItem, selected: readonly LookupItem[]): boolean {
    const selectedQuotes = selected
      .map((item) => item.data)
      .filter((quote): quote is QuoteList => !!quote);
    const candidateQuote = candidate.data as QuoteList | undefined;
    if (!candidateQuote) return false;
    return quoteSelectionWouldExceedStock(this.items(), candidateQuote, selectedQuotes);
  }

  private textFilter(value: string | readonly string[] | undefined): string | undefined {
    return typeof value === 'string' && value ? value : undefined;
  }

  onCustomerSelected(customer: CustomerList): void {
    this.form.markAsDirty();
    this.selectedCustomer.set(customer);
    this.selectedCustomerLabel.set({ alias: customer.alias, legalName: customer.legalName });
    this.form.patchValue({ customerId: customer.id });
    this.sourceQuoteIds.set([]);
    this.quoteFormItemsCache.clear();
    this.resolveSingleWarehouse(customer.id);
    this.scheduleAutoSave();
  }

  private resolveSingleWarehouse(customerId: string): void {
    this.singleWarehouseResolver.resolveForCustomer(customerId).subscribe({
      next: (warehouse) => this.singleWarehouse.set(warehouse),
      error: () => this.singleWarehouse.set(null),
    });
  }

  onItemsChange(updated: LineItemFormData[]): void {
    this.form.markAsDirty();
    this.items.set(updated.filter(isSalesLineItem));
    this.updateSubmitTooltip();
    this.scheduleAutoSave();
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.items().length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Debes agregar al menos un producto al pedido.',
        life: 4000,
      });
      return;
    }

    const unallocated = this.items().filter((i) => i.warehouseAllocations.length === 0);
    if (unallocated.length > 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Todos los productos deben tener asignación de depósito antes de guardar.',
        life: 5000,
      });
      return;
    }

    this.isSubmitting.set(true);

    const formValue = this.form.value;

    if (this.isEditMode() && this.orderId()) {
      this.orderService
        .update(this.orderId()!, {
          notes: formValue.notes ?? null,
          ...(this.sourceQuoteIds().length ? { quoteIds: this.sourceQuoteIds() } : {}),
          lines: this.items().map((i) => ({
            productId: i.productId,
            sellByLot: i.sellByLot ?? false,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            warehouseAllocations: i.warehouseAllocations
              .filter((a) => a.allocated > 0)
              .map((a) => ({
                warehouseId: a.warehouseId,
                allocated: a.allocated,
              })),
          })),
        })
        .subscribe({
          next: (order) => {
            this.isSubmitting.set(false);
            this.markAsSubmitted();
            this.messageService.add(ORDER_SUCCESS_MESSAGES.updated);
            this.router.navigate(['/sales/orders', order.id]);
          },
          error: () => {
            this.isSubmitting.set(false);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Error al actualizar el pedido. Por favor, intente nuevamente.',
              life: 5000,
            });
          },
        });
    } else {
      this.orderService
        .create({
          customerId: formValue.customerId ?? '',
          notes: formValue.notes ?? null,
          quoteIds: this.sourceQuoteIds(),
          lines: this.items().map((i) => ({
            productId: i.productId,
            sellByLot: i.sellByLot ?? false,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            warehouseAllocations: i.warehouseAllocations
              .filter((a) => a.allocated > 0)
              .map((a) => ({
                warehouseId: a.warehouseId,
                allocated: a.allocated,
              })),
          })),
        })
        .subscribe({
          next: (order) => {
            this.isSubmitting.set(false);
            this.markAsSubmitted();
            this.messageService.add(ORDER_SUCCESS_MESSAGES.created);
            this.router.navigate(['/sales/orders', order.id]);
          },
          error: () => {
            this.isSubmitting.set(false);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Error al crear el pedido. Por favor, intente nuevamente.',
              life: 5000,
            });
          },
        });
    }
  }

  cancel(): void {
    this.navigationHistory.back(['/sales/orders']);
  }
}
