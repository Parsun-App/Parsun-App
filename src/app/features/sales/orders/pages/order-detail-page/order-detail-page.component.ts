import {
  LocalizedCurrencyPipe,
  LocalizedDatePipe,
  LocalizedNumberPipe,
} from '@core/i18n/localized-format.pipe';
import { StatusVariant } from '@shared/models/status-variant';
import { orderStatusVariant } from '@features/sales/orders/models/order-status.presentation';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { MessageService } from 'primeng/api';
import { DetailActionsMenuComponent } from '@shared/components/details/detail-actions-menu/detail-actions-menu.component';

import { DetailsCardHeaderComponent } from '@shared/components/details/details-card-header/details-card-header.component';
import { DetailsInfoFieldComponent } from '@shared/components/details/details-info-field/details-info-field.component';
import { DetailsInfoGridComponent } from '@shared/components/details/details-info-grid/details-info-grid.component';

import { EmptyStateComponent } from '@shared/components/ui/empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { TextBadgeComponent } from '@shared/components/ui/text-badge/text-badge.component';
import { StatusBadgeComponent } from '@shared/components/ui/status-badge/status-badge.component';
import { OrderApplicationService } from '@features/sales/orders/services/application/order-application.service';
import { OrderApiService } from '@features/sales/orders/services/api/order-api.service';
import { ReceivablesApiService } from '@features/finance/treasury/receivables/services/api/receivables-api.service';
import { LinkedDocument } from '@shared/models/interfaces/linked-document.interface';
import { catchError, distinctUntilChanged, map, of } from 'rxjs';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import {
  OrderStatus,
  getOrderStatusLabel,
} from '@features/sales/orders/models/enums/order-status.enum';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { BackButtonComponent } from '@shared/components/ui/back-button/back-button.component';
import { CodeBadgeComponent } from '@shared/components/ui/code-badge/code-badge.component';
import { ConfirmOrderDialogComponent } from '@features/sales/orders/components/confirm-order-dialog/confirm-order-dialog.component';
import { CancelOrderDialogComponent } from '@features/sales/orders/components/cancel-order-dialog/cancel-order-dialog.component';
import { ConvertToInvoiceDialogComponent } from '@features/sales/orders/components/convert-to-invoice-dialog/convert-to-invoice-dialog.component';
import { DeleteDialogService } from '@shared/services/delete-dialog.service';
import { ActionDialogService } from '@shared/services/action-dialog.service';
import { PdfViewerService } from '@core/pdf-viewer';
import { ConvertToInvoiceRequest } from '@features/sales/orders/services/api/order-api.service';
import { OrderList } from '@features/sales/orders/models/interfaces/order-list.interface';
@Component({
  selector: 'app-order-detail-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CodeBadgeComponent,
    PaginatorModule,
    BackButtonComponent,
    PanelCardComponent,
    TranslatePipe,
    LocalizedDatePipe,
    LocalizedNumberPipe,
    LocalizedCurrencyPipe,
    PermissionDirective,
    ButtonModule,
    TableModule,
    DetailActionsMenuComponent,
    DetailsCardHeaderComponent,
    DetailsInfoFieldComponent,
    DetailsInfoGridComponent,
    EmptyStateComponent,
    LoadingSpinnerComponent,
    PageHeaderComponent,
    TextBadgeComponent,
    StatusBadgeComponent,
    ConfirmOrderDialogComponent,
    CancelOrderDialogComponent,
    ConvertToInvoiceDialogComponent,
  ],
  templateUrl: './order-detail-page.component.html',
})
export class OrderDetailPageComponent implements OnInit {
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly orderService = inject(OrderApplicationService);
  private readonly orderApi = inject(OrderApiService);
  private readonly receivablesApi = inject(ReceivablesApiService);
  private readonly messageService = inject(MessageService);
  private readonly deletion = inject(DeleteDialogService);
  private readonly actionDialogs = inject(ActionDialogService);
  private readonly pdfViewerService = inject(PdfViewerService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    effect(() => {
      const completion = this.actionDialogs.completion();
      if (completion?.resource !== 'orders') return;
      untracked(() => this.orderService.loadById(completion.recordId).subscribe());
    });
  }

  readonly order = this.orderService.currentOrder;
  readonly loading = this.orderService.loading;
  readonly availableCredit = signal<number | null>(null);

  readonly stockAssigned = computed(() => {
    const order = this.order();
    return (
      !!order &&
      order.items.length > 0 &&
      order.items.every((item) => {
        const total = item.warehouseAllocations.reduce(
          (sum, allocation) => sum + allocation.allocated,
          0,
        );
        return item.warehouseAllocations.length > 0 && Math.abs(total - item.quantity) < 0.000001;
      })
    );
  });

