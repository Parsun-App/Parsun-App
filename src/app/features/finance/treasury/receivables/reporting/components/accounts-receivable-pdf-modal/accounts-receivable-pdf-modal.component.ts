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
import { CustomerApiService } from '@features/partners/customers/services/api/customer-api.service';

interface SelectOption {
  value: string | null;
  label: string;
}

import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';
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
    SelectComponent,
    CheckboxModule,
  ],
  templateUrl: './accounts-receivable-pdf-modal.component.html',
})
export class AccountsReceivablePdfModalComponent {
  readonly locale = inject(LanguageService).locale;

  private readonly customerApi = inject(CustomerApiService);

  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<AccountsReceivableFilters>();

  readonly customerId = signal<string | null>(null);
  readonly overdueOnly = signal(false);
  readonly loading = signal(true);

  private readonly loadOnOpen = effect(() => {
    if (this.visible()) this.loadCustomers();
  });

  readonly customerOptions = signal<SelectOption[]>([{ value: null, label: 'Todos los clientes' }]);
  private customersLoaded = false;

  loadCustomers(): void {
    if (this.customersLoaded) {
      this.loading.set(false);
      return;
    }
    this.customersLoaded = true;
    this.loading.set(true);
    this.customerApi.getAll({ size: 1000 }).subscribe({
      next: (response) => {
        this.customerOptions.set([
          { value: null, label: 'Todos los clientes' },
          ...(response.content ?? []).map((c) => ({
            value: c.id,
            label: c.legalName,
          })),
        ]);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onHide(): void {
    this.visibleChange.emit(false);
  }

  generatePdf(): void {
    const filters: AccountsReceivableFilters = {
      customerId: this.customerId() ?? undefined,
      overdueOnly: this.overdueOnly() || undefined,
    };

    this.onGeneratePdf.emit(filters);
    this.visibleChange.emit(false);
  }
}
