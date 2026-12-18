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
  listAction,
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
import {
  ConfirmPurchaseDialogComponent,
  PurchaseConfirmationRequest,
} from '@features/procurement/purchases/components/confirm-purchase-dialog/confirm-purchase-dialog.component';
import { PurchaseApplicationService } from '@features/procurement/purchases/services/application/purchase-application.service';
import {
  PurchaseApiService,
  PurchaseFilters,
} from '@features/procurement/purchases/services/api/purchase-api.service';
import { PurchaseDetails } from '@features/procurement/purchases/models/interfaces/purchase-details.interface';
import { PurchaseReturnFormDialogComponent } from '@features/procurement/purchases/components/purchase-return-form-dialog/purchase-return-form-dialog.component';
import {
  PurchaseStatus,
  PURCHASE_STATUS_LABELS,
  PURCHASE_STATUS_ORDER,
  PURCHASE_DEFAULT_FILTER_STATUSES,
  getPurchaseStatusLabel,
  isPurchaseCancellable,
  isPurchaseConfirmable,
  isPurchaseEditable,
  isPurchaseFabricable,
  isPurchaseReceivable,
  isPurchaseReturnable,
  isPurchaseSendable,
} from '@features/procurement/purchases/models/enums/purchase-status.enum';
import { PurchaseList } from '@features/procurement/purchases/models/interfaces/purchase-list.interface';
import { PdfViewerService } from '@core/pdf-viewer';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { PurchaseReturnPermission } from '@features/procurement/purchases/permissions';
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
    PurchaseReturnFormDialogComponent,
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
  private readonly purchaseApi = inject(PurchaseApiService);
  private readonly authorization = inject(AuthorizationService);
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
  readonly filterStatuses = signal<string[]>([...PURCHASE_DEFAULT_FILTER_STATUSES]);
  readonly dateFrom = signal<Date | null>(null);
  readonly dateTo = signal<Date | null>(null);

  readonly confirmDialogVisible = signal(false);
  readonly purchaseToConfirm = signal<PurchaseList | null>(null);
  readonly returnDialogVisible = signal(false);
  readonly returnPurchase = signal<PurchaseDetails | null>(null);

  readonly orderBy = signal('createdAt');
  readonly orderDir = signal<'asc' | 'desc'>('desc');

  readonly statusOptions = PURCHASE_STATUS_ORDER.map((status) => ({
    label: PURCHASE_STATUS_LABELS[status],
    value: status,
  }));

  readonly activeFilterCount = computed(() => {
    let count = 0;
    if (
      this.filterStatuses().length > 0 &&
      this.filterStatuses().join(',') !== PURCHASE_DEFAULT_FILTER_STATUSES.join(',')
    ) {
      count++;
    }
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
      this.filterStatuses.set([...PURCHASE_DEFAULT_FILTER_STATUSES]);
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
    this.filterStatuses.set([...PURCHASE_DEFAULT_FILTER_STATUSES]);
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
    if (isPurchaseEditable(purchase.status)) {
      actions.push(editAction(() => this.onEdit(purchase)));
    }
    if (isPurchaseFabricable(purchase.status)) {
      actions.push(listAction('Fabricar', 'UPDATE', 'cog', () => this.onFabricate(purchase)));
    }
    if (isPurchaseSendable(purchase.status)) {
      actions.push(listAction('Enviar', 'UPDATE', 'send', () => this.onSend(purchase)));
    }
    if (isPurchaseReceivable(purchase.status)) {
      actions.push(listAction('Recibir', 'UPDATE', 'inbox', () => this.onReceive(purchase)));
    }
    if (isPurchaseConfirmable(purchase.status)) {
      actions.push(confirmAction('Confirmar compra', () => this.onConfirm(purchase)));
    }
    if (isPurchaseCancellable(purchase.status)) {
      actions.push(cancelAction('Cancelar compra', () => this.onCancelPurchase(purchase)));
    }
    if (isPurchaseReturnable(purchase.status) && this.canCreateReturn()) {
      actions.push({
        label: 'Devolución',
        icon: 'pi pi-undo',
        requiredPermissionCode: PurchaseReturnPermission.CREATE,
        command: () => this.onReturn(purchase),
      });
    }
    if (isPurchaseEditable(purchase.status)) {
      actions.push(deleteAction(() => this.onDelete(purchase)));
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

  onFabricate(purchase: PurchaseList): void {
    this.confirmTransition(
      '¿Fabricar esta compra?',
      'La compra pasará al estado En fabricación.',
      'Sí, fabricar',
      () =>
        this.runTransition(
          purchase.id,
          this.purchaseService.fabricate(purchase.id),
          'En fabricación',
        ),
    );
  }

  onSend(purchase: PurchaseList): void {
    this.confirmTransition(
      '¿Enviar esta compra?',
      'La compra pasará al estado Enviado por proveedor.',
      'Sí, enviar',
      () => this.runTransition(purchase.id, this.purchaseService.send(purchase.id), 'Enviada'),
    );
  }

  onReceive(purchase: PurchaseList): void {
    this.confirmTransition(
      '¿Recibir esta compra?',
      'La compra pasará al estado Recibiendo.',
      'Sí, recibir',
      () => this.runTransition(purchase.id, this.purchaseService.receive(purchase.id), 'Recibida'),
    );
  }

  private confirmTransition(
    header: string,
    message: string,
    acceptLabel: string,
    action: () => void,
  ): void {
    this.confirmationService.confirm({
      header,
      message,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel,
      rejectLabel: 'Cancelar',
      accept: action,
    });
  }

  private runTransition(
    id: string,
    operation: ReturnType<PurchaseApplicationService['fabricate']>,
    action: string,
  ): void {
    operation.subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: `Compra ${action.toLowerCase()} exitosamente`,
          life: 3000,
        });
        this.loadWithFilters();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: `No se pudo actualizar la compra (${id}). Por favor, intente nuevamente.`,
          life: 5000,
        });
      },
    });
  }

  canCreateReturn(): boolean {
    return this.authorization.can(PurchaseReturnPermission.CREATE);
  }

  onReturn(purchase: PurchaseList): void {
    if (!this.canCreateReturn()) return;
    this.purchaseApi.getById(purchase.id).subscribe({
      next: (details) => {
        this.returnPurchase.set(details);
        this.returnDialogVisible.set(true);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo cargar la compra para registrar la devolución.',
          life: 5000,
        });
      },
    });
  }

  onReturnDialogConfirmed(): void {
    this.returnDialogVisible.set(false);
    this.returnPurchase.set(null);
    this.loadWithFilters();
  }

  onReturnDialogDismissed(): void {
    this.returnDialogVisible.set(false);
    this.returnPurchase.set(null);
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

  onConfirmDialogConfirmed(request: PurchaseConfirmationRequest): void {
    this.confirmDialogVisible.set(false);
    this.purchaseService.confirm(request.id, request.confirmationPassword).subscribe({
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
