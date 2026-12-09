import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { StatusVariant } from '@shared/models/status-variant';
import { purchaseStatusVariant } from '@features/procurement/purchases/models/purchase-status.presentation';
import { provideTranslatedConfirmation } from '@core/i18n/translated-feedback.service';
import { LocalizedCurrencyPipe, LocalizedDatePipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { DestroyRef } from '@angular/core';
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
  auditHistoryAction,
} from '@shared/components/list';
import { TextBadgeComponent } from '@shared/components/ui/text-badge/text-badge.component';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import { ConfirmPurchaseDialogComponent } from '@features/procurement/purchases/components/confirm-purchase-dialog/confirm-purchase-dialog.component';
import { PurchaseApplicationService } from '@features/procurement/purchases/services/application/purchase-application.service';
import { PurchaseFilters } from '@features/procurement/purchases/services/api/purchase-api.service';
import {
  PurchaseStatus,
  PURCHASE_STATUS_LABELS,
  getPurchaseStatusLabel,
} from '@features/procurement/purchases/models/enums/purchase-status.enum';
import { PurchaseList } from '@features/procurement/purchases/models/interfaces/purchase-list.interface';
import { PdfViewerService } from '@core/pdf-viewer';
import { PURCHASE_SUCCESS_MESSAGES } from '@features/procurement/purchases/messages/success-messages';
import { DeleteDialogService } from '@shared/services/delete-dialog.service';
import { CancelDialogService } from '@shared/services/cancel-dialog.service';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { FilterFieldComponent } from '@shared/components/ui/filter-field/filter-field.component';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
@Component({
  selector: 'app-purchase-list-page',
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
    ConfirmPurchaseDialogComponent,
  ],
  templateUrl: './purchase-list-page.component.html',
  providers: [provideTranslatedConfirmation()],
})
export class PurchaseListPageComponent implements OnInit {
  readonly locale = inject(LanguageService).locale;
  protected readonly viewport = inject(ViewportService);
  private readonly deletion = inject(DeleteDialogService);
  private readonly cancellation = inject(CancelDialogService);
  private readonly purchaseService = inject(PurchaseApplicationService);
  private readonly pdfViewerService = inject(PdfViewerService);
  private readonly router = inject(Router);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);

  readonly purchases = this.purchaseService.purchases;
  readonly loading = this.purchaseService.loading;
  readonly totalElements = this.purchaseService.totalElements;

  readonly searchTerm = signal('');
  readonly first = signal(0);
  readonly rows = signal(10);
  readonly filterStatuses = signal<string[]>(['DRAFT']);
  readonly dateFrom = signal<Date | null>(null);
  readonly dateTo = signal<Date | null>(null);

  readonly confirmDialogVisible = signal(false);
  readonly purchaseToConfirm = signal<PurchaseList | null>(null);

  readonly orderBy = signal('createdAt');
  readonly orderDir = signal<'asc' | 'desc'>('desc');

  readonly statusOptions = [
    { label: 'Borrador', value: 'DRAFT' },
    ...Object.values(PurchaseStatus)
      .filter((s) => s !== PurchaseStatus.DRAFT)
      .map((s) => ({ label: PURCHASE_STATUS_LABELS[s], value: s })),
  ];

  readonly activeFilterCount = computed(() => {
    let count = 0;
    if (this.filterStatuses().length > 0 && this.filterStatuses().join(',') !== 'DRAFT') count++;
    if (this.dateFrom()) count++;
    if (this.dateTo()) count++;
    return count;
  });

  readonly showInitialLoading = computed(
    () => this.loading() && (this.purchases()?.length ?? 0) === 0,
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
    records: () => this.purchases(),
    loading: () => this.loading(),
    total: () => this.totalElements(),
    first: () => this.first(),
    rows: () => this.rows(),
    acceptsAction: () => {
      this.filterStatuses.set(['DRAFT']);
      return true;
    },
    search: (term) => this.onSearch(term),
    paginate: (event) => this.onPageChange(event),
    filters: () =>
      this.navigationAction()
        ? []
        : [
            {
              label: 'Estado',
              value: this.filterStatuses()[0] ?? '',
              options: this.statusOptions,
              change: (value) =>
                this.onStatusFilterChange(Array.isArray(value) ? value : value ? [value] : []),
            },
          ],
    label: (record) => record.purchaseNumber,
    description: (record) => `${record.supplierName} · ${record.status}`,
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
    this.filterStatuses.set(['DRAFT']);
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
    this.router.navigate(['/procurement/purchases/new']);
  }

  onView(purchase: PurchaseList): void {
    this.router.navigate(['/procurement/purchases', purchase.id]);
  }

  onEdit(purchase: PurchaseList): void {
    this.router.navigate(['/procurement/purchases', purchase.id, 'edit']);
  }

  actionsFor(purchase: PurchaseList): ListAction[] {
    const actions: ListAction[] = [
      viewAction(() => this.onView(purchase)),
      pdfAction(() => this.onDownloadPdf(purchase)),
    ];
    if (purchase.status === 'DRAFT') {
      actions.push(
        editAction(() => this.onEdit(purchase)),
        confirmAction('Confirmar compra', () => this.onConfirm(purchase)),
        cancelAction('Cancelar compra', () => this.onCancelPurchase(purchase)),
        deleteAction(() => this.onDelete(purchase)),
      );
    }
    if (purchase.status === 'CONFIRMED') {
      actions.push(cancelAction('Cancelar compra', () => this.onCancelPurchase(purchase)));
    }
    actions.push(
      auditHistoryAction({
        entityType: 'PURCHASE',
        entityId: purchase.id,
        label: purchase.purchaseNumber,
      }),
    );
    return actions;
  }

  onDelete(purchase: PurchaseList): void {
    this.deletion.open('purchases', purchase.id, purchase.purchaseNumber, () =>
      this.loadWithFilters(),
    );
  }

  onConfirm(purchase: PurchaseList): void {
    this.purchaseToConfirm.set(purchase);
    this.confirmDialogVisible.set(true);
  }

  onConfirmDialogConfirmed(purchaseId: string): void {
    this.confirmDialogVisible.set(false);
    this.purchaseService.confirm(purchaseId).subscribe({
      next: () => {
        this.purchaseToConfirm.set(null);
        this.messageService.add(PURCHASE_SUCCESS_MESSAGES.confirmed);
        this.loadWithFilters();
      },
      error: () => {
        this.purchaseToConfirm.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al confirmar la compra. Por favor, intente nuevamente.',
          life: 5000,
        });
      },
    });
  }

  onConfirmDialogDismissed(): void {
    this.confirmDialogVisible.set(false);
    this.purchaseToConfirm.set(null);
  }

  onCancelPurchase(purchase: PurchaseList): void {
    this.cancellation.open('purchases', purchase.id, purchase.purchaseNumber, () =>
      this.loadWithFilters(),
    );
  }

  onDownloadPdf(purchase: PurchaseList): void {
    const config = {
      url: `/api/reports/purchases/${purchase.id}/pdf`,
      title: `Compra #${purchase.purchaseNumber}`,
      fileName: `compra-${purchase.purchaseNumber}.pdf`,
    };
    this.pdfViewerService.open(config);
  }

  getStatusLabel(status: PurchaseStatus): string {
    return getPurchaseStatusLabel(status);
  }

  getStatusVariant(status: PurchaseStatus): StatusVariant {
    return purchaseStatusVariant(status);
  }

  getPaymentTypeLabel(paymentType?: string | null): string {
    if (paymentType === 'CASH') return 'procurement.purchases.cash';
    if (paymentType === 'CREDIT') return 'procurement.purchases.credit';
    return '';
  }

  applyFilters(): void {
    this.first.set(0);
    this.loadWithFilters();
  }

  private loadWithFilters(): void {
    const filters: PurchaseFilters = {};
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
    this.listRequest = this.purchaseService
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