  readonly OrderStatus = OrderStatus;
  readonly confirmDialogVisible = signal(false);
  readonly cancelDialogVisible = signal(false);
  readonly invoiceDialogVisible = signal(false);
  readonly orderForDialog = computed(() => this.order() as unknown as OrderList | null);

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((id) => {
        if (id) this.loadOrder(id);
      });
  }

  private loadOrder(id: string): void {
    this.orderService.loadById(id).subscribe({
      next: (order) => this.loadAvailableCredit(order.customerId),
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar el pedido. Es posible que no exista.',
          life: 5000,
        });
        this.router.navigate(['/sales/orders']);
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
    const order = this.order();
    if (!order) return;
    this.pdfViewerService.open({
      url: `/api/reports/orders/${order.id}/pdf`,
      title: `Pedido #${order.orderNumber}`,
      fileName: `pedido-${order.orderNumber}.pdf`,
    });
  }

  onConfirm(): void {
    this.confirmDialogVisible.set(true);
  }

  onConfirmDialogConfirmed(orderId: string): void {
    this.confirmDialogVisible.set(false);
    this.orderService.confirm(orderId).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Pedido confirmado exitosamente',
          life: 3000,
        });
        this.orderService.loadById(orderId).subscribe();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al confirmar el pedido. Por favor, intente nuevamente.',
          life: 5000,
        });
      },
    });
  }

  onConfirmDialogDismissed(): void {
    this.confirmDialogVisible.set(false);
  }

  onCancelOrder(): void {
    this.cancelDialogVisible.set(true);
  }

  onCancelDialogConfirmed(event: { orderId: string; reason: string }): void {
    this.cancelDialogVisible.set(false);
    this.orderService.cancel(event.orderId, event.reason).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Pedido cancelado exitosamente',
          life: 3000,
        });
        this.orderService.loadById(event.orderId).subscribe();
      },
      error: () => {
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
  }

  onConvertToInvoice(): void {
    this.invoiceDialogVisible.set(true);
  }

  onInvoiceDialogConfirmed(request: ConvertToInvoiceRequest): void {
    const order = this.order();
    if (!order) return;
    this.invoiceDialogVisible.set(false);
    this.orderService.convertToInvoice(order.id, request).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Pedido convertido a factura exitosamente',
          life: 3000,
        });
        this.orderService.loadById(order.id).subscribe();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al convertir el pedido a factura. Por favor, intente nuevamente.',
          life: 5000,
        });
      },
    });
  }

  onInvoiceDialogDismissed(): void {
    this.invoiceDialogVisible.set(false);
  }

  onDelete(): void {
    const order = this.order();
    if (!order) return;
    this.deletion.open('orders', order.id, order.orderNumber, () =>
      this.router.navigate(['/sales/orders']),
    );
  }

  readonly linkedPageSize = 5;
  readonly linkedQuotesExpanded = signal(false);
  readonly linkedInvoicesExpanded = signal(false);
  readonly linkedQuotesPage = signal(0);
  readonly linkedInvoicesPage = signal(0);
  readonly linkedQuotes = signal<LinkedDocument[]>([]);
  readonly linkedInvoices = signal<LinkedDocument[]>([]);
  readonly linkedQuotesTotal = signal(0);
  readonly linkedInvoicesTotal = signal(0);
  readonly linkedQuotesLoading = signal(false);
  readonly linkedInvoicesLoading = signal(false);

  toggleLinkedQuotes(): void {
    const expanded = !this.linkedQuotesExpanded();
    this.linkedQuotesExpanded.set(expanded);
    if (expanded && this.linkedQuotes().length === 0) this.loadLinkedQuotes(0);
  }

  toggleLinkedInvoices(): void {
    const expanded = !this.linkedInvoicesExpanded();
    this.linkedInvoicesExpanded.set(expanded);
    if (expanded && this.linkedInvoices().length === 0) this.loadLinkedInvoices(0);
  }

  onLinkedQuotesPage(event: PaginatorState): void {
    this.loadLinkedQuotes(Math.floor((event.first ?? 0) / (event.rows ?? this.linkedPageSize)));
  }

  onLinkedInvoicesPage(event: PaginatorState): void {
    this.loadLinkedInvoices(Math.floor((event.first ?? 0) / (event.rows ?? this.linkedPageSize)));
  }

  private loadLinkedQuotes(page: number): void {
    const id = this.order()?.id;
    if (!id) return;
    this.linkedQuotesPage.set(page);
    this.linkedQuotesLoading.set(true);
    this.orderApi
      .getLinkedQuotes(id, page, this.linkedPageSize)
      .pipe(catchError(() => of(this.emptyLinkedPage(page))))
      .subscribe((response) => {
        this.linkedQuotes.set(response.content ?? []);
        this.linkedQuotesTotal.set(response.totalElements ?? 0);
        this.linkedQuotesLoading.set(false);
      });
  }

  private loadLinkedInvoices(page: number): void {
    const id = this.order()?.id;
    if (!id) return;
    this.linkedInvoicesPage.set(page);
    this.linkedInvoicesLoading.set(true);
    this.orderApi
      .getLinkedInvoices(id, page, this.linkedPageSize)
      .pipe(catchError(() => of(this.emptyLinkedPage(page))))
      .subscribe((response) => {
        this.linkedInvoices.set(response.content ?? []);
        this.linkedInvoicesTotal.set(response.totalElements ?? 0);
        this.linkedInvoicesLoading.set(false);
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

  goToQuote(quoteId: string): void {
    this.router.navigate(['/sales/quotes', quoteId]);
  }

  goToInvoice(invoiceId: string | null | undefined): void {
    if (!invoiceId) return;
    this.router.navigate(['/sales/invoices', invoiceId]);
  }

  onBack(): void {
    this.navigationHistory.back(['/sales/orders']);
  }

  onAssignStock(): void {
    const id = this.order()?.id;
    if (!id) return;
    this.actionDialogs.open('orders', 'Asignar stock', id);
  }

  onEdit(): void {
    const id = this.order()?.id;
    if (id) this.router.navigate(['/sales/orders', id, 'edit']);
  }

  getStatusLabel(status: OrderStatus): string {
    return getOrderStatusLabel(status);
  }

  getStatusVariant(status: OrderStatus): StatusVariant {
    return orderStatusVariant(status);
  }
}
