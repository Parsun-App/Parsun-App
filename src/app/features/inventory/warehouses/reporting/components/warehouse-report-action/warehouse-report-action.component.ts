import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TranslationService } from '@core/i18n/translation.service';
import { finalize } from 'rxjs';
import { StockPdfModalComponent } from '@features/inventory/warehouses/reporting/components/stock-pdf-modal/stock-pdf-modal.component';
import { MovementsPdfModalComponent } from '@features/inventory/warehouses/reporting/components/movements-pdf-modal/movements-pdf-modal.component';
import { StockPdfApiService } from '@features/inventory/warehouses/reporting/services/api/stock-pdf-api.service';
import { StockExcelApiService } from '@features/inventory/warehouses/reporting/services/api/stock-excel-api.service';
import { MovementsPdfApiService } from '@features/inventory/warehouses/reporting/services/api/movements-pdf-api.service';
import { MovementsExcelApiService } from '@features/inventory/warehouses/reporting/services/api/movements-excel-api.service';
import { StockPdfFilters } from '@features/inventory/warehouses/reporting/models/interfaces/stock-pdf-filters.interface';
import { MovementsPdfFilters } from '@features/inventory/warehouses/reporting/models/interfaces/movements-pdf-filters.interface';
import { FileDownloadHelper } from '@shared/utils/file-download.helper';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { ReportActionService } from '@shared/services/report-action.service';
import { localizedReportFileName } from '@shared/utils/report-file-name.helper';

@Component({
  selector: 'app-warehouse-report-action',
  standalone: true,
  imports: [StockPdfModalComponent, MovementsPdfModalComponent],
  templateUrl: './warehouse-report-action.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WarehouseReportActionComponent {
  private readonly translations = inject(TranslationService);
  readonly reportKey = input.required<string>();
  private readonly stockPdfApi = inject(StockPdfApiService);
  private readonly stockExcelApi = inject(StockExcelApiService);
  private readonly movementsPdfApi = inject(MovementsPdfApiService);
  private readonly movementsExcelApi = inject(MovementsExcelApiService);
  private readonly reports = inject(ReportActionService);
  private readonly viewer = inject(PdfBlobViewerService);

  stockPdf(filters: StockPdfFilters): void {
    const title = this.translations.t('Reporte de inventario de depósitos');
    this.viewer.showLoading(title);
    this.stockPdfApi
      .getPdf(filters)
      .pipe(finalize(() => this.viewer.loading.set(false)))
      .subscribe({ next: (blob) => this.viewer.open(blob, title) });
  }

  stockExcel(filters: StockPdfFilters): void {
    const title = this.translations.t('Reporte de inventario de depósitos');
    this.stockExcelApi.getExcel(filters).subscribe({
      next: (blob) =>
        FileDownloadHelper.downloadFromBlob(blob, localizedReportFileName(title, 'xlsx')),
    });
  }

  movementsPdf(filters: MovementsPdfFilters): void {
    const title = this.translations.t('Reporte de movimientos de inventario');
    this.viewer.showLoading(title);
    this.movementsPdfApi
      .getPdf(filters)
      .pipe(finalize(() => this.viewer.loading.set(false)))
      .subscribe({
        next: (blob) => this.viewer.open(blob, title),
      });
  }

  movementsExcel(filters: MovementsPdfFilters): void {
    const title = this.translations.t('Reporte de movimientos de inventario');
    this.movementsExcelApi.getExcel(filters).subscribe({
      next: (blob) =>
        FileDownloadHelper.downloadFromBlob(blob, localizedReportFileName(title, 'xlsx')),
    });
  }

  close(): void {
    this.reports.close();
  }
}
