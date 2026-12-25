import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { PurchaseInventoryReportFilters } from '@features/procurement/purchases/reporting/services/api/purchase-inventory-report-api.service';

import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';

@Component({
  selector: 'app-purchase-inventory-report-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReportPdfModalComponent,
    LoadingSpinnerComponent,
    LookupMultiSelectComponent,
    SelectComponent,
    SearchFieldComponent,
    TranslatePipe,
    PermissionDirective,
    CommonModule,
    FormsModule,
    ButtonModule,
  ],
  templateUrl: './purchase-inventory-report-modal.component.html',
})
export class PurchaseInventoryReportModalComponent {
  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<PurchaseInventoryReportFilters>();
  readonly onGenerateExcel = output<PurchaseInventoryReportFilters>();

  readonly warehouseIds = signal<string[]>([]);
  readonly categoryIds = signal<string[]>([]);
  readonly search = signal('');
  readonly groupBy = signal<'warehouse' | 'product'>('warehouse');
  readonly loading = signal(false);

  readonly groupByOptions = [
    { value: 'warehouse', label: 'Depósito' },
    { value: 'product', label: 'Producto' },
  ];

  onHide(): void {
    this.visibleChange.emit(false);
  }

  generatePdf(): void {
    this.onGeneratePdf.emit(this.buildFilters());
    this.visibleChange.emit(false);
  }

  generateExcel(): void {
    this.onGenerateExcel.emit(this.buildFilters());
    this.visibleChange.emit(false);
  }

  private buildFilters(): PurchaseInventoryReportFilters {
    return {
      warehouseIds: this.warehouseIds().length ? this.warehouseIds() : undefined,
      categoryIds: this.categoryIds().length ? this.categoryIds() : undefined,
      search: this.search().trim() || undefined,
      groupBy: this.groupBy(),
    };
  }
}
