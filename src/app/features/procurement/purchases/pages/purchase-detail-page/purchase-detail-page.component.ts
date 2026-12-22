import {
  LocalizedCurrencyPipe,
  LocalizedDatePipe,
  LocalizedNumberPipe,
} from '@core/i18n/localized-format.pipe';
import { StatusVariant } from '@shared/models/status-variant';
import { purchaseStatusVariant } from '@features/procurement/purchases/models/purchase-status.presentation';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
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
import { catchError, distinctUntilChanged, map, of } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { provideTranslatedConfirmation } from '@core/i18n/translated-feedback.service';
import { DetailActionsMenuComponent } from '@shared/components/details/detail-actions-menu/detail-actions-menu.component';

import { DetailsCardHeaderComponent } from '@shared/components/details/details-card-header/details-card-header.component';
import { DetailsInfoFieldComponent } from '@shared/components/details/details-info-field/details-info-field.component';
import { DetailsInfoGridComponent } from '@shared/components/details/details-info-grid/details-info-grid.component';

import { EmptyStateComponent } from '@shared/components/ui/empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { TextBadgeComponent } from '@shared/components/ui/text-badge/text-badge.component';
import { PurchaseApplicationService } from '@features/procurement/purchases/services/application/purchase-application.service';
import {
  PurchaseStatus,
  getPurchaseStatusLabel,
  isPurchaseCancellable,
  isPurchaseConfirmable,
  isPurchaseEditable,
  isPurchaseFabricable,
  isPurchaseReceivable,
  isPurchaseReturnable,
  isPurchaseSendable,
} from '@features/procurement/purchases/models/enums/purchase-status.enum';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { BackButtonComponent } from '@shared/components/ui/back-button/back-button.component';
import { CodeBadgeComponent } from '@shared/components/ui/code-badge/code-badge.component';
import { CancelDialogService } from '@shared/services/cancel-dialog.service';
import { DeleteDialogService } from '@shared/services/delete-dialog.service';
import { PdfViewerService } from '@core/pdf-viewer';
import { PURCHASE_SUCCESS_MESSAGES } from '@features/procurement/purchases/messages/success-messages';
import {
  ConfirmPurchaseDialogComponent,
  PurchaseConfirmationRequest,
} from '@features/procurement/purchases/components/confirm-purchase-dialog/confirm-purchase-dialog.component';
import { PurchaseReturnFormDialogComponent } from '@features/procurement/purchases/components/purchase-return-form-dialog/purchase-return-form-dialog.component';
import { PurchaseReturnApiService } from '@features/procurement/purchases/services/api/purchase-return-api.service';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { PurchaseReturnPermission } from '@features/procurement/purchases/permissions';
import { PayablesApiService } from '@features/finance/treasury/payables/services/api/payables-api.service';
@Component({
  selector: 'app-purchase-detail-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CodeBadgeComponent,
    BackButtonComponent,
    PanelCardComponent,
    TranslatePipe,
    LocalizedDatePipe,
    LocalizedCurrencyPipe,
    LocalizedNumberPipe,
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
    ConfirmPurchaseDialogComponent,
    PurchaseReturnFormDialogComponent,
    ConfirmDialogModule,
  ],
  providers: [provideTranslatedConfirmation()],
  templateUrl: './purchase-detail-page.component.html',
})
export class PurchaseDetailPageComponent implements OnInit {
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly purchaseService = inject(PurchaseApplicationService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly cancellation = inject(CancelDialogService);
  private readonly deletion = inject(DeleteDialogService);
  private readonly pdfViewerService = inject(PdfViewerService);
  private readonly purchaseReturnApi = inject(PurchaseReturnApiService);
  private readonly authorization = inject(AuthorizationService);
  private readonly payablesApi = inject(PayablesApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly purchase = this.purchaseService.currentPurchase;
  readonly loading = this.purchaseService.loading;
  readonly availableCredit = signal<number | null>(null);

  readonly PurchaseStatus = PurchaseStatus;
  readonly PurchaseReturnPermission = PurchaseReturnPermission;
  readonly confirmDialogVisible = signal(false);
  readonly returnDialogVisible = signal(false);

  readonly canEdit = computed(() => this.isStatus(isPurchaseEditable));
  readonly canFabricate = computed(() => this.isStatus(isPurchaseFabricable));
  readonly canSend = computed(() => this.isStatus(isPurchaseSendable));
  readonly canReceive = computed(() => this.isStatus(isPurchaseReceivable));
  readonly canConfirm = computed(() => this.isStatus(isPurchaseConfirmable));
  readonly canCancel = computed(() => this.isStatus(isPurchaseCancellable));
  readonly canReturn = computed(() => this.isStatus(isPurchaseReturnable));
  readonly canDelete = computed(() => this.isStatus(isPurchaseEditable));

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((id) => {
        if (id) this.loadPurchase(id);
      });
  }

  private loadPurchase(id: string): void {
    this.purchaseService.loadById(id).subscribe({
      next: (purchase) => this.loadSupplierCredit(purchase.supplierId),
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar la compra. Es posible que no exista.',
          life: 5000,
        });
        this.router.navigate(['/procurement/purchases']);
      },
    });
  }

  private loadSupplierCredit(supplierId: string): void {
    this.availableCredit.set(null);
    this.payablesApi
      .getSupplierDebt(supplierId)
      .pipe(catchError(() => of(null)))
      .subscribe((credit) => this.availableCredit.set(credit?.availableCredit ?? null));
  }

  onBack(): void {
    this.navigationHistory.back(['/procurement/purchases']);
  }

  onEdit(): void {
    const id = this.purchase()?.id;
    if (id) this.router.navigate(['/procurement/purchases', id, 'edit']);
  }

  onCancelPurchase(): void {
    const purchase = this.purchase();
    if (!purchase) return;
    this.cancellation.open('purchases', purchase.id, purchase.purchaseNumber, () =>
      this.purchaseService.loadById(purchase.id).subscribe(),
    );
  }

  onDownloadPdf(): void {
    const purchase = this.purchase();
    if (!purchase) return;
    this.pdfViewerService.open({
      url: `/api/reports/purchases/${purchase.id}/pdf`,
      title: `Compra #${purchase.purchaseNumber}`,
      fileName: `compra-${purchase.purchaseNumber}.pdf`,
    });
  }

  onConfirm(): void {
    this.confirmDialogVisible.set(true);
  }

  onFabricate(): void {
    const purchase = this.purchase();
    if (!purchase) return;
    this.confirmTransition(
      '¿Fabricar esta compra?',
      'La compra pasará al estado En fabricación.',
      'Sí, fabricar',
      () => this.runTransition(this.purchaseService.fabricate(purchase.id), 'en fabricación'),
    );
  }

  onSend(): void {
    const purchase = this.purchase();
    if (!purchase) return;
    this.confirmTransition(
      '¿Enviar esta compra?',
      'La compra pasará al estado Enviado por proveedor.',
      'Sí, enviar',
      () => this.runTransition(this.purchaseService.send(purchase.id), 'enviada'),
    );
  }

  onReceive(): void {
    const purchase = this.purchase();
    if (!purchase) return;
    this.confirmTransition(
      '¿Recibir esta compra?',
      'La compra pasará al estado Recibiendo.',
      'Sí, recibir',
      () => this.runTransition(this.purchaseService.receive(purchase.id), 'recibida'),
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

  canCreateReturn(): boolean {
    return this.authorization.can(PurchaseReturnPermission.CREATE);
  }

  canViewReturns(): boolean {
    return this.authorization.can(PurchaseReturnPermission.VIEW_LIST);
  }

  canDeleteReturn(): boolean {
    return this.authorization.can(PurchaseReturnPermission.DELETE);
  }

  onReturn(): void {
    if (this.purchase() && this.canCreateReturn()) this.returnDialogVisible.set(true);
  }

  onReturnDialogConfirmed(): void {
    this.returnDialogVisible.set(false);
    const purchase = this.purchase();
    if (!purchase) return;
    this.purchaseService.loadById(purchase.id).subscribe();
  }

  onReturnDialogDismissed(): void {
    this.returnDialogVisible.set(false);
  }

  returnLineProduct(productId: string): string {
    return (
      this.purchase()?.lines.find((line) => line.productId === productId)?.productName ?? productId
    );
  }

  deleteReturn(returnId: string): void {
    const purchase = this.purchase();
    if (!purchase || !this.canDeleteReturn()) return;
    this.confirmationService.confirm({
      message: '¿Está seguro de que desea eliminar esta devolución de compra?',
      header: 'Confirmar Eliminación',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () =>
        this.purchaseReturnApi.delete(purchase.id, returnId).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Éxito',
              detail: 'Devolución de compra eliminada exitosamente',
              life: 3000,
            });
            this.purchaseService.loadById(purchase.id).subscribe();
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'No se pudo eliminar la devolución de compra.',
              life: 5000,
            });
          },
        }),
    });
  }

  private runTransition(
    operation: ReturnType<PurchaseApplicationService['fabricate']>,
    action: string,
  ): void {
    operation.subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: `Compra ${action} exitosamente`,
          life: 3000,
        });
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo actualizar la compra. Por favor, intente nuevamente.',
          life: 5000,
        });
      },
    });
  }

  private isStatus(predicate: (status: PurchaseStatus) => boolean): boolean {
    const status = this.purchase()?.status;
    return status ? predicate(status) : false;
  }

  onConfirmDialogConfirmed(request: PurchaseConfirmationRequest): void {
    this.confirmDialogVisible.set(false);
    this.purchaseService.confirm(request.id, request.confirmationPassword).subscribe({
      next: () => {
        this.messageService.add(PURCHASE_SUCCESS_MESSAGES.confirmed);
        this.purchaseService.loadById(request.id).subscribe();
      },
      error: () => {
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
  }

  onDelete(): void {
    const purchase = this.purchase();
    if (!purchase) return;
    this.deletion.open('purchases', purchase.id, purchase.purchaseNumber, () =>
      this.router.navigate(['/procurement/purchases']),
    );
  }

  getStatusLabel(status: PurchaseStatus): string {
    return getPurchaseStatusLabel(status);
  }

  getStatusVariant(status: PurchaseStatus): StatusVariant {
    return purchaseStatusVariant(status);
  }
}
