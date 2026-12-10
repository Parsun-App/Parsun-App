import { LanguageService } from '@core/i18n/language.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  input,
  output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { AccountsReceivableFilters } from '@features/finance/treasury/receivables/reporting/models/interfaces';
import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';
@Component({
  selector: 'app-accounts-receivable-pdf-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReportPdfModalComponent,
    LoadingSpinnerComponent,
    CancelButtonComponent,
    TranslatePipe,
    PermissionDirective,
    CommonModule,
    FormsModule,
    ButtonModule,
    LookupMultiSelectComponent,
    CheckboxModule,
  ],
  templateUrl: './accounts-receivable-pdf-modal.component.html',
})
export class AccountsReceivablePdfModalComponent {
  readonly locale = inject(LanguageService).locale;

  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<AccountsReceivableFilters>();

  readonly customerIds = signal<string[]>([]);
  readonly overdueOnly = signal(false);
  readonly loading = signal(false);

  onHide(): void {
    this.visibleChange.emit(false);
  }

  generatePdf(): void {
    const filters: AccountsReceivableFilters = {
      customerId: this.customerIds()[0] ?? undefined,
      overdueOnly: this.overdueOnly() || undefined,
    };

    this.onGeneratePdf.emit(filters);
    this.visibleChange.emit(false);
  }
}
