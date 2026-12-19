import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { StatusVariant } from '@shared/models/status-variant';
import { quoteStatusVariant } from '@features/sales/quotes/models/quote-status.presentation';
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
  convertToOrderAction,
  convertToInvoiceAction,
  listAction,
  auditHistoryAction,
} from '@shared/components/list';
import { TextBadgeComponent } from '@shared/components/ui/text-badge/text-badge.component';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import { ConvertToOrderDialogComponent } from '@features/sales/quotes/components/convert-to-order-dialog/convert-to-order-dialog.component';
import { ConvertToInvoiceDialogComponent } from '@features/sales/quotes/components/convert-to-invoice-dialog/convert-to-invoice-dialog.component';
import { QuoteApplicationService } from '@features/sales/quotes/services/application/quote-application.service';
import {
  QuoteFilters,
  ConvertToInvoiceRequest,
} from '@features/sales/quotes/services/api/quote-api.service';
import {
  QuoteStatus,
  QUOTE_DEFAULT_FILTER_STATUSES,
  QUOTE_STATUS_LABELS,
  getQuoteStatusLabel,
} from '@features/sales/quotes/models/enums/quote-status.enum';
import { QuoteList } from '@features/sales/quotes/models/interfaces/quote-list.interface';
import { PdfViewerService, PdfViewerConfig } from '@core/pdf-viewer';
import { DeleteDialogService } from '@shared/services/delete-dialog.service';
import { CancelDialogService } from '@shared/services/cancel-dialog.service';
import { ActionDialogService } from '@shared/services/action-dialog.service';
import { sameStatusSet } from '@shared/utils/status-filter';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { FilterFieldComponent } from '@shared/components/ui/filter-field/filter-field.component';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
@Component({
  selector: 'app-quote-list-page',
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
    ConvertToOrderDialogComponent,
    ConvertToInvoiceDialogComponent,
  ],
  templateUrl: './quote-list-page.component.html',
  providers: [provideTranslatedConfirmation()],
})
export class QuoteListPageComponent implements OnInit {
  readonly locale = inject(LanguageService).locale;
  protected readonly viewport = inject(ViewportService);
  private readonly deletion = inject(DeleteDialogService);
  private readonly cancellation = inject(CancelDialogService);
  private readonly quoteService = inject(QuoteApplicationService);
  private readonly pdfViewerService = inject(PdfViewerService);
  private readonly router = inject(Router);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly actionDialogs = inject(ActionDialogService);

  readonly quotes = this.quoteService.quotes;
  readonly loading = this.quoteService.loading;
  readonly totalElements = this.quoteService.totalElements;

  readonly searchTerm = signal('');
  readonly first = signal(0);
  readonly rows = signal(10);
  readonly filterStatuses = signal<string[]>([...QUOTE_DEFAULT_FILTER_STATUSES]);
  readonly dateFrom = signal<Date | null>(null);
  readonly dateTo = signal<Date | null>(null);

  readonly orderDialogVisible = signal(false);
  readonly quoteToConvertToOrder = signal<QuoteList | null>(null);

  readonly invoiceDialogVisible = signal(false);
  readonly quoteToConvertToInvoice = signal<QuoteList | null>(null);

  readonly orderBy = signal('createdAt');
  readonly orderDir = signal<'asc' | 'desc'>('desc');

  readonly statusOptions = [
    { label: 'Borrador', value: 'DRAFT' },
    ...Object.values(QuoteStatus)
      .filter((s) => s !== QuoteStatus.DRAFT && s !== QuoteStatus.CANCELLED)
      .map((s) => ({ label: QUOTE_STATUS_LABELS[s], value: s })),
  ];

  readonly activeFilterCount = computed(() => {
    let count = 0;
    if (
      this.filterStatuses().length > 0 &&
      !sameStatusSet(this.filterStatuses(), QUOTE_DEFAULT_FILTER_STATUSES)
    )
      count++;
    if (this.dateFrom()) count++;
    if (this.dateTo()) count++;
    return count;
  });

