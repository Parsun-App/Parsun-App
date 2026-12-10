import { LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StockAllocationButtonComponent } from '@shared/components/stock-allocation-button/stock-allocation-button.component';
import { WarehouseStockEntry } from '@shared/components/warehouse-stock-dialog/warehouse-stock-entry.interface';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { DataTableComponent } from '@shared/components/ui/data-table/data-table.component';

export interface PurchaseReturnAllocationForm {
  warehouseId: string;
  warehouseName: string;
  allocated: number;
}

export interface PurchaseReturnReceivedAllocation {
  warehouseId: string;
  warehouseName: string;
  receivedQuantity: number;
  returnedQuantity: number;
}

export interface PurchaseReturnLineFormData {
  purchaseLineId: string;
  productId: string;
  productName: string;
  productCode: string;
  purchasedQuantity: number;
  returnedQuantity: number;
  pendingQuantity: number;
  quantity: number;
  unitCost: number;
  baseUnit?: string;
  allocations: PurchaseReturnAllocationForm[];
  warehouseAllocations: PurchaseReturnReceivedAllocation[];
}

@Component({
  selector: 'app-purchase-return-lines-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DataTableComponent,
    TranslatePipe,
    LocalizedNumberPipe,
    CommonModule,
    StockAllocationButtonComponent,
  ],
  templateUrl: './purchase-return-lines-table.component.html',
})
export class PurchaseReturnLinesTableComponent {
  private readonly units = inject(CompanyUnitsService);

  readonly returnLines = input.required<PurchaseReturnLineFormData[]>();
  readonly automatic = input<boolean>(false);
  readonly returnLinesChange = output<PurchaseReturnLineFormData[]>();

  readonly totalAmount = computed(() =>
    this.returnLines().reduce((sum, line) => sum + line.quantity * line.unitCost, 0),
  );

  allowsDecimalsFor(line: PurchaseReturnLineFormData): boolean {
    return this.units.allowsDecimals(line.baseUnit);
  }

  allocationEntriesFor(line: PurchaseReturnLineFormData): () => WarehouseStockEntry[] {
    return () =>
      line.warehouseAllocations.map((allocation) => {
        const available = Math.max(0, allocation.receivedQuantity - allocation.returnedQuantity);
        return {
          warehouseId: allocation.warehouseId,
          warehouseCode: '',
          warehouseName: allocation.warehouseName,
          quantity: available,
          reserved: 0,
          available,
          allocated:
            line.allocations.find((item) => item.warehouseId === allocation.warehouseId)
              ?.allocated ?? 0,
          allowsDecimals: this.allowsDecimalsFor(line),
        };
      });
  }

  onAllocationSaved(line: PurchaseReturnLineFormData, entries: WarehouseStockEntry[]): void {
    const allocations: PurchaseReturnAllocationForm[] = [];
    let remaining = line.pendingQuantity;

    for (const entry of entries) {
      if (remaining <= 0) break;
      const warehouse = line.warehouseAllocations.find(
        (item) => item.warehouseId === entry.warehouseId,
      );
      const available = Math.max(
        0,
        (warehouse?.receivedQuantity ?? 0) - (warehouse?.returnedQuantity ?? 0),
      );
      const allocated = Math.min(Math.max(0, entry.allocated ?? 0), available, remaining);
      if (allocated <= 0) continue;
      allocations.push({
        warehouseId: entry.warehouseId,
        warehouseName: entry.warehouseName,
        allocated,
      });
      remaining -= allocated;
    }

    const quantity = line.pendingQuantity - remaining;
    this.returnLinesChange.emit(
      this.returnLines().map((item) =>
        item.purchaseLineId === line.purchaseLineId ? { ...item, quantity, allocations } : item,
      ),
    );
  }
}
