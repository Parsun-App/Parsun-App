import { LanguageService } from '@core/i18n/language.service';
import { ViewportService } from '@core/layouts/services/viewport.service';
import { StatusVariant } from '@shared/models/status-variant';
import {
  invoiceStatusVariant,
  returnStatusVariant,
} from '@features/sales/invoices/models/invoice-status.presentation';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { provideTranslatedConfirmation } from '@core/i18n/translated-feedback.service';
import { LocalizedCurrencyPipe, LocalizedDatePipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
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
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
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
  listAction,
  viewAction,
  editAction,
  pdfAction,
  deleteAction,
  cancelAction,
  confirmAction,
  duplicateInvoiceAction,
  auditHistoryAction,
} from '@shared/components/list';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import { CancelInvoiceDialogComponent } from '@features/sales/invoices/components/cancel-invoice-dialog/cancel-invoice-dialog.component';
import {
  ConfirmInvoiceDialogComponent,
  ConfirmInvoiceSubmit,
} from '@features/sales/invoices/components/confirm-invoice-dialog/confirm-invoice-dialog.component';
import { DuplicateInvoiceDialogComponent } from '@features/sales/invoices/components/duplicate-invoice-dialog/duplicate-invoice-dialog.component';
import { InvoiceApplicationService } from '@features/sales/invoices/services/application/invoice-application.service';
import { INVOICE_SUCCESS_MESSAGES } from '@features/sales/invoices/messages/success-messages';
import {
  INVOICE_ERROR_MESSAGES,
  invoiceErrorDetail,
} from '@features/sales/invoices/messages/error-messages';
import {
  InvoiceApiService,
  InvoiceFilters,
} from '@features/sales/invoices/services/api/invoice-api.service';
import {
  InvoiceStatus,
  INVOICE_STATUS_LABELS,
  DEFAULT_INVOICE_LIST_STATUSES,
  canAddInvoiceNote,
  canAddInvoiceReturn,
  getInvoiceStatusLabel,
} from '@features/sales/invoices/models/enums/invoice-status.enum';
import {
  PaymentType,
  PAYMENT_TYPE_LABELS,
  getPaymentTypeLabel,
} from '@features/sales/invoices/models/enums/payment-type.enum';
import { InvoiceList } from '@features/sales/invoices/models/interfaces/invoice-list.interface';
import { InvoiceDetails } from '@features/sales/invoices/models/interfaces/invoice-details.interface';
import {
  NoteFormDialogComponent,
  NoteInvoice,
} from '@shared/ui/note-form-dialog/note-form-dialog.component';
import { ReturnFormDialogComponent } from '@features/sales/invoices/components/return-form-dialog/return-form-dialog.component';
import { PdfViewerService, PdfViewerConfig } from '@core/pdf-viewer';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import {
  CreditNotePermission,
  DebitNotePermission,
  ReturnPermission,
} from '@features/sales/invoices/permissions';
import { connectListNavigation } from '@shared/components/list/list-navigation.service';
import { DeleteDialogService } from '@shared/services/delete-dialog.service';
import { sameStatusSet } from '@shared/utils/status-filter';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { FilterFieldComponent } from '@shared/components/ui/filter-field/filter-field.component';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
@Component({
  selector: 'app-invoice-list-page',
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
    SelectModule,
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
    CancelInvoiceDialogComponent,
    ConfirmInvoiceDialogComponent,
    DuplicateInvoiceDialogComponent,
    NoteFormDialogComponent,
    ReturnFormDialogComponent,
  ],
  templateUrl: './invoice-list-page.component.html',
})
export class InvoiceListPageComponent implements OnInit {
  private readonly deletion = inject(DeleteDialogService);
  readonly locale = inject(LanguageService).locale;
  protected readonly viewport = inject(ViewportService);

