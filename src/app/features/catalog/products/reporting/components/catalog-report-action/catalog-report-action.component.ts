import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TranslationService } from '@core/i18n/translation.service';
import { finalize } from 'rxjs';
import { CommercialCatalogPdfApiService } from '@features/catalog/products/reporting/services/api/commercial-catalog-pdf-api.service';
import { CommercialCatalogPdfModalComponent } from '@features/catalog/products/reporting/components/commercial-catalog-pdf-modal/commercial-catalog-pdf-modal.component';
import { CommercialCatalogPdfFilters } from '@features/catalog/products/reporting/models/interfaces/commercial-catalog-pdf-filters.interface';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { ReportActionService } from '@shared/services/report-action.service';

@Component({
  selector: 'app-catalog-report-action',
  standalone: true,
  imports: [CommercialCatalogPdfModalComponent],
  templateUrl: './catalog-report-action.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogReportActionComponent {
  private readonly translations = inject(TranslationService);
  readonly reportKey = input.required<string>();
  private readonly commercialApi = inject(CommercialCatalogPdfApiService);
  private readonly reports = inject(ReportActionService);
  private readonly viewer = inject(PdfBlobViewerService);

  commercial(filters: CommercialCatalogPdfFilters): void {
    const title = this.translations.t('Reporte de catálogo comercial');
    this.viewer.showLoading(title);
    this.commercialApi
      .downloadPdf(filters)
      .pipe(finalize(() => this.viewer.loading.set(false)))
      .subscribe({ next: (blob) => this.viewer.open(blob, title) });
  }

  close(): void {
    this.reports.close();
  }
}
