import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { LanguageService } from '@core/i18n/language.service';
import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';
import { ReturnsReportFilters } from '@features/sales/invoices/reporting/services/api/return-pdf-api.service';

@Component({
  selector: 'app-returns-report-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    ButtonModule,
    CancelButtonComponent,
    ReportPdfModalComponent,
    DateInputComponent,
    SelectComponent,
  ],
  templateUrl: './returns-report-modal.component.html',
})
export class ReturnsReportModalComponent {
  readonly locale = inject(LanguageService).locale;
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<ReturnsReportFilters>();
  readonly dateFrom = signal<Date | null>(null);
  readonly dateTo = signal<Date | null>(null);
  readonly returnType = signal<string | null>(null);
  readonly returnTypeOptions = [
    { label: 'Todos', value: null },
    { label: 'Automática', value: 'AUTOMATIC' },
    { label: 'Manual', value: 'MANUAL' },
  ];

  onHide(): void {
    this.visibleChange.emit(false);
  }

  generatePdf(): void {
    this.onGeneratePdf.emit({
      dateFrom: this.dateFrom() ? this.formatDate(this.dateFrom()!) : undefined,
      dateTo: this.dateTo() ? this.formatDate(this.dateTo()!) : undefined,
      returnType: this.returnType() ?? undefined,
    });
    this.visibleChange.emit(false);
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
