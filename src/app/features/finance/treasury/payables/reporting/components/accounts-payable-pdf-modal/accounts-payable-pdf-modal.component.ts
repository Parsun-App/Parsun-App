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
import { AccountsPayableFilters } from '@features/finance/treasury/payables/reporting/models/interfaces';
import { SupplierApiService } from '@features/partners/suppliers/services/api/supplier-api.service';
import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';

interface SelectOption {
  value: string | null;
  label: string;
}

@Component({
  selector: 'app-accounts-payable-pdf-modal',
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
  templateUrl: './accounts-payable-pdf-modal.component.html',
})
export class AccountsPayablePdfModalComponent {
  private readonly supplierApi = inject(SupplierApiService);

  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<AccountsPayableFilters>();

  readonly supplierId = signal<string | null>(null);
  readonly overdueOnly = signal(false);
  readonly loading = signal(true);

  private readonly loadOnOpen = effect(() => {
    if (this.visible()) this.loadSuppliers();
  });

  readonly supplierOptions = signal<SelectOption[]>([
    { value: null, label: 'finance.treasury.payables.allSuppliers' },
  ]);
  private suppliersLoaded = false;

  loadSuppliers(): void {
    if (this.suppliersLoaded) {
      this.loading.set(false);
      return;
    }
    this.suppliersLoaded = true;
    this.loading.set(true);
    this.supplierApi.getAll({ size: 1000 }).subscribe({
      next: (response) => {
        this.supplierOptions.set([
          { value: null, label: 'finance.treasury.payables.allSuppliers' },
          ...(response.content ?? []).map((supplier) => ({
            value: supplier.id,
            label: supplier.legalName,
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
    const filters: AccountsPayableFilters = {
      supplierId: this.supplierId() ?? undefined,
      overdueOnly: this.overdueOnly() || undefined,
    };

    this.onGeneratePdf.emit(filters);
    this.visibleChange.emit(false);
  }
}
