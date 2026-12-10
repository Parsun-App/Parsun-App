import { LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { LanguageService } from '@core/i18n/language.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { DialogHeaderComponent } from '@shared/components/ui/dialog-header/dialog-header.component';
import { WarehouseStockEntry } from '@shared/components/warehouse-stock-dialog/warehouse-stock-entry.interface';

@Component({
  selector: 'app-warehouse-stock-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DialogHeaderComponent,
    TranslatePipe,
    LocalizedNumberPipe,
    ModalComponent,
    ButtonModule,
    FormsModule,
    InputNumberModule,
    SelectModule,
  ],
  templateUrl: './warehouse-stock-dialog.component.html',
})
export class WarehouseStockDialogComponent {
  readonly locale = inject(LanguageService).locale;

  readonly visible = model<boolean>(false);
  readonly entries = input<WarehouseStockEntry[]>([]);
  readonly productLabel = input<string | null>(null);
  readonly titleKey = input('catalog.products.stockByWarehouse');
  readonly subtitleKey = input('procurement.purchases.selectTheQuantityPerWarehouse');
  readonly emptyMessageKey = input('procurement.purchases.noWarehousesAvailableForThisProduct');
  readonly showStockDetails = input<boolean>(true);
  readonly unlimited = input<boolean>(false);
  readonly stockMultiplier = input<number>(1);
  readonly canChooseLot = input<boolean>(false);
  readonly sellByLot = input<boolean>(false);
  readonly distributeTotal = input<boolean>(false);
  readonly allowZero = input<boolean>(false);
  readonly lotLabel = input<string>('');
  readonly lotModeLabel = input('Modo de venta');
  readonly unitsPerLot = input<number>(1);

  readonly saved = output<WarehouseStockEntry[]>();
  readonly lotModeSaved = output<boolean>();

  readonly allocationMultiplier = computed(() => Math.max(this.stockMultiplier(), 1));
  readonly lotMode = linkedSignal(() => this.sellByLot());
  readonly lotFactor = computed(() => (this.lotMode() ? Math.max(this.unitsPerLot(), 1) : 1));

  readonly draft = linkedSignal(() =>
    this.entries().map((entry) => ({ ...entry, allocated: entry.allocated ?? 0 })),
  );

  readonly total = computed(() =>
    this.draft().reduce((sum, entry) => sum + (entry.allocated ?? 0), 0),
  );

  readonly totalRequired = computed(() => this.total() * this.allocationMultiplier());

  readonly hasEntries = computed(() => this.draft().length > 0);

  availableLotsFor(entry: WarehouseStockEntry): number {
    return Math.floor(entry.available / (this.allocationMultiplier() * this.lotFactor()));
  }

  reservedLotsFor(entry: WarehouseStockEntry): number {
    return Math.floor(entry.reserved / (this.allocationMultiplier() * this.lotFactor()));
  }

  maxFor(entry: WarehouseStockEntry, index = -1): number {
    if (this.unlimited()) return 999999;
    const capacity =
      this.distributeTotal() && index >= 0
        ? this.remainingCapacityFor(entry, index)
        : entry.available;
    const value = capacity / this.allocationMultiplier() / this.lotFactor();
    return this.usesWholeNumbers(entry)
      ? Math.floor(Math.max(0, value) + 0.000001)
      : Number(Math.max(0, value).toFixed(4));
  }

  availableFor(entry: WarehouseStockEntry, index: number): number {
    return this.distributeTotal() ? this.maxFor(entry, index) : entry.available;
  }

  private remainingCapacityFor(entry: WarehouseStockEntry, index: number): number {
    const others = this.draft().reduce(
      (sum, current, currentIndex) =>
        currentIndex === index ? sum : sum + (current.allocated ?? 0),
      0,
    );
    return entry.available - others;
  }

  maxFractionDigits(entry: WarehouseStockEntry): number {
    return this.usesWholeNumbers(entry) ? 0 : 4;
  }

  stepFor(entry: WarehouseStockEntry): number {
    return this.usesWholeNumbers(entry) ? 1 : 0.001;
  }

  minFor(entry: WarehouseStockEntry): number {
    if (!this.usesWholeNumbers(entry)) return 0;
    return this.allowZero() ? 0 : 1;
  }

  requiredFor(entry: WarehouseStockEntry): number {
    return (entry.allocated ?? 0) * this.allocationMultiplier() * this.lotFactor();
  }

  onLotChange(sellByLot: boolean): void {
    if (sellByLot === this.lotMode()) return;
    this.lotMode.set(sellByLot);
    this.draft.update((entries) =>
      entries.map((entry, index) => ({
        ...entry,
        allocated: index === 0 ? 1 : 0,
      })),
    );
  }

  private usesWholeNumbers(entry: WarehouseStockEntry): boolean {
    return entry.allowsDecimals === false || this.lotMode();
  }

  updateAllocation(index: number, value: number): void {
    this.draft.update((entries) =>
      entries.map((entry, current) => {
        if (current !== index) return entry;
        const max = this.unlimited() ? Number.POSITIVE_INFINITY : this.maxFor(entry, index);
        const raw = Math.max(0, Math.min(value ?? 0, max));
        const allocated = this.usesWholeNumbers(entry)
          ? Math.floor(raw + 0.000001)
          : Number(raw.toFixed(4));
        return { ...entry, allocated };
      }),
    );
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter') return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('button')) return;
    event.preventDefault();
    this.save();
  }

  save(): void {
    if (!this.hasEntries()) {
      this.close();
      return;
    }
    this.lotModeSaved.emit(this.lotMode());
    this.saved.emit(
      this.draft().map((entry, index) => {
        const max = this.unlimited() ? Number.POSITIVE_INFINITY : this.maxFor(entry, index);
        const raw = Math.max(0, Math.min(entry.allocated ?? 0, max));
        return {
          ...entry,
          allocated: this.usesWholeNumbers(entry)
            ? Math.floor(raw + 0.000001)
            : Number(raw.toFixed(4)),
        };
      }),
    );
    this.close();
  }

  close(): void {
    this.visible.set(false);
  }
}
