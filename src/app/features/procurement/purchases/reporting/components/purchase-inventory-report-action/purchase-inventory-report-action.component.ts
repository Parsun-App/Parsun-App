import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TranslationService } from '@core/i18n/translation.service';
import { finalize } from 'rxjs';
import { PurchaseInventoryReportModalComponent } from '@features/procurement/purchases/reporting/components/purchase-inventory-report-modal/purchase-inventory-report-modal.component';
import {
  PurchaseInventoryReportApiService,
  PurchaseInventoryReportFilters,
} from '@features/procurement/purchases/reporting/services/api/purchase-inventory-report-api.service';
import { FileDownloadHelper } from '@shared/utils/file-download.helper';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { ReportActionService } from '@shared/services/report-action.service';
import { localizedReportFileName } from '@shared/utils/report-file-name.helper';

@Component({
  selector: 'app-purchase-inventory-report-action',
  standalone: true,
  imports: [PurchaseInventoryReportModalComponent],
  templateUrl: './purchase-inventory-report-action.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PurchaseInventoryReportActionComponent {
  private readonly translations = inject(TranslationService);
  readonly reportKey = input.required<string>();
  private readonly api = inject(PurchaseInventoryReportApiService);
  private readonly reports = inject(ReportActionService);
  private readonly viewer = inject(PdfBlobViewerService);

  generatePdf(filters: PurchaseInventoryReportFilters): void {
    const title = this.translations.t('Reporte de inventario de compras');
    this.viewer.showLoading(title);
    this.api
      .getPdf(filters)
      .pipe(finalize(() => this.viewer.loading.set(false)))
      .subscribe({
        next: (blob) => this.viewer.open(blob, title),
        error: () => this.viewer.close(),
      });
  }

  generateExcel(filters: PurchaseInventoryReportFilters): void {
    const title = this.translations.t('Reporte de inventario de compras');
    this.api.getExcel(filters).subscribe({
      next: (blob) =>
        FileDownloadHelper.downloadFromBlob(blob, localizedReportFileName(title, 'xlsx')),
    });
  }

  close(): void {
    this.reports.close();
  }
}
