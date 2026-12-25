import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslationService } from '@core/i18n/translation.service';
import { finalize } from 'rxjs';
import { PurchaseReturnsReportModalComponent } from '@features/procurement/purchases/reporting/components/purchase-returns-report-modal/purchase-returns-report-modal.component';
import {
  PurchaseReturnPdfApiService,
  PurchaseReturnsReportFilters,
} from '@features/procurement/purchases/reporting/services/api/purchase-return-pdf-api.service';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { ReportActionService } from '@shared/services/report-action.service';

@Component({
  selector: 'app-purchase-returns-report-action',
  standalone: true,
  imports: [PurchaseReturnsReportModalComponent],
  template: `<app-purchase-returns-report-modal
    (visibleChange)="close()"
    (onGeneratePdf)="generate($event)"
  />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PurchaseReturnsReportActionComponent {
  private readonly translations = inject(TranslationService);
  private readonly api = inject(PurchaseReturnPdfApiService);
  private readonly reports = inject(ReportActionService);
  private readonly viewer = inject(PdfBlobViewerService);

  generate(filters: PurchaseReturnsReportFilters): void {
    const title = this.translations.t('Reporte de Devoluciones de Compra');
    this.viewer.showLoading(title);
    this.api
      .downloadPurchaseReturnsReportPdf(filters)
      .pipe(finalize(() => this.viewer.loading.set(false)))
      .subscribe({ next: (blob) => this.viewer.open(blob, title) });
  }

  close(): void {
    this.reports.close();
  }
}
