import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import { Component, ChangeDetectionStrategy, signal, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { StockPdfFilters } from '@features/inventory/warehouses/reporting/models/interfaces/stock-pdf-filters.interface';

import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';
@Component({
  selector: 'app-stock-pdf-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReportPdfModalComponent,
    LoadingSpinnerComponent,
    LookupMultiSelectComponent,
    SelectComponent,
    TranslatePipe,
    PermissionDirective,
    CommonModule,
    FormsModule,
    ButtonModule,
    ProgressSpinnerModule,
  ],
  templateUrl: './stock-pdf-modal.component.html',
})
export class StockPdfModalComponent {
  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<StockPdfFilters>();
  readonly onGenerateExcel = output<StockPdfFilters>();

  readonly warehouseIds = signal<string[]>([]);
  readonly categoryIds = signal<string[]>([]);
  readonly withStock = signal<boolean | null>(null);
  readonly lowStock = signal<boolean | null>(null);
  readonly groupBy = signal<'warehouse' | 'product'>('warehouse');
  readonly loading = signal(false);

  readonly withStockOptions = [
    { value: null, label: 'Todos' },
    { value: true, label: 'Con Stock' },
    { value: false, label: 'Sin Stock' },
  ];

  readonly lowStockOptions = [
    { value: null, label: 'Todos' },
    { value: true, label: 'Stock Bajo' },
  ];

  readonly groupByOptions = [
    { value: 'warehouse', label: 'Depósito' },
    { value: 'product', label: 'Producto' },
  ];

  private buildFilters(): StockPdfFilters {
    return {
      warehouseIds: this.warehouseIds().length ? this.warehouseIds() : undefined,
      categoryIds: this.categoryIds().length ? this.categoryIds() : undefined,
      withStock: this.withStock() ?? undefined,
      lowStock: this.lowStock() ?? undefined,
      groupBy: this.groupBy(),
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
