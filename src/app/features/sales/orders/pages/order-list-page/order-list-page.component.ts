import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { StatusVariant } from '@shared/models/status-variant';
import { orderStatusVariant } from '@features/sales/orders/models/order-status.presentation';
import { ConfirmOrderDialogComponent } from '@features/sales/orders/components/confirm-order-dialog/confirm-order-dialog.component';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { provideTranslatedConfirmation } from '@core/i18n/translated-feedback.service';
import { LocalizedCurrencyPipe, LocalizedDatePipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { DestroyRef, effect, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { DocumentListAction, documentListAction } from '@shared/models/document-list-action';
import { connectListNavigation } from '@shared/components/list/list-navigation.service';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
  computed,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LanguageService } from '@core/i18n/language.service';
import { ViewportService } from '@core/layouts/services/viewport.service';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectComponent } from '@shared/components/ui/selection/multi-select/multi-select.component';
import { PaginatorModule } from 'primeng/paginator';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { PopoverModule } from 'primeng/popover';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService, SortEvent } from 'primeng/api';

import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '@shared/components/ui/empty-state/empty-state.component';
import {
  ListFilterComponent,
  ListAction,
  ListActionButtonsComponent,
  ListContainerComponent,
  viewAction,
  editAction,
  pdfAction,
  deleteAction,
  cancelAction,
  confirmAction,
  convertToInvoiceAction,
  listAction,
  auditHistoryAction,
} from '@shared/components/list';
import { TextBadgeComponent } from '@shared/components/ui/text-badge/text-badge.component';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import { CancelOrderDialogComponent } from '@features/sales/orders/components/cancel-order-dialog/cancel-order-dialog.component';
import { ConvertToInvoiceDialogComponent } from '@features/sales/orders/components/convert-to-invoice-dialog/convert-to-invoice-dialog.component';
import { OrderApplicationService } from '@features/sales/orders/services/application/order-application.service';
import {
  OrderFilters,
  ConvertToInvoiceRequest,
} from '@features/sales/orders/services/api/order-api.service';
import { OrderPdfApiService } from '@features/sales/orders/reporting/services/api/order-pdf-api.service';
import {
  ORDER_DEFAULT_FILTER_STATUSES,
  OrderStatus,
  ORDER_STATUS_LABELS,
  getOrderStatusLabel,
} from '@features/sales/orders/models/enums/order-status.enum';
import { OrderList } from '@features/sales/orders/models/interfaces/order-list.interface';
import { ActionDialogService } from '@shared/services/action-dialog.service';
import { sameStatusSet } from '@shared/utils/status-filter';
import { PdfViewerService, PdfViewerConfig } from '@core/pdf-viewer';
import { DeleteDialogService } from '@shared/services/delete-dialog.service';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { FilterFieldComponent } from '@shared/components/ui/filter-field/filter-field.component';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
@Component({
  selector: 'app-order-list-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DateInputComponent,
    PaginatorComponent,
    FilterFieldComponent,
    PageHeaderComponent,
    SubmitButtonComponent,
    PanelCardComponent,
    ListFilterComponent,
    TranslateOptionsPipe,
    TranslatePipe,
    LocalizedDatePipe,
    LocalizedCurrencyPipe,
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
    InputTextModule,
    MultiSelectComponent,
    PaginatorModule,
    IconFieldModule,
    InputIconModule,
    TooltipModule,
    PopoverModule,
    ConfirmDialogModule,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    SearchFieldComponent,
    ListContainerComponent,
    ListActionButtonsComponent,
    TextBadgeComponent,
    ConfirmOrderDialogComponent,
    CancelOrderDialogComponent,
    ConvertToInvoiceDialogComponent,
  ],
  templateUrl: './order-list-page.component.html',
  providers: [provideTranslatedConfirmation()],
})
export class OrderListPageComponent implements OnInit {
  readonly locale = inject(LanguageService).locale;
  protected readonly viewport = inject(ViewportService);
  private readonly deletion = inject(DeleteDialogService);
  private readonly orderService = inject(OrderApplicationService);
  private readonly orderPdfApi = inject(OrderPdfApiService);
  private readonly router = inject(Router);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly pdfViewerService = inject(PdfViewerService);
  private readonly actionDialogs = inject(ActionDialogService);

  readonly orders = this.orderService.orders;
  readonly loading = this.orderService.loading;
  readonly totalElements = this.orderService.totalElements;

  readonly searchTerm = signal('');
  readonly first = signal(0);
  readonly rows = signal(10);
  readonly filterStatuses = signal<string[]>([...ORDER_DEFAULT_FILTER_STATUSES]);
  readonly dateFrom = signal<Date | null>(null);
  readonly dateTo = signal<Date | null>(null);