  readonly showInitialLoading = computed(
    () => this.loading() && (this.quotes()?.length ?? 0) === 0,
  );
  readonly isEmptyDatabase = computed(
    () => !this.loading() && this.totalElements() === 0 && !this.searchTerm(),
  );
  readonly hasFilteredResults = computed(
    () => !this.loading() && this.totalElements() === 0 && !!this.searchTerm(),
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
    records: () => this.quotes(),
    loading: () => this.loading(),
    total: () => this.totalElements(),
    first: () => this.first(),
    rows: () => this.rows(),
    search: (term) => {
      this.onSearch(term);
    },
    paginate: (event) => this.onPageChange(event),
    label: (record) => record.quoteNumber,
    description: (record) => `${record.customerName} · ${record.status}`,
    refresh: () => this.loadWithFilters(),
    actions: (record) => this.actionsFor(record),
  });

  constructor() {
    effect(() => {
      const completion = this.actionDialogs.completion();
      if (completion?.resource !== 'quotes') return;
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

  onDateFromChange(value: Date | null): void {
    this.dateFrom.set(value);
    this.first.set(0);
  }

  onDateToChange(value: Date | null): void {
    this.dateTo.set(value);
    this.first.set(0);
  }

  clearFilters(): void {
    this.filterStatuses.set([...QUOTE_DEFAULT_FILTER_STATUSES]);
    this.dateFrom.set(null);
    this.dateTo.set(null);
    this.first.set(0);
    this.loadWithFilters();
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

  onCreate(): void {
    this.router.navigate(['/sales/quotes/new']);
  }

  onView(quote: QuoteList): void {
    this.router.navigate(['/sales/quotes', quote.id]);
  }

  onEdit(quote: QuoteList): void {
    this.router.navigate(['/sales/quotes', quote.id, 'edit']);
  }

  actionsFor(quote: QuoteList): ListAction[] {
    const actions: ListAction[] = [
      viewAction(() => this.onView(quote)),
      pdfAction(() => this.onDownloadPdf(quote)),
    ];
    if (quote.status === 'DRAFT' || quote.status === 'CUSTOMER_DRAFT') {
      const requiresStock = quote.status === 'CUSTOMER_DRAFT' && !quote.stockAssigned;
      actions.push(editAction(() => this.onEdit(quote)));
      if (quote.status === 'CUSTOMER_DRAFT') {
        actions.push(
          listAction('Asignar stock', 'UPDATE', 'warehouse', () => this.onAssignStock(quote)),
        );
      }
      actions.push(
        convertToOrderAction(() => this.onConvertToOrder(quote), { disabled: requiresStock }),
        convertToInvoiceAction(() => this.onConvertToInvoice(quote), { disabled: requiresStock }),
        cancelAction('Cancelar presupuesto', () =>
          this.cancellation.open('quotes', quote.id, quote.quoteNumber, () =>
            this.loadWithFilters(),
          ),
        ),
        deleteAction(() => this.onDelete(quote)),
      );
    }
    actions.push(
      auditHistoryAction({ entityType: 'QUOTE', entityId: quote.id, label: quote.quoteNumber }),
    );
    return actions;
  }

  onAssignStock(quote: QuoteList): void {
    this.actionDialogs.open('quotes', 'Asignar stock', quote.id);
  }

  onDelete(quote: QuoteList): void {
    this.deletion.open('quotes', quote.id, quote.quoteNumber, () => this.loadWithFilters());
  }

  onConvertToOrder(quote: QuoteList): void {
    this.quoteToConvertToOrder.set(quote);
    this.orderDialogVisible.set(true);
  }

  onOrderDialogConfirmed(): void {
    const quote = this.quoteToConvertToOrder();
    if (!quote) return;
    this.orderDialogVisible.set(false);
    this.quoteService.convertToOrder(quote.id).subscribe({
      next: () => {
        this.quoteToConvertToOrder.set(null);
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: `Presupuesto #${quote.quoteNumber} convertido a pedido exitosamente`,
          life: 3000,
        });
        this.loadWithFilters();
      },
      error: (err) => {
        this.quoteToConvertToOrder.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail:
            err?.error?.message ||
            'Error al convertir el presupuesto a pedido. Por favor, intente nuevamente.',
          life: 5000,
        });
      },
    });
  }

  onOrderDialogDismissed(): void {
    this.orderDialogVisible.set(false);
    this.quoteToConvertToOrder.set(null);
  }

  onConvertToInvoice(quote: QuoteList): void {
    this.quoteToConvertToInvoice.set(quote);
    this.invoiceDialogVisible.set(true);
  }

  onInvoiceDialogConfirmed(request: ConvertToInvoiceRequest): void {
    const quote = this.quoteToConvertToInvoice();
    if (!quote) return;
    this.invoiceDialogVisible.set(false);
    this.quoteService.convertToInvoice(quote.id, request).subscribe({
      next: () => {
        this.quoteToConvertToInvoice.set(null);
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: `Presupuesto #${quote.quoteNumber} convertido a factura exitosamente`,
          life: 3000,
        });
        this.loadWithFilters();
      },
      error: (err) => {
        this.quoteToConvertToInvoice.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail:
            err?.error?.message ||
            'Error al convertir el presupuesto a factura. Por favor, intente nuevamente.',
          life: 5000,
        });
      },
    });
  }

  onInvoiceDialogDismissed(): void {
    this.invoiceDialogVisible.set(false);
    this.quoteToConvertToInvoice.set(null);
  }

  onDownloadPdf(quote: QuoteList): void {
    const config: PdfViewerConfig = {
      url: `/api/reports/quotes/${quote.id}/pdf`,
      title: `Presupuesto #${quote.quoteNumber}`,
      fileName: `presupuesto-${quote.quoteNumber}.pdf`,
    };
    this.pdfViewerService.open(config);
  }

  getStatusLabel(status: QuoteStatus): string {
    return getQuoteStatusLabel(status);
  }

  getStatusVariant(status: QuoteStatus): StatusVariant {
    return quoteStatusVariant(status);
  }

  applyFilters(): void {
    this.first.set(0);
    this.loadWithFilters();
  }

  private loadWithFilters(): void {
    const filters: QuoteFilters = {};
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
    this.listRequest = this.quoteService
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
