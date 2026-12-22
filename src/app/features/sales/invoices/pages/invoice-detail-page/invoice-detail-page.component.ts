import {
  LocalizedCurrencyPipe,
  LocalizedDatePipe,
  LocalizedNumberPipe,
} from '@core/i18n/localized-format.pipe';
import { StatusVariant } from '@shared/models/status-variant';
import {
  invoiceStatusVariant,
  returnStatusVariant,
} from '@features/sales/invoices/models/invoice-status.presentation';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import {
  CreditNotePermission,
  DebitNotePermission,
  ReturnPermission,
} from '@features/sales/invoices/permissions';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ActivatedRoute, Router } from '@angular/router';
import { distinctUntilChanged, map } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { TableModule } from 'primeng/table';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DetailActionsMenuComponent } from '@shared/components/details/detail-actions-menu/detail-actions-menu.component';

import { DetailsCardHeaderComponent } from '@shared/components/details/details-card-header/details-card-header.component';
import { DetailsInfoFieldComponent } from '@shared/components/details/details-info-field/details-info-field.component';
import { DetailsInfoGridComponent } from '@shared/components/details/details-info-grid/details-info-grid.component';

import { EmptyStateComponent } from '@shared/components/ui/empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { TextBadgeComponent } from '@shared/components/ui/text-badge/text-badge.component';
import { DuplicateInvoiceDialogComponent } from '@features/sales/invoices/components/duplicate-invoice-dialog/duplicate-invoice-dialog.component';
import {
  ConfirmInvoiceDialogComponent,
  type ConfirmInvoiceSubmit,
} from '@features/sales/invoices/components/confirm-invoice-dialog/confirm-invoice-dialog.component';
import { CancelInvoiceDialogComponent } from '@features/sales/invoices/components/cancel-invoice-dialog/cancel-invoice-dialog.component';
import { NoteFormDialogComponent } from '@shared/ui/note-form-dialog/note-form-dialog.component';
import { ReturnFormDialogComponent } from '@features/sales/invoices/components/return-form-dialog/return-form-dialog.component';
import { CreditNoteApiService } from '@features/sales/invoices/services/api/credit-note-api.service';
import { DebitNoteApiService } from '@features/sales/invoices/services/api/debit-note-api.service';
import { ReturnApiService } from '@features/sales/invoices/services/api/return-api.service';
import { DeleteDialogService } from '@shared/services/delete-dialog.service';
import { PdfViewerService } from '@core/pdf-viewer';
import { InvoiceList } from '@features/sales/invoices/models/interfaces/invoice-list.interface';
import { InvoiceApplicationService } from '@features/sales/invoices/services/application/invoice-application.service';
import { InvoiceApiService } from '@features/sales/invoices/services/api/invoice-api.service';
import { ReceivablesApiService } from '@features/finance/treasury/receivables/services/api/receivables-api.service';
import { LinkedDocument } from '@shared/models/interfaces/linked-document.interface';
import { catchError, of } from 'rxjs';
import {
  InvoiceStatus,
  canAddInvoiceNote,
  canAddInvoiceReturn,
  getInvoiceStatusLabel,
} from '@features/sales/invoices/models/enums/invoice-status.enum';
import {
  PaymentType,
  getPaymentTypeLabel,
} from '@features/sales/invoices/models/enums/payment-type.enum';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { BackButtonComponent } from '@shared/components/ui/back-button/back-button.component';
@Component({
  selector: 'app-invoice-detail-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BackButtonComponent,
    PanelCardComponent,
    TranslatePipe,
    LocalizedDatePipe,
    LocalizedCurrencyPipe,
    LocalizedNumberPipe,
    PermissionDirective,
    ButtonModule,
    PaginatorModule,
    TableModule,
    DetailActionsMenuComponent,
    DetailsCardHeaderComponent,
    DetailsInfoFieldComponent,
    DetailsInfoGridComponent,
    EmptyStateComponent,
    LoadingSpinnerComponent,
    PageHeaderComponent,
    TextBadgeComponent,
    DuplicateInvoiceDialogComponent,
    ConfirmInvoiceDialogComponent,
    CancelInvoiceDialogComponent,
    ConfirmDialogModule,
    NoteFormDialogComponent,
    ReturnFormDialogComponent,
  ],
  templateUrl: './invoice-detail-page.component.html',
})
export class InvoiceDetailPageComponent implements OnInit {
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly invoiceService = inject(InvoiceApplicationService);
  private readonly invoiceApi = inject(InvoiceApiService);
  private readonly receivablesApi = inject(ReceivablesApiService);
  private readonly messageService = inject(MessageService);
  private readonly deletion = inject(DeleteDialogService);
  private readonly pdfViewerService = inject(PdfViewerService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly creditNoteApi = inject(CreditNoteApiService);
  private readonly debitNoteApi = inject(DebitNoteApiService);
  private readonly returnApi = inject(ReturnApiService);
  private readonly authorization = inject(AuthorizationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly invoice = this.invoiceService.currentInvoice;
  readonly loading = this.invoiceService.loading;
  readonly availableCredit = signal<number | null>(null);

  readonly creditNotes = computed(
    () => this.invoice()?.notesList?.filter((n) => n.type === 'CREDIT') ?? [],
  );
  readonly debitNotes = computed(
    () => this.invoice()?.notesList?.filter((n) => n.type === 'DEBIT') ?? [],
  );

  readonly InvoiceStatus = InvoiceStatus;
  readonly CreditNotePermission = CreditNotePermission;
  readonly DebitNotePermission = DebitNotePermission;
  readonly ReturnPermission = ReturnPermission;

  readonly duplicateDialogVisible = signal(false);
  readonly confirmDialogVisible = signal(false);
  readonly cancelDialogVisible = signal(false);
  readonly noteDialogVisible = signal(false);
  readonly returnDialogVisible = signal(false);
  readonly invoiceForDialog = computed(() => this.invoice() as unknown as InvoiceList | null);

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((id) => {
        if (id) this.loadInvoice(id);
      });
  }

  private loadInvoice(id: string): void {
    this.invoiceService.loadById(id).subscribe({
      next: (invoice) => this.loadAvailableCredit(invoice.customerId),
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar la factura. Es posible que no exista.',
          life: 5000,
        });
        this.router.navigate(['/sales/invoices']);
      },
    });
  }

  private loadAvailableCredit(customerId: string): void {
    this.availableCredit.set(null);
    this.receivablesApi
      .getCreditSummary(customerId)
      .pipe(catchError(() => of(null)))
      .subscribe((credit) => this.availableCredit.set(credit?.availableCredit ?? null));
  }

  onDownloadPdf(): void {
    const invoice = this.invoice();
    if (!invoice) return;
    this.pdfViewerService.open({
      url: `/api/reports/invoices/${invoice.id}/pdf`,
      title: `Factura #${invoice.invoiceNumber}`,
      fileName: `factura-${invoice.invoiceNumber}.pdf`,
    });
  }

  onConfirmInvoice(): void {
    this.confirmDialogVisible.set(true);
  }

  onConfirmDialogConfirmed(data: ConfirmInvoiceSubmit): void {
    const invoice = this.invoice();
    if (!invoice) return;
    this.invoiceService.confirm(invoice.id, data).subscribe({
      next: () => {
        this.confirmDialogVisible.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Factura confirmada exitosamente',
          life: 3000,
        });
        this.invoiceService.loadById(invoice.id).subscribe();
      },
      error: (err: { error?: { message?: string } }) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Error al confirmar.',
          life: 5000,
        });
      },
    });
  }

  onConfirmDialogDismissed(): void {
    this.confirmDialogVisible.set(false);
  }

  onCancelInvoice(): void {
    this.cancelDialogVisible.set(true);
  }

  onCancelDialogConfirmed(event: { invoiceId: string; reason: string }): void {
    this.cancelDialogVisible.set(false);
    this.invoiceService.cancel(event.invoiceId, event.reason).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Factura cancelada exitosamente',
          life: 3000,
        });
        this.invoiceService.loadById(event.invoiceId).subscribe();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cancelar la factura. Por favor, intente nuevamente.',
          life: 5000,
        });
      },
    });
  }

  onCancelDialogDismissed(): void {
    this.cancelDialogVisible.set(false);
  }

  onDelete(): void {
    const invoice = this.invoice();
    if (!invoice) return;
    this.deletion.open('invoices', invoice.id, invoice.invoiceNumber, () =>
      this.router.navigate(['/sales/invoices']),
    );
  }

  readonly linkedPageSize = 5;
  readonly linkedOrdersExpanded = signal(false);
  readonly linkedQuotesExpanded = signal(false);
  readonly linkedOrdersPage = signal(0);
  readonly linkedQuotesPage = signal(0);
  readonly linkedOrders = signal<LinkedDocument[]>([]);
  readonly linkedQuotes = signal<LinkedDocument[]>([]);
  readonly linkedOrdersTotal = signal(0);
  readonly linkedQuotesTotal = signal(0);
  readonly linkedOrdersLoading = signal(false);
  readonly linkedQuotesLoading = signal(false);

  toggleLinkedOrders(): void {
    const expanded = !this.linkedOrdersExpanded();
    this.linkedOrdersExpanded.set(expanded);
    if (expanded && this.linkedOrders().length === 0) this.loadLinkedOrders(0);
  }

  toggleLinkedQuotes(): void {
    const expanded = !this.linkedQuotesExpanded();
    this.linkedQuotesExpanded.set(expanded);
    if (expanded && this.linkedQuotes().length === 0) this.loadLinkedQuotes(0);
  }

  onLinkedOrdersPage(event: PaginatorState): void {
    this.loadLinkedOrders(Math.floor((event.first ?? 0) / (event.rows ?? this.linkedPageSize)));
  }

  onLinkedQuotesPage(event: PaginatorState): void {
    this.loadLinkedQuotes(Math.floor((event.first ?? 0) / (event.rows ?? this.linkedPageSize)));
  }

  private loadLinkedOrders(page: number): void {
    const id = this.invoice()?.id;
    if (!id) return;
    this.linkedOrdersPage.set(page);
    this.linkedOrdersLoading.set(true);
    this.invoiceApi
      .getLinkedOrders(id, page, this.linkedPageSize)
      .pipe(catchError(() => of(this.emptyLinkedPage(page))))
      .subscribe((response) => {
        this.linkedOrders.set(response.content ?? []);
        this.linkedOrdersTotal.set(response.totalElements ?? 0);
        this.linkedOrdersLoading.set(false);
      });
  }

  private loadLinkedQuotes(page: number): void {
    const id = this.invoice()?.id;
    if (!id) return;
    this.linkedQuotesPage.set(page);
    this.linkedQuotesLoading.set(true);
    this.invoiceApi
      .getLinkedQuotes(id, page, this.linkedPageSize)
      .pipe(catchError(() => of(this.emptyLinkedPage(page))))
      .subscribe((response) => {
        this.linkedQuotes.set(response.content ?? []);
        this.linkedQuotesTotal.set(response.totalElements ?? 0);
        this.linkedQuotesLoading.set(false);
      });
  }

  private emptyLinkedPage(page: number) {
    return {
      content: [] as LinkedDocument[],
      totalElements: 0,
      totalPages: 0,
      size: this.linkedPageSize,
      number: page,
      first: true,
      last: true,
      empty: true,
    };
  }

  goToOrder(orderId: string | null | undefined): void {
    if (!orderId) return;
    this.router.navigate(['/sales/orders', orderId]);
  }

  goToQuote(quoteId: string | null | undefined): void {
    if (!quoteId) return;
    this.router.navigate(['/sales/quotes', quoteId]);
  }

  onBack(): void {
    this.navigationHistory.back(['/sales/invoices']);
  }

  onEdit(): void {
    const id = this.invoice()?.id;
    if (id) this.router.navigate(['/sales/invoices', id, 'edit']);
  }

  onDuplicate(): void {
    this.duplicateDialogVisible.set(true);
  }

  onDuplicateDialogConfirmed(event: { invoiceId: string; customerId?: string }): void {
    this.duplicateDialogVisible.set(false);
    this.invoiceService.duplicate(event.invoiceId, event.customerId).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Factura duplicada exitosamente',
          life: 3000,
        });
        this.router.navigate(['/sales/invoices']);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al duplicar la factura. Por favor, intente nuevamente.',
          life: 5000,
        });
      },
    });
  }

  onDuplicateDialogDismissed(): void {
    this.duplicateDialogVisible.set(false);
  }

  getStatusLabel(status: InvoiceStatus): string {
    return getInvoiceStatusLabel(status);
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

  getPaymentTypeLabel(paymentType: PaymentType): string {
    return getPaymentTypeLabel(paymentType);
  }

  canManageNotes(status: InvoiceStatus): boolean {
    return canAddInvoiceNote(status);
  }

  canManageReturns(status: InvoiceStatus): boolean {
    return canAddInvoiceReturn(status);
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

  canViewCreditNotes(): boolean {
    return this.authorization.can(CreditNotePermission.VIEW_LIST);
  }

  canViewDebitNotes(): boolean {
    return this.authorization.can(DebitNotePermission.VIEW_LIST);
  }

  canViewReturns(): boolean {
    return this.authorization.can(ReturnPermission.VIEW_LIST);
  }

  canDeleteCreditNote(): boolean {
    return this.authorization.can(CreditNotePermission.DELETE);
  }

  canDeleteDebitNote(): boolean {
    return this.authorization.can(DebitNotePermission.DELETE);
  }

  canDeleteReturn(): boolean {
    return this.authorization.can(ReturnPermission.DELETE);
  }

  openNoteDialog(): void {
    const status = this.invoice()?.status;
    if (!status || !canAddInvoiceNote(status) || !this.canCreateAnyNote()) return;
    this.noteDialogVisible.set(true);
  }

  onNoteDialogConfirmed(): void {
    this.noteDialogVisible.set(false);
    this.reloadInvoice();
  }

  onNoteDialogDismissed(): void {
    this.noteDialogVisible.set(false);
  }

  openReturnDialog(): void {
    const status = this.invoice()?.status;
    if (!status || !canAddInvoiceReturn(status) || !this.canCreateReturn()) return;
    this.returnDialogVisible.set(true);
  }

  onReturnDialogConfirmed(): void {
    this.returnDialogVisible.set(false);
    this.reloadInvoice();
  }

  onReturnDialogDismissed(): void {
    this.returnDialogVisible.set(false);
  }

  deleteCreditNote(noteId: string): void {
    const invoice = this.invoice();
    if (!invoice || !this.canDeleteCreditNote()) return;
    this.confirmDelete('¿Está seguro de que desea eliminar esta nota de crédito?', () =>
      this.creditNoteApi.delete(invoice.id, noteId).subscribe({
        next: () => this.onChildDeleted('Nota de crédito eliminada exitosamente'),
        error: () => this.onChildDeleteError('No se pudo eliminar la nota de crédito.'),
      }),
    );
  }

  deleteDebitNote(noteId: string): void {
    const invoice = this.invoice();
    if (!invoice || !this.canDeleteDebitNote()) return;
    this.confirmDelete('¿Está seguro de que desea eliminar esta nota de débito?', () =>
      this.debitNoteApi.delete(invoice.id, noteId).subscribe({
        next: () => this.onChildDeleted('Nota de débito eliminada exitosamente'),
        error: () => this.onChildDeleteError('No se pudo eliminar la nota de débito.'),
      }),
    );
  }

  deleteReturn(returnId: string): void {
    const invoice = this.invoice();
    if (!invoice || !this.canDeleteReturn()) return;
    this.confirmDelete('¿Está seguro de que desea eliminar esta devolución?', () =>
      this.returnApi.delete(invoice.id, returnId).subscribe({
        next: () => this.onChildDeleted('Devolución eliminada exitosamente'),
        error: () => this.onChildDeleteError('No se pudo eliminar la devolución.'),
      }),
    );
  }

  private confirmDelete(message: string, accept: () => void): void {
    this.confirmationService.confirm({
      message,
      header: 'Confirmar Eliminación',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      accept,
    });
  }

  private onChildDeleted(detail: string): void {
    this.messageService.add({ severity: 'success', summary: 'Éxito', detail, life: 3000 });
    this.reloadInvoice();
  }

  private onChildDeleteError(detail: string): void {
    this.messageService.add({ severity: 'error', summary: 'Error', detail, life: 5000 });
  }

  private reloadInvoice(): void {
    const id = this.invoice()?.id;
    if (id) this.invoiceService.loadById(id).subscribe();
  }
}
