import { LocalizedDatePipe, LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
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
import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { BackButtonComponent } from '@shared/components/ui/back-button/back-button.component';
import { CodeBadgeComponent } from '@shared/components/ui/code-badge/code-badge.component';
import { PurchaseReturnPdfApiService } from '@features/procurement/purchases/reporting/services/api/purchase-return-pdf-api.service';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { finalize } from 'rxjs';
import { CancelDocumentDialogComponent } from '@shared/components/ui/cancel-document-dialog/cancel-document-dialog.component';
import { PurchaseReturnPermission } from '@features/procurement/purchases/permissions';
import { PurchaseReturnApplicationService } from '@features/procurement/purchase-returns/services/application/purchase-return-application.service';
import {
  PURCHASE_RETURN_TYPE_LABELS,
  PurchaseReturnType,
} from '@features/procurement/purchase-returns/models';

@Component({
  selector: 'app-purchase-return-detail-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CodeBadgeComponent,
    BackButtonComponent,
    PanelCardComponent,
    TranslatePipe,
    LocalizedDatePipe,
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
    CancelDocumentDialogComponent,
  ],
  templateUrl: './purchase-return-detail-page.component.html',
})
export class PurchaseReturnDetailPageComponent implements OnInit {
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(PurchaseReturnApplicationService);
  private readonly messageService = inject(MessageService);
  private readonly returnPdfApi = inject(PurchaseReturnPdfApiService);
  private readonly pdfViewer = inject(PdfBlobViewerService);

  readonly purchaseReturn = this.service.currentReturn;
  readonly loading = this.service.loading;
  readonly PurchaseReturnPermission = PurchaseReturnPermission;
  readonly cancelVisible = signal(false);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.service.loadById(id).subscribe({
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Error al cargar la devolución de compra. Es posible que no exista.',
            life: 5000,
          });
          this.router.navigate(['/procurement/purchase-returns']);
        },
      });
    }
  }

  onBack(): void {
    this.navigationHistory.back(['/procurement/purchase-returns']);
  }

  openCancel(): void {
    this.cancelVisible.set(true);
  }

  closeCancel(): void {
    this.cancelVisible.set(false);
  }

  cancelMessage(): string {
    const purchaseReturn = this.purchaseReturn();
    if (!purchaseReturn) return '';
    return `¿Estás seguro de que deseas cancelar la devolución "${purchaseReturn.returnNumber}"? Se restaurará el stock y se revertirán los totales.`;
  }

  onCancelConfirmed(event: { reason: string; confirmationPassword: string }): void {
    const purchaseReturn = this.purchaseReturn();
    if (!purchaseReturn) return;
    this.service.cancel(purchaseReturn.id, event).subscribe({
      next: () => {
        this.closeCancel();
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Devolución de compra cancelada exitosamente',
          life: 3000,
        });
      },
      error: (err: { error?: { message?: string } }) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'No se pudo cancelar la devolución de compra.',
          life: 5000,
        });
      },
    });
  }

  onDownloadPdf(): void {
    const ret = this.purchaseReturn();
    if (!ret) return;
    const title = `Devolución de Compra #${ret.returnNumber}`;
    this.pdfViewer.showLoading(title);
    this.returnPdfApi
      .downloadPurchaseReturnPdf(ret.id)
      .pipe(finalize(() => this.pdfViewer.loading.set(false)))
      .subscribe({ next: (blob) => this.pdfViewer.open(blob, title) });
  }

  getReturnTypeLabel(type: PurchaseReturnType): string {
    return PURCHASE_RETURN_TYPE_LABELS[type] ?? type;
  }
}
