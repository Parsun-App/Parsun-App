import { LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { LanguageService } from '@core/i18n/language.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputNumberModule } from 'primeng/inputnumber';
import { WarehouseStockDialogComponent } from '@shared/components/warehouse-stock-dialog/warehouse-stock-dialog.component';
import { WarehouseStockEntry } from '@shared/components/warehouse-stock-dialog/warehouse-stock-entry.interface';
import { SingleWarehouseContext } from '@features/inventory/warehouses/models/interfaces/single-warehouse.interface';

@Component({
  selector: 'app-stock-allocation-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    LocalizedNumberPipe,
    FormsModule,
    InputNumberModule,
    WarehouseStockDialogComponent,
  ],
  templateUrl: './stock-allocation-button.component.html',
})
export class StockAllocationButtonComponent {
  readonly locale = inject(LanguageService).locale;

  readonly buildEntries = input.required<() => WarehouseStockEntry[]>();
  readonly buildDialogEntries = input<(() => WarehouseStockEntry[]) | null>(null);
  readonly productLabel = input<string | null>(null);
  readonly showStockDetails = input<boolean>(true);
  readonly unlimited = input<boolean>(false);
  readonly lotModeLabel = input('Modo de venta');
  readonly emptyMessageKey = input('procurement.purchases.noWarehousesAvailableForThisProduct');
  readonly singleWarehouse = input<SingleWarehouseContext | null>(null);
  readonly stockMultiplier = input<number>(1);
  readonly allowsDecimals = input<boolean>(true);
  readonly canChooseLot = input<boolean>(false);
  readonly sellByLot = input<boolean>(false);
  readonly distributeTotal = input<boolean>(false);
  readonly allowZero = input<boolean>(false);
  readonly lotLabel = input<string>('');
  readonly unitsPerLot = input<number>(1);

  readonly saved = output<WarehouseStockEntry[]>();
  readonly lotModeSaved = output<boolean>();

  readonly dialogVisible = signal<boolean>(false);
  readonly dialogEntries = signal<WarehouseStockEntry[]>([]);

  readonly singleEntry = computed<WarehouseStockEntry | null>(() => {
    const warehouse = this.singleWarehouse();
    if (!warehouse) return null;

    const entry = this.buildEntries()().find((item) => item.warehouseId === warehouse.id);
    return (
      entry ?? {
        warehouseId: warehouse.id,
        warehouseCode: warehouse.code,
        warehouseName: warehouse.name,
        quantity: 0,
        reserved: 0,
        available: 0,
        allocated: 0,
      }
    );
  });

  readonly allocationMultiplier = computed(() => Math.max(this.stockMultiplier(), 1));

  readonly singleAllocated = computed(() => this.singleEntry()?.allocated ?? 0);

  readonly singleAllowsDecimals = computed(
    () => this.singleEntry()?.allowsDecimals ?? this.allowsDecimals(),
  );

  readonly singleMaxFractionDigits = computed(() => (this.singleAllowsDecimals() ? 4 : 0));

  readonly singleStep = computed(() => (this.singleAllowsDecimals() ? 0.001 : 1));

  readonly singleMin = computed(() => (this.singleAllowsDecimals() || this.allowZero() ? 0 : 1));

  readonly singleMax = computed(() => {
    if (this.unlimited()) return 999999;
    const available = this.singleEntry()?.available ?? 0;
    return this.roundAllocation(available / this.allocationMultiplier());
  });

  open(event: MouseEvent): void {
    event.stopPropagation();
    const entries = this.buildDialogEntries()?.() ?? this.buildEntries()();
    this.dialogEntries.set(entries.map((entry) => ({ ...entry })));
    this.dialogVisible.set(true);
  }

  onSaved(entries: WarehouseStockEntry[]): void {
    this.saved.emit(entries);
  }

  onInlineChange(value: number | null): void {
    const entry = this.singleEntry();
    if (!entry) return;

    const raw = Math.max(0, Math.min(value ?? 0, this.singleMax()));
    const allocated = this.singleAllowsDecimals() ? Number(raw.toFixed(4)) : Math.round(raw);
    this.saved.emit([{ ...entry, allocated, allowsDecimals: this.singleAllowsDecimals() }]);
  }

  private roundAllocation(value: number): number {
    return this.singleAllowsDecimals() ? Number(value.toFixed(4)) : Math.floor(value);
  }
}
