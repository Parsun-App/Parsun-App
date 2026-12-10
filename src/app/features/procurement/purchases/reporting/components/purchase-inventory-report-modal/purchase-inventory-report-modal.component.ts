import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PurchaseInventoryReportFilters } from '@features/procurement/purchases/reporting/services/api/purchase-inventory-report-api.service';

import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';

@Component({
  selector: 'app-purchase-inventory-report-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReportPdfModalComponent,
    LoadingSpinnerComponent,
    LookupMultiSelectComponent,
    TranslatePipe,
    PermissionDirective,
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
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
  readonly loading = signal(false);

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
    };
  }
}
