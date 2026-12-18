import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslationService } from '@core/i18n/translation.service';
import { finalize } from 'rxjs';
import { InvoicePdfModalComponent } from '@features/sales/invoices/reporting/components/invoice-pdf-modal/invoice-pdf-modal.component';
import {
  InvoicePdfApiService,
  InvoicesPdfFilters,
} from '@features/sales/invoices/reporting/services/api/invoice-pdf-api.service';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { ReportActionService } from '@shared/services/report-action.service';

@Component({
  selector: 'app-invoice-report-action',
  standalone: true,
  imports: [InvoicePdfModalComponent],
  templateUrl: './invoice-report-action.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceReportActionComponent {
  private readonly translations = inject(TranslationService);
  private readonly api = inject(InvoicePdfApiService);
  private readonly reports = inject(ReportActionService);
  private readonly viewer = inject(PdfBlobViewerService);

  generate(filters: InvoicesPdfFilters): void {
    const title = this.translations.t('Reporte de Facturas');
    this.viewer.showLoading(title);
    this.api
      .downloadInvoicesReportPdf(filters)
      .pipe(finalize(() => this.viewer.loading.set(false)))
      .subscribe({ next: (blob) => this.viewer.open(blob, title) });
  }

  close(): void {
    this.reports.close();
  }
}
