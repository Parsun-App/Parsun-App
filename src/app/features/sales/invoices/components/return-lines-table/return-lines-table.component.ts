import { LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  computed,
  signal,
  OnInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { InvoiceLineDetail } from '@features/sales/invoices/models/interfaces/invoice-details.interface';
import { WarehouseStockEntry } from '@shared/components/warehouse-stock-dialog/warehouse-stock-entry.interface';
import { WarehouseApiService } from '@features/inventory/warehouses/services/api/warehouse-api.service';
import { StockAllocationButtonComponent } from '@shared/components/stock-allocation-button/stock-allocation-button.component';
import { SingleWarehouseContext } from '@features/inventory/warehouses/models/interfaces/single-warehouse.interface';
import { CompanyUnitsService } from '@core/units/company-units.service';

export interface WarehouseAlloc {
  warehouseId: string;
  allocated: number;
}

export const hasFractionalQuantity = (...quantities: (number | undefined)[]): boolean =>
  quantities.some((quantity) => quantity != null && !Number.isInteger(quantity));

export interface ReturnLineFormData {
  invoiceLineId: string;
  productId: string;
  productName: string;
  quantity: number;
  warehouseId: string;
  unitPrice: number;
  warehouseAllocations: WarehouseAlloc[];
  baseUnit?: string;
}

import { DataTableComponent } from '@shared/components/ui/data-table/data-table.component';

@Component({
  selector: 'app-return-lines-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DataTableComponent,
    TranslatePipe,
    LocalizedNumberPipe,
    CommonModule,
    ButtonModule,
    TooltipModule,
    StockAllocationButtonComponent,
  ],
  templateUrl: './return-lines-table.component.html',
})
export class ReturnLinesTableComponent implements OnInit {
  private readonly warehouseApi = inject(WarehouseApiService);
  private readonly units = inject(CompanyUnitsService);

  readonly allWarehouses = signal<{ id: string; code: string; name: string }[]>([]);

  ngOnInit(): void {
    this.warehouseApi.getAllSimple().subscribe({
      next: (whs) => this.allWarehouses.set(whs.map((w) => ({ id: w.id, code: '', name: w.name }))),
    });
  }

  readonly invoiceLines = input.required<InvoiceLineDetail[]>();
  readonly returnLines = input.required<ReturnLineFormData[]>();
  readonly singleWarehouse = input<SingleWarehouseContext | null>(null);
  readonly returnLinesChange = output<ReturnLineFormData[]>();

  readonly totalAmount = computed(() =>
    this.returnLines().reduce((sum, l) => sum + l.quantity * l.unitPrice, 0),
  );

  allowsDecimalsFor(index: number): boolean {
    const line = this.returnLines()[index];
    const invoiceLine = this.invoiceLines()[index];
    if (
      hasFractionalQuantity(invoiceLine?.quantity, invoiceLine?.returnedQuantity, line?.quantity)
    ) {
      return true;
    }
    const baseUnit = line?.baseUnit ?? invoiceLine?.baseUnit;
    if (baseUnit) return this.units.allowsDecimals(baseUnit);
    return false;
  }

  allocationEntriesFor(itemIdx: number): () => WarehouseStockEntry[] {
    return () => {
      const line = this.invoiceLines()[itemIdx];
      if (!line) return [];

      const maxQty = Math.max(0, line.quantity - line.returnedQuantity);
      const existingAllocs = this.returnLines()[itemIdx]?.warehouseAllocations ?? [];
      const allocMap = new Map(existingAllocs.map((a) => [a.warehouseId, a.allocated]));

      return this.allWarehouses().map((warehouse) => ({
        warehouseId: warehouse.id,
        warehouseCode: warehouse.code,
        warehouseName: warehouse.name,
        quantity: maxQty,
        reserved: 0,
        available: maxQty,
        allocated: allocMap.get(warehouse.id) ?? 0,
        allowsDecimals: this.allowsDecimalsFor(itemIdx),
      }));
    };
  }

  getMaxQuantity(lineIndex: number): number {
    const line = this.invoiceLines()[lineIndex];
    if (!line) return 0;
    return Math.max(0, line.quantity - line.returnedQuantity);
  }

  onAllocationSaved(itemIdx: number, entries: WarehouseStockEntry[]): void {
    const maxQty = this.getMaxQuantity(itemIdx);
    const allocations: WarehouseAlloc[] = [];
    let remaining = maxQty;

    for (const entry of entries) {
      if (remaining <= 0) break;
      const allocated = Math.min(Math.max(0, entry.allocated ?? 0), remaining);
      if (allocated <= 0) continue;
      allocations.push({ warehouseId: entry.warehouseId, allocated });
      remaining -= allocated;
    }

    const finalQty = maxQty - remaining;
    const firstAllocation = allocations[0];
    const lines = [...this.returnLines()];
    lines[itemIdx] = {
      ...lines[itemIdx],
      quantity: finalQty,
      warehouseId: firstAllocation?.warehouseId ?? '',
      warehouseAllocations: allocations,
    };

    this.returnLinesChange.emit(lines);
  }
}
