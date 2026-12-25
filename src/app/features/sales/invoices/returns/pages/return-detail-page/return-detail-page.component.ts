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
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { TextBadgeComponent } from '@shared/components/ui/text-badge/text-badge.component';
import { ReturnApplicationService } from '@features/sales/invoices/returns/services/application/return-application.service';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { BackButtonComponent } from '@shared/components/ui/back-button/back-button.component';
import { TranslationService } from '@core/i18n/translation.service';
import { ReturnPdfApiService } from '@features/sales/invoices/reporting/services/api/return-pdf-api.service';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { finalize } from 'rxjs';
import { CancelDocumentDialogComponent } from '@shared/components/ui/cancel-document-dialog/cancel-document-dialog.component';
import { ReturnPermission } from '@features/sales/invoices/permissions';
@Component({
  selector: 'app-return-detail-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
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
    LoadingSpinnerComponent,
    PageHeaderComponent,
    TextBadgeComponent,
    CancelDocumentDialogComponent,
  ],
  templateUrl: './return-detail-page.component.html',
})
export class ReturnDetailPageComponent implements OnInit {
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(ReturnApplicationService);
  private readonly messageService = inject(MessageService);
  private readonly returnPdfApi = inject(ReturnPdfApiService);
  private readonly pdfViewer = inject(PdfBlobViewerService);

  readonly returnDetail = this.service.currentReturn;
  readonly loading = this.service.loading;
  readonly ReturnPermission = ReturnPermission;
  readonly cancelVisible = signal(false);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.service.loadReturnById(id).subscribe({
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Error al cargar la devolución. Es posible que no exista.',
            life: 5000,
          });
          this.router.navigate(['/sales/returns']);
        },
      });
    }
  }

  onBack(): void {
    this.navigationHistory.back(['/sales/returns']);
  }

  openCancel(): void {
    this.cancelVisible.set(true);
  }

  closeCancel(): void {
    this.cancelVisible.set(false);
  }

  cancelMessage(): string {
    const ret = this.returnDetail();
    if (!ret) return '';
    return `¿Estás seguro de que deseas cancelar la devolución "${ret.returnNumber}"? Se revertirán el stock y los totales de la factura.`;
  }

  onCancelConfirmed(event: { reason: string; confirmationPassword: string }): void {
    const ret = this.returnDetail();
    if (!ret) return;
    this.service.cancelReturn(ret.id, event).subscribe({
      next: () => {
        this.closeCancel();
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Devolución cancelada exitosamente',
          life: 3000,
        });
      },
      error: (err: { error?: { message?: string } }) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'No se pudo cancelar la devolución.',
          life: 5000,
        });
      },
    });
  }

  onDownloadPdf(): void {
    const ret = this.returnDetail();
    if (!ret) return;
    const title = `Devolución #${ret.returnNumber}`;
    this.pdfViewer.showLoading(title);
    this.returnPdfApi
      .downloadReturnPdf(ret.id)
      .pipe(finalize(() => this.pdfViewer.loading.set(false)))
      .subscribe({ next: (blob) => this.pdfViewer.open(blob, title) });
  }

  getReturnTypeLabel(type: string): string {
    return type === 'AUTOMATIC' ? 'Automática' : 'Manual';
  }
}