  private readonly invoiceService = inject(InvoiceApplicationService);
  private readonly invoiceApi = inject(InvoiceApiService);
  private readonly authorization = inject(AuthorizationService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly pdfViewerService = inject(PdfViewerService);

  readonly invoices = this.invoiceService.invoices;
  readonly loading = this.invoiceService.loading;
  readonly totalElements = this.invoiceService.totalElements;

  readonly searchTerm = signal('');
  readonly first = signal(0);
  readonly rows = signal(10);
  readonly trackById = (_index: number, row: { id: string }): string => row.id;

  private static readonly BADGE_BASE =
    'text-xs font-medium px-3 py-1.5 rounded-lg w-fit whitespace-nowrap';
  private static readonly BADGE_CLASSES: Record<string, string> = {
    default: 'bg-surface-900 dark:bg-surface-0 text-surface-0 dark:text-surface-900',
    secondary: 'bg-surface-300 dark:bg-surface-700 text-surface-700 dark:text-surface-300',
    info: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300',
    success: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300',
    warning: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300',
    danger: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300',
    label: 'bg-surface-200 dark:bg-surface-800 text-surface-600 dark:text-surface-400',
  };
  readonly labelBadgeClass = `${InvoiceListPageComponent.BADGE_BASE} ${InvoiceListPageComponent.BADGE_CLASSES['label']}`;
  readonly warningBadgeClass = `${InvoiceListPageComponent.BADGE_BASE} ${InvoiceListPageComponent.BADGE_CLASSES['warning']}`;
  readonly dangerBadgeClass = `${InvoiceListPageComponent.BADGE_BASE} ${InvoiceListPageComponent.BADGE_CLASSES['danger']}`;

  badgeClass(variant: StatusVariant | string | undefined): string {
    const key = variant && InvoiceListPageComponent.BADGE_CLASSES[variant] ? variant : 'label';
    return `${InvoiceListPageComponent.BADGE_BASE} ${InvoiceListPageComponent.BADGE_CLASSES[key]}`;
  }
  readonly selectedStatuses = signal<string[]>([...DEFAULT_INVOICE_LIST_STATUSES]);
  readonly selectedReturnStatuses = signal<string[]>([]);
  readonly selectedDueStatus = signal('');
  readonly filterPaymentType = signal('');
  readonly filterDateFrom = signal<Date | null>(null);
  readonly filterDateTo = signal<Date | null>(null);

  readonly defaultStatuses = [...DEFAULT_INVOICE_LIST_STATUSES];

  readonly filterStatus = computed(() => this.selectedStatuses());

  readonly cancelDialogVisible = signal(false);
  readonly invoiceToCancel = signal<InvoiceList | null>(null);

  readonly duplicateDialogVisible = signal(false);
  readonly invoiceToDuplicate = signal<InvoiceList | null>(null);

  readonly confirmDialogVisible = signal(false);
  readonly invoiceToConfirm = signal<InvoiceList | null>(null);
  readonly isConfirming = signal(false);

  readonly noteDialogVisible = signal(false);
  readonly noteInvoice = signal<NoteInvoice | null>(null);
  readonly returnDialogVisible = signal(false);
  readonly actionInvoice = signal<InvoiceDetails | null>(null);

  readonly orderBy = signal('createdAt');
  readonly orderDir = signal<'asc' | 'desc'>('desc');

  readonly statusOptions = Object.values(InvoiceStatus).map((s) => ({
    label: INVOICE_STATUS_LABELS[s],
    value: s,
  }));

  readonly paymentTypeOptions = [
    { label: 'Todos los tipos', value: '' },
    ...Object.values(PaymentType).map((p) => ({ label: PAYMENT_TYPE_LABELS[p], value: p })),
  ];

  readonly returnStatusOptions = [
    { label: 'Sin devolución', value: 'NONE' },
    { label: 'Parcialmente Devuelta', value: 'PARTIAL' },
    { label: 'Totalmente Devuelta', value: 'FULL' },
  ];

  readonly dueStatusOptions = [
    { label: 'Todas las fechas', value: '' },
    { label: 'Vencidas', value: 'OVERDUE' },
    { label: 'Al día', value: 'CURRENT' },
  ];

  readonly activeFilterCount = computed(() => {
    let count = 0;
    const statuses = this.filterStatus();
    if (statuses.length > 0 && !sameStatusSet(statuses, DEFAULT_INVOICE_LIST_STATUSES)) count++;
    if (this.filterPaymentType()) count++;
    if (this.selectedReturnStatuses().length > 0) count++;
    if (this.selectedDueStatus()) count++;
    if (this.filterDateFrom()) count++;
    if (this.filterDateTo()) count++;
    return count;
  });

  readonly showInitialLoading = computed(
    () => this.loading() && (this.invoices()?.length ?? 0) === 0,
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

  private readonly listNavigation = connectListNavigation({
    records: () => this.invoices(),
    loading: () => this.loading(),
    total: () => this.totalElements(),
    first: () => this.first(),
    rows: () => this.rows(),
    search: (term) => this.onSearch(term),
    paginate: (event) => this.onPageChange(event),
    label: (record) => record.invoiceNumber,
    description: (record) => `${record.customerName} · ${record.status}`,
    refresh: () => this.loadWithFilters(),
    actions: (record) => this.actionsFor(record),
  });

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
    if (normalized.join(',') === this.selectedStatuses().join(',')) return;
    this.selectedStatuses.set(normalized);
    this.first.set(0);
  }

  onPaymentTypeFilterChange(value: string | null): void {
    const normalized = value ?? '';
    if (normalized === this.filterPaymentType()) return;
    this.filterPaymentType.set(normalized);
    this.first.set(0);
  }

  onReturnStatusFilterChange(value: string[] | null): void {
    const normalized = value ?? [];
    if (normalized.join(',') === this.selectedReturnStatuses().join(',')) return;
    this.selectedReturnStatuses.set(normalized);
    this.first.set(0);
  }

  onDueStatusFilterChange(value: string | null): void {
    const normalized = value ?? '';
    if (normalized === this.selectedDueStatus()) return;
    this.selectedDueStatus.set(normalized);
    this.first.set(0);
  }

  onDateFromChange(value: Date | null): void {
    this.filterDateFrom.set(value);
    this.first.set(0);
  }

  onDateToChange(value: Date | null): void {
    this.filterDateTo.set(value);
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

  applyFilters(): void {
    this.first.set(0);
    this.loadWithFilters();
  }

  clearFilters(): void {
    this.selectedStatuses.set([...DEFAULT_INVOICE_LIST_STATUSES]);
    this.selectedReturnStatuses.set([]);
    this.selectedDueStatus.set('');
    this.filterPaymentType.set('');
    this.filterDateFrom.set(null);
    this.filterDateTo.set(null);
    this.first.set(0);
    this.loadWithFilters();
  }

  onView(invoice: InvoiceList): void {
    this.router.navigate(['/sales/invoices', invoice.id]);
  }

  onCreate(): void {
    this.router.navigate(['/sales/invoices/new']);
  }

  onEdit(invoice: InvoiceList): void {
    this.router.navigate(['/sales/invoices', invoice.id, 'edit']);
  }

  canCreateCreditNote(): boolean {
    return this.authorization.can(CreditNotePermission.CREATE);
  }

  canCreateDebitNote(): boolean {
    return this.authorization.can(DebitNotePermission.CREATE);
  }

  canCreateAnyNote(): boolean {
    return this.canCreateCreditNote() || this.canCreateDebitNote();
  }

  canCreateReturn(): boolean {
    return this.authorization.can(ReturnPermission.CREATE);
  }

  actionsFor(invoice: InvoiceList): ListAction[] {
    const actions: ListAction[] = [
      viewAction(() => this.onView(invoice)),
      pdfAction(() => this.onDownloadPdf(invoice)),
    ];
    if (invoice.status === 'DRAFT') {
      actions.push(
        confirmAction('Confirmar', () => this.onConfirmInvoice(invoice)),
        editAction(() => this.onEdit(invoice)),
        deleteAction(() => this.onDelete(invoice)),
      );
    }
    if (this.canCancel(invoice.status)) {
      actions.push(cancelAction('Cancelar factura', () => this.onCancelInvoice(invoice)));
    }
    actions.push(duplicateInvoiceAction(() => this.onDuplicate(invoice)));
    if (canAddInvoiceNote(invoice.status) && this.canCreateAnyNote()) {
      actions.push({
        label: 'Agregar nota',
        icon: 'pi pi-file-plus',
        requiredAnyPermissionCodes: [CreditNotePermission.CREATE, DebitNotePermission.CREATE],
        command: () => this.onAddNote(invoice),
      });
    }
    if (canAddInvoiceReturn(invoice.status) && this.canCreateReturn()) {
      actions.push({
        label: 'Devolución',
        icon: 'pi pi-undo',
        requiredPermissionCode: ReturnPermission.CREATE,
        command: () => this.onAddReturn(invoice),
      });
    }
    actions.push(
      auditHistoryAction({
        entityType: 'INVOICE',
        entityId: invoice.id,
        label: invoice.invoiceNumber,
      }),
    );
    return actions;
  }

  onDelete(invoice: InvoiceList): void {
    this.deletion.open('invoices', invoice.id, invoice.invoiceNumber, () => this.loadWithFilters());
  }

  onConfirmInvoice(invoice: InvoiceList): void {
    this.invoiceToConfirm.set(invoice);
    this.confirmDialogVisible.set(true);
  }

  onConfirmDialogConfirmed(data: ConfirmInvoiceSubmit): void {
    const invoice = this.invoiceToConfirm();
    if (!invoice) return;
    this.isConfirming.set(true);
    this.invoiceService
      .confirm(invoice.id, data)
      .pipe(finalize(() => this.isConfirming.set(false)))
      .subscribe({
        next: () => {
          this.confirmDialogVisible.set(false);
          this.invoiceToConfirm.set(null);
          this.messageService.add(INVOICE_SUCCESS_MESSAGES.confirmed);
          this.loadWithFilters();
        },
        error: (err: unknown) => {
          this.messageService.add({
            ...INVOICE_ERROR_MESSAGES.confirm,
            detail: invoiceErrorDetail(err, INVOICE_ERROR_MESSAGES.confirm.detail),
          });
        },
      });
  }

  onConfirmDialogDismissed(): void {
    this.confirmDialogVisible.set(false);
    this.invoiceToConfirm.set(null);
  }

  onCancelInvoice(invoice: InvoiceList): void {
    this.invoiceToCancel.set(invoice);
    this.cancelDialogVisible.set(true);
  }

  onCancelDialogConfirmed(event: { invoiceId: string; reason: string }): void {
    this.cancelDialogVisible.set(false);
    this.invoiceService.cancel(event.invoiceId, event.reason).subscribe({
      next: () => {
        this.invoiceToCancel.set(null);
        this.messageService.add(INVOICE_SUCCESS_MESSAGES.cancelled);
        this.loadWithFilters();
      },
      error: (err: unknown) => {
        this.invoiceToCancel.set(null);
        this.messageService.add({
          ...INVOICE_ERROR_MESSAGES.cancel,
          detail: invoiceErrorDetail(err, INVOICE_ERROR_MESSAGES.cancel.detail),
        });
      },
    });
  }

  onCancelDialogDismissed(): void {
    this.cancelDialogVisible.set(false);
    this.invoiceToCancel.set(null);
  }

  onDuplicate(invoice: InvoiceList): void {
    this.invoiceToDuplicate.set(invoice);
    this.duplicateDialogVisible.set(true);
  }

  onDuplicateDialogConfirmed(event: { invoiceId: string; customerId?: string }): void {
    this.duplicateDialogVisible.set(false);
    this.invoiceService.duplicate(event.invoiceId, event.customerId).subscribe({
      next: () => {
        this.invoiceToDuplicate.set(null);
        this.messageService.add(INVOICE_SUCCESS_MESSAGES.duplicated);
        this.loadWithFilters();
      },
      error: (err: unknown) => {
        this.invoiceToDuplicate.set(null);
        this.messageService.add({
          ...INVOICE_ERROR_MESSAGES.duplicate,
          detail: invoiceErrorDetail(err, INVOICE_ERROR_MESSAGES.duplicate.detail),
        });
      },
    });
  }

  onDuplicateDialogDismissed(): void {
    this.duplicateDialogVisible.set(false);
    this.invoiceToDuplicate.set(null);
  }

  onAddNote(invoice: InvoiceList): void {
    if (!this.canCreateAnyNote()) return;
    this.noteInvoice.set({ id: invoice.id, invoiceNumber: invoice.invoiceNumber });
    this.noteDialogVisible.set(true);
  }

  onAddReturn(invoice: InvoiceList): void {
    if (!this.canCreateReturn()) return;
    this.loadInvoiceForChildAction(invoice.id, () => this.returnDialogVisible.set(true));
  }

  onNoteDialogConfirmed(): void {
    this.noteDialogVisible.set(false);
    this.noteInvoice.set(null);
    this.loadWithFilters();
  }

  onNoteDialogDismissed(): void {
    this.noteDialogVisible.set(false);
    this.noteInvoice.set(null);
  }

  onReturnDialogConfirmed(): void {
    this.returnDialogVisible.set(false);
    this.actionInvoice.set(null);
    this.loadWithFilters();
  }

  onReturnDialogDismissed(): void {
    this.returnDialogVisible.set(false);
    this.actionInvoice.set(null);
  }

  private loadInvoiceForChildAction(invoiceId: string, open: () => void): void {
    this.invoiceApi.getById(invoiceId).subscribe({
      next: (details) => {
        this.actionInvoice.set(details);
        open();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron cargar los datos de la factura.',
          life: 5000,
        });
      },
    });
  }