  readonly confirmOrderId = signal<string | null>(null);

  readonly cancelDialogVisible = signal(false);
  readonly orderToCancel = signal<OrderList | null>(null);

  readonly invoiceDialogVisible = signal(false);
  readonly orderToInvoice = signal<OrderList | null>(null);

  readonly orderBy = signal('createdAt');
  readonly orderDir = signal<'asc' | 'desc'>('desc');

  readonly statusOptions = [
    ...Object.values(OrderStatus).map((s) => ({ label: ORDER_STATUS_LABELS[s], value: s })),
  ];

  readonly activeFilterCount = computed(() => {
    let count = 0;
    if (
      this.filterStatuses().length > 0 &&
      !sameStatusSet(this.filterStatuses(), ORDER_DEFAULT_FILTER_STATUSES)
    )
      count++;
    if (this.dateFrom()) count++;
    if (this.dateTo()) count++;
    return count;
  });

  readonly showInitialLoading = computed(
    () => this.loading() && (this.orders()?.length ?? 0) === 0,
  );
  readonly isEmptyDatabase = computed(
    () =>
      !this.loading() &&
      this.totalElements() === 0 &&
      this.activeFilterCount() === 0 &&
      !this.searchTerm(),
  );
  readonly hasFilteredResults = computed(
    () =>
      !this.loading() &&
      this.totalElements() === 0 &&
      (this.activeFilterCount() > 0 || !!this.searchTerm()),
  );

  private readonly listDestroyRef = inject(DestroyRef);
  private listRequest?: Subscription;
  private readonly navigationAction = signal<DocumentListAction | undefined>(undefined);

  private readonly listNavigation = connectListNavigation({
    onActionChange: (action) => {
      const previous = this.navigationAction();
      this.navigationAction.set(documentListAction(action));
      if (!action && previous) this.loadWithFilters();
    },
    records: () => this.orders(),
    loading: () => this.loading(),
    total: () => this.totalElements(),
    first: () => this.first(),
    rows: () => this.rows(),
    search: (term) => {
      this.onSearch(term);
    },
    paginate: (event) => this.onPageChange(event),
    label: (record) => record.orderNumber,
    description: (record) => `${record.customerAlias} · ${record.status}`,
    refresh: () => this.loadWithFilters(),
    actions: (record) => this.actionsFor(record),
  });

  constructor() {
    effect(() => {
      const completion = this.actionDialogs.completion();
      if (completion?.resource !== 'orders') return;
      untracked(() => this.loadWithFilters());
    });
  }

  ngOnInit(): void {
    this.loadWithFilters();
  }

  onSearch(value: string): void {
    this.searchTerm.set(value);
    this.first.set(0);
    this.loadWithFilters();
  }

  onStatusFilterChange(value: string[] | null): void {
    const normalized = value ?? [];
    if (normalized.join(',') === this.filterStatuses().join(',')) return;
    this.filterStatuses.set(normalized);
    this.first.set(0);
  }

  onPageChange(event: { first: number; rows: number }): void {
    this.first.set(event.first ?? 0);
    this.rows.set(event.rows ?? 10);
    this.loadWithFilters();
  }

  onSort(event: SortEvent): void {
    const newField = event.field ?? 'createdAt';
    const newDir = event.order === 1 ? 'asc' : 'desc';
    if (newField === this.orderBy() && newDir === this.orderDir()) return;
    this.orderBy.set(newField);
    this.orderDir.set(newDir);
    this.first.set(0);
    this.loadWithFilters();
  }

  onDateFromChange(value: Date | null): void {
    this.dateFrom.set(value);
    this.first.set(0);
  }

  onDateToChange(value: Date | null): void {
    this.dateTo.set(value);
    this.first.set(0);
  }

  clearFilters(): void {
    this.filterStatuses.set([...ORDER_DEFAULT_FILTER_STATUSES]);
    this.dateFrom.set(null);
    this.dateTo.set(null);
    this.first.set(0);
    this.loadWithFilters();
  }

  onCreate(): void {
    this.router.navigate(['/sales/orders/new']);
  }

  onView(order: OrderList): void {
    this.router.navigate(['/sales/orders', order.id]);
  }

  onEdit(order: OrderList): void {
    this.router.navigate(['/sales/orders', order.id, 'edit']);
  }

