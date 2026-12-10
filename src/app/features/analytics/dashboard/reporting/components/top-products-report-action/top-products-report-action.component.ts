import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MessageService } from 'primeng/api';
import { finalize } from 'rxjs';
import { TopProductsReportApiService } from '@features/analytics/dashboard/reporting/services/api/top-products-report-api.service';
import { TopProductsReportFilters } from '@features/analytics/dashboard/reporting/models/interfaces/top-products-report-filters.interface';
import { TopProductsReportModalComponent } from '@features/analytics/dashboard/reporting/components/top-products-report-modal/top-products-report-modal.component';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { ReportActionService } from '@shared/services/report-action.service';
import { FileDownloadHelper } from '@shared/utils/file-download.helper';

@Component({
  selector: 'app-top-products-report-action',
  standalone: true,
  imports: [TopProductsReportModalComponent],
  templateUrl: './top-products-report-action.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopProductsReportActionComponent {
  private readonly api = inject(TopProductsReportApiService);
  private readonly reports = inject(ReportActionService);
  private readonly viewer = inject(PdfBlobViewerService);
  private readonly messages = inject(MessageService);

  generatePdf(filters: TopProductsReportFilters): void {
    this.viewer.showLoading('Productos más vendidos');
    this.api
      .downloadPdf(filters)
      .pipe(finalize(() => this.viewer.loading.set(false)))
      .subscribe({
        next: (blob) => this.viewer.open(blob, 'Productos más vendidos'),
        error: (error: unknown) => {
          this.viewer.close();
          this.notifyError(error);
        },
      });
  }

  generateExcel(filters: TopProductsReportFilters): void {
    this.api.downloadExcel(filters).subscribe({
      next: (blob) => FileDownloadHelper.downloadFromBlob(blob, 'productos-mas-vendidos.xlsx'),
      error: (error: unknown) => this.notifyError(error),
    });
  }

  close(): void {
    this.reports.close();
  }

  private notifyError(error: unknown): void {
    const status = (error as { status?: number }).status;
    const detail =
      status === 403
        ? 'No tienes permiso para generar el reporte de productos más vendidos.'
        : status === 400
          ? 'Las fechas ingresadas no son válidas.'
          : 'No se pudo generar el reporte de productos más vendidos. Intente nuevamente.';

    this.messages.add({
      severity: 'error',
      summary: 'Error',
      detail,
      life: 5000,
    });
  }
}