  onDownloadPdf(invoice: InvoiceList): void {
    const config: PdfViewerConfig = {
      url: `/api/reports/invoices/${invoice.id}/pdf`,
      title: `Nota #${invoice.invoiceNumber}`,
      fileName: `nota-${invoice.invoiceNumber}.pdf`,
    };
    this.pdfViewerService.open(config);
  }

  getStatusLabel(status: InvoiceStatus): string {
    return getInvoiceStatusLabel(status);
  }

  getPaymentTypeLabel(paymentType: PaymentType): string {
    return getPaymentTypeLabel(paymentType);
  }

  getStatusVariant(status: InvoiceStatus): StatusVariant {
    return invoiceStatusVariant(status);
  }

  getReturnStatusLabel(returnStatus: string | null): string {
    const labels: Record<string, string> = {
      PARTIAL: 'Parcialmente Devuelta',
      FULL: 'Totalmente Devuelta',
    };
    return returnStatus ? (labels[returnStatus] ?? '') : '';
  }

  pendingAmount(invoice: InvoiceList): number {
    return Math.max(0, invoice.total - invoice.paidAmount);
  }

  getReturnStatusVariant(returnStatus: string | null): StatusVariant | undefined {
    return returnStatusVariant(returnStatus);
  }

  canCancel(status: InvoiceStatus): boolean {
    return (
      status !== InvoiceStatus.DRAFT &&
      status !== InvoiceStatus.CANCELLED &&
      status !== InvoiceStatus.PAID &&
      status !== InvoiceStatus.FULLY_RETURNED
    );
  }

  private loadWithFilters(): void {
    const filters: InvoiceFilters = {};
    if (this.searchTerm()) filters.search = this.searchTerm();
    if (this.filterStatus().length > 0) filters.statuses = this.filterStatus();
    if (this.selectedReturnStatuses().length > 0)
      filters.returnStatus = this.selectedReturnStatuses();
    if (this.selectedDueStatus())
      filters.dueStatus = this.selectedDueStatus() as 'OVERDUE' | 'CURRENT';
    if (this.filterPaymentType()) filters.paymentType = this.filterPaymentType();
    const dateFrom = this.toDateParameter(this.filterDateFrom());
    const dateTo = this.toDateParameter(this.filterDateTo());
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;
    filters.orderBy = this.orderBy();
    filters.orderDir = this.orderDir();
    filters.page = Math.floor(this.first() / this.rows());
    filters.size = this.rows();
    this.listRequest?.unsubscribe();
    this.listRequest = this.invoiceService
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
