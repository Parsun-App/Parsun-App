import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslationService } from '@core/i18n/translation.service';
import { finalize } from 'rxjs';
import { ReturnsReportModalComponent } from '@features/sales/invoices/reporting/components/returns-report-modal/returns-report-modal.component';
import {
  ReturnPdfApiService,
  ReturnsReportFilters,
} from '@features/sales/invoices/reporting/services/api/return-pdf-api.service';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { ReportActionService } from '@shared/services/report-action.service';

@Component({
  selector: 'app-returns-report-action',
  standalone: true,
  imports: [ReturnsReportModalComponent],
  template: `<app-returns-report-modal
    (visibleChange)="close()"
    (onGeneratePdf)="generate($event)"
  />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReturnsReportActionComponent {
  private readonly translations = inject(TranslationService);
  private readonly api = inject(ReturnPdfApiService);
  private readonly reports = inject(ReportActionService);
  private readonly viewer = inject(PdfBlobViewerService);

  generate(filters: ReturnsReportFilters): void {
    const title = this.translations.t('Reporte de Devoluciones');
    this.viewer.showLoading(title);
    this.api
      .downloadReturnsReportPdf(filters)
      .pipe(finalize(() => this.viewer.loading.set(false)))
      .subscribe({ next: (blob) => this.viewer.open(blob, title) });
  }

  close(): void {
    this.reports.close();
  }
}