  actionsFor(order: OrderList): ListAction[] {
    const actions: ListAction[] = [
      viewAction(() => this.onView(order)),
      pdfAction(() => this.onDownloadPdf(order)),
    ];
    if (order.status === 'DRAFT' || order.status === 'CUSTOMER_DRAFT') {
      actions.push(editAction(() => this.onEdit(order)));
      if (order.status === 'CUSTOMER_DRAFT') {
        actions.push(
          listAction('Asignar stock', 'UPDATE', 'warehouse', () => this.onAssignStock(order)),
        );
      }
      actions.push(
        confirmAction('Confirmar', () => this.onConfirm(order), {
          disabled: order.status === 'CUSTOMER_DRAFT' && !order.stockAssigned,
        }),
        cancelAction('Cancelar pedido', () => this.onCancelOrder(order)),
        deleteAction(() => this.onDelete(order)),
      );
    }
    if (order.status === 'CONFIRMED') {
      actions.push(
        convertToInvoiceAction(() => this.onConvertToInvoice(order)),
        cancelAction('Cancelar pedido', () => this.onCancelOrder(order)),
      );
    }
    actions.push(
      auditHistoryAction({ entityType: 'ORDER', entityId: order.id, label: order.orderNumber }),
    );
    return actions;
  }

  onAssignStock(order: OrderList): void {
    this.actionDialogs.open('orders', 'Asignar stock', order.id);
  }

  onDelete(order: OrderList): void {
    this.deletion.open('orders', order.id, order.orderNumber, () => this.loadWithFilters());
  }

  onConfirm(order: OrderList): void {
    this.confirmOrderId.set(order.id);
  }

  onOrderConfirmed(id: string): void {
    this.confirmOrderId.set(null);
    this.orderService.confirm(id).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Pedido confirmado exitosamente',
        });
        this.loadWithFilters();
      },
      error: () =>
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al confirmar el pedido. Por favor, intente nuevamente.',
        }),
    });
  }
  onCancelOrder(order: OrderList): void {
    this.orderToCancel.set(order);
    this.cancelDialogVisible.set(true);
  }

  onCancelDialogConfirmed(event: { orderId: string; reason: string }): void {
    this.cancelDialogVisible.set(false);
    this.orderService.cancel(event.orderId, event.reason).subscribe({
      next: () => {
        this.orderToCancel.set(null);
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Pedido cancelado exitosamente',
          life: 3000,
        });
        this.loadWithFilters();
      },
      error: () => {
        this.orderToCancel.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cancelar el pedido. Por favor, intente nuevamente.',
          life: 5000,
        });
      },
    });
  }

  onCancelDialogDismissed(): void {
    this.cancelDialogVisible.set(false);
    this.orderToCancel.set(null);
  }

  onConvertToInvoice(order: OrderList): void {
    this.orderToInvoice.set(order);
    this.invoiceDialogVisible.set(true);
  }

  onInvoiceDialogConfirmed(request: ConvertToInvoiceRequest): void {
    const order = this.orderToInvoice();
    if (!order) return;
    this.invoiceDialogVisible.set(false);
    this.orderService.convertToInvoice(order.id, request).subscribe({
      next: () => {
        this.orderToInvoice.set(null);
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: `Pedido #${order.orderNumber} convertido a factura exitosamente`,
          life: 3000,
        });
        this.loadWithFilters();
      },
      error: (err) => {
        this.orderToInvoice.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail:
            err?.error?.message ||
            'Error al convertir el pedido a factura. Por favor, intente nuevamente.',
          life: 5000,
        });
      },
    });
  }

  onInvoiceDialogDismissed(): void {
    this.invoiceDialogVisible.set(false);
    this.orderToInvoice.set(null);
  }

  onDownloadPdf(order: OrderList): void {
    const config: PdfViewerConfig = {
      url: `/api/reports/orders/${order.id}/pdf`,
      title: `Pedido #${order.orderNumber}`,
      fileName: `pedido-${order.orderNumber}.pdf`,
    };
    this.pdfViewerService.open(config);
  }

  getStatusLabel(status: OrderStatus): string {
    return getOrderStatusLabel(status);
  }

  getStatusVariant(status: OrderStatus): StatusVariant {
    return orderStatusVariant(status);
  }

  applyFilters(): void {
    this.first.set(0);
    this.loadWithFilters();
  }

  private loadWithFilters(): void {
    const filters: OrderFilters = {};
    if (this.navigationAction()) filters.action = this.navigationAction();
    if (this.searchTerm()) filters.search = this.searchTerm();
    if (!this.navigationAction() && this.filterStatuses().length > 0) {
      filters.statuses = this.filterStatuses();
    }
    const dateFrom = this.toDateParameter(this.dateFrom());
    const dateTo = this.toDateParameter(this.dateTo());
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;
    filters.orderBy = this.orderBy();
    filters.orderDir = this.orderDir();
    filters.page = Math.floor(this.first() / this.rows());
    filters.size = this.rows();
    this.listRequest?.unsubscribe();
    this.listRequest = this.orderService
      .loadAll(filters)
      .pipe(takeUntilDestroyed(this.listDestroyRef))
      .subscribe();
  }

  private toDateParameter(value: Date | null): string | undefined {
    if (!value) return undefined;
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
