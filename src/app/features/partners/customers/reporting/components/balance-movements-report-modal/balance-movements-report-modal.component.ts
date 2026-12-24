import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import { BalanceMovementsReportFilters } from '@features/partners/customers/reporting/models';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';
import { MultiSelectComponent } from '@shared/components/ui/selection/multi-select/multi-select.component';

@Component({
  selector: 'app-balance-movements-report-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    TranslateOptionsPipe,
    FormsModule,
    ButtonModule,
    InputNumberModule,
    InputTextModule,
    PermissionDirective,
    ReportPdfModalComponent,
    DateInputComponent,
    LookupMultiSelectComponent,
    MultiSelectComponent,
  ],
  templateUrl: './balance-movements-report-modal.component.html',
})
export class BalanceMovementsReportModalComponent {
  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<BalanceMovementsReportFilters>();
  readonly onGenerateExcel = output<BalanceMovementsReportFilters>();

  private readonly today = new Date();

  readonly customerIds = signal<string[]>([]);
  readonly dateFrom = signal<Date | null>(null);
  readonly dateTo = signal<Date | null>(null);
  readonly types = signal<string[]>([]);
  readonly number = signal('');
  readonly reference = signal('');
  readonly amount = signal<number | null>(null);
  readonly typeOptions = [
    { label: 'partners.customers.advancePayment', value: 'ADVANCED' },
    { label: 'partners.customers.return', value: 'RETURNS' },
    { label: 'partners.customers.payment', value: 'PAYMENTS' },
    { label: 'partners.customers.invoice', value: 'INVOICES' },
    { label: 'partners.customers.refund', value: 'REFUND' },
    { label: 'partners.customers.creditNote', value: 'CREDIT_NOTE' },
    { label: 'partners.customers.debitNote', value: 'DEBIT_NOTE' },
    { label: 'partners.customers.addedBalance', value: 'MANUAL' },
  ];

  get maxDate(): Date {
    return this.today;
  }

  private buildFilters(): BalanceMovementsReportFilters {
    const amount = this.amount();
    return {
      ...(this.customerIds()[0] ? { customerId: this.customerIds()[0] } : {}),
      ...(this.dateFrom() ? { dateFrom: formatDate(this.dateFrom()!) } : {}),
      ...(this.dateTo() ? { dateTo: formatDate(this.dateTo()!) } : {}),
      ...(this.types().length ? { types: this.types() } : {}),
      ...(this.number().trim() ? { number: this.number().trim() } : {}),
      ...(this.reference().trim() ? { reference: this.reference().trim() } : {}),
      ...(amount !== null ? { amount } : {}),
    };
  }

  generatePdf(): void {
    this.onGeneratePdf.emit(this.buildFilters());
    this.visibleChange.emit(false);
  }

  generateExcel(): void {
    this.onGenerateExcel.emit(this.buildFilters());
  }
}

function formatDate(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
