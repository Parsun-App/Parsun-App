import { LocalizedCurrencyPipe, LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { StockQuantityPipe } from '@core/i18n/stock-quantity.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { FormsModule } from '@angular/forms';
import { Observable, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TooltipModule } from 'primeng/tooltip';
import { Popover, PopoverModule } from 'primeng/popover';
import { SelectModule } from 'primeng/select';
import { EmptyStateComponent } from '@shared/components/ui/empty-state/empty-state.component';
import { ProductList } from '@features/catalog/products/models/interfaces/product-list.interface';
import { OrderApiService } from '@features/sales/orders/services/api/order-api.service';
import { PurchaseApiService } from '@features/procurement/purchases/services/api/purchase-api.service';
import { QuoteApiService } from '@features/sales/quotes/services/api/quote-api.service';
import { QuoteProduct } from '@features/sales/quotes/models/interfaces/quote-product.interface';
import { CustomerApiService } from '@features/partners/customers/services/api/customer-api.service';
import { OrderProduct } from '@features/sales/orders/models/interfaces/order-product.interface';
import { PurchaseProduct } from '@features/procurement/purchases/models/interfaces/purchase-product.interface';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import {
  LookupColumn,
  LookupDetail,
  LookupItem,
  LookupQuery,
  LookupResult,
  LookupStockControl,
} from '@core/layouts/models/lookup-definition.model';
import {
  ProductPickerFilters,
  ProductPickerItem,
  ProductPickerPage,
  ProductPickerSelection,
} from '@shared/components/product-picker-dialog/product-picker.models';
import { StockAllocationButtonComponent } from '@shared/components/stock-allocation-button/stock-allocation-button.component';
import { WarehouseAllocation } from '@features/sales/orders/models/interfaces/order-item-allocation.interface';
import { WarehouseStockEntry } from '@shared/components/warehouse-stock-dialog/warehouse-stock-entry.interface';
import { WarehouseStockDialogComponent } from '@shared/components/warehouse-stock-dialog/warehouse-stock-dialog.component';
import { ProductPickerAllocation } from '@shared/components/product-picker-dialog/product-picker.models';
import { SingleWarehouseContext } from '@features/inventory/warehouses/models/interfaces/single-warehouse.interface';
import { bulkStockIssueFor, requiredStockFor } from '@shared/utils/bulk-stock';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { CompanySettingsService } from '@core/company/company-settings.service';
import { UNIT_SYMBOLS } from '@core/units/models/unit.models';
import {
  baseQuantityForLot,
  clampQuantityToStock,
  lotFactor,
  lotTypeLabel,
  maxQuantityForStock,
  unitsPerLotValue,
} from '@core/units/lot.models';
import { normalizeQuantity, quantityInputFor } from '@core/units/quantity-input';
import {
  LineItemFormData,
  LineItemsContext,
  isPurchaseLineItem,
  lineUnitPrice,
} from './lines-items-table.models';

const PRODUCT_LOOKUP_COLUMNS: readonly LookupColumn[] = [
  {
    key: 'code',
    label: 'finance.treasury.paymentmethods.code',
    width: '8rem',
    mono: true,
    muted: true,
  },
  { key: 'name', label: 'finance.treasury.paymentmethods.name', emphasis: true },
  { key: 'category', label: 'finance.billing.invoices.category' },
  { key: 'price', label: 'procurement.purchases.price', width: '8rem', alignRight: true },
  {
    key: 'available',
    label: 'shared.availableStock',
    width: '8rem',
    alignRight: true,
    unit: true,
  },
  {
    key: 'reserved',
    label: 'shared.reservedStock',
    width: '8rem',
    alignRight: true,
    unit: true,
  },
];

const PURCHASE_PRODUCT_LOOKUP_COLUMNS: readonly LookupColumn[] = [
  {
    key: 'code',
    label: 'finance.treasury.paymentmethods.code',
    width: '8rem',
    mono: true,
    muted: true,
  },
  { key: 'name', label: 'finance.treasury.paymentmethods.name', emphasis: true },
  { key: 'category', label: 'finance.billing.invoices.category' },
  { key: 'price', label: 'procurement.purchases.price', width: '8rem', alignRight: true },
];

@Component({
  selector: 'app-lines-items-table',
  standalone: true,
  imports: [
    TranslatePipe,
    LocalizedNumberPipe,
    StockQuantityPipe,
    LocalizedCurrencyPipe,
    FormsModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TooltipModule,
    PopoverModule,
    SelectModule,
    EmptyStateComponent,
    StockAllocationButtonComponent,
    WarehouseStockDialogComponent,
  ],
  templateUrl: './lines-items-table.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinesItemsTableComponent {
  private readonly orderApi = inject(OrderApiService);
  private readonly purchaseApi = inject(PurchaseApiService);
  private readonly quoteApi = inject(QuoteApiService);
  private readonly selection = inject(RecordSelectionService);
  private readonly messages = inject(MessageService, { optional: true });
  private readonly customerApi = inject(CustomerApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly units = inject(CompanyUnitsService);
  private readonly settings = inject(CompanySettingsService);

  readonly sellByLotEnabled = computed(() => this.settings.sellByLotEnabled());

  readonly context = input<LineItemsContext>('order');
  readonly items = input<LineItemFormData[]>([]);
  readonly products = input<ProductList[]>([]);
  readonly customerId = input<string | null>(null);
  readonly customerIds = input<string[]>([]);
  readonly readonly = input<boolean>(false);
  readonly addProductDisabled = input<boolean>(false);
  readonly stockMultiplier = input<number>(1);
  readonly singleWarehouse = input<SingleWarehouseContext | null>(null);
  readonly itemsChange = output<LineItemFormData[]>();

  readonly quickCode = signal('');
  readonly quickCodeLoading = signal(false);
  readonly customerWarehouses = signal<readonly { warehouseId: string; warehouseName: string }[]>([]);
  readonly lookupStockVisible = signal(false);
  readonly activeLineDetail = signal<LookupDetail | null>(null);
  private lineDetailPinned = false;
  private lineDetailHideTimer: ReturnType<typeof setTimeout> | null = null;
  readonly lookupStockEntries = signal<WarehouseStockEntry[]>([]);
  readonly lookupStockSellByLot = signal(false);
  readonly lookupStockCanChooseLot = signal(false);
  readonly lookupStockLotLabel = signal('');
  readonly lookupStockUnitsPerLot = signal(1);
  private lookupStockProduct: ProductPickerItem | null = null;
  private lookupStockResolve: ((saved: boolean) => void) | null = null;
  private readonly lookupStockControls = new Map<string, LookupStockControl>();
  private readonly pendingAllocationLotModes = new Map<number, boolean>();

  constructor() {
    effect(() => {
      const ids = [
        ...new Set(
          [this.customerId(), ...this.customerIds()].filter(
            (id): id is string => typeof id === 'string' && id.length > 0,
          ),
        ),
      ];
      untracked(() => {
        if (ids.length === 0) {
          this.customerWarehouses.set([]);
          return;
        }
        forkJoin(
          ids.map((id) =>
            this.customerApi.getWarehouseAccess(id).pipe(catchError(() => of([]))),
          ),
        )
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((groups) => {
            const warehouses = new Map<string, string>();
            for (const group of groups) {
              for (const assignment of group) {
                warehouses.set(assignment.warehouseId, assignment.warehouseName);
              }
            }
            this.customerWarehouses.set(
              [...warehouses.entries()].map(([warehouseId, warehouseName]) => ({
                warehouseId,
                warehouseName,
              })),
            );
          });
      });
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.lineDetailHideTimer) clearTimeout(this.lineDetailHideTimer);
    });
  }

  readonly isPurchase = computed(() => this.context() === 'purchase');
  readonly onlyWarehousesWithStock = computed(
    () => this.context() === 'order' || this.context() === 'invoice',
  );
  readonly unlimitedStock = computed(
    () => this.context() === 'quote' || this.context() === 'purchase',
  );
  readonly effectiveStockMultiplier = computed(() =>
    this.isPurchase() ? 1 : Math.max(this.stockMultiplier(), 1),
  );
  readonly showStockDetails = computed(
    () => this.context() === 'order' || this.context() === 'invoice',
  );
  readonly unitPriceLabel = computed(() =>
    this.isPurchase() ? 'procurement.purchases.unitCost' : 'sales.orders.unitPrice',
  );
  readonly lotModeAriaLabel = computed(() =>
    this.isPurchase() ? 'Modo de compra' : 'Modo de venta',
  );

  readonly excludedProductIds = computed(() => new Set(this.items().map((i) => i.productId)));

  readonly total = computed(() =>
    this.items().reduce((sum, i) => sum + i.quantity * lineUnitPrice(i), 0),
  );

  readonly titleLabel = computed(() => {
    if (this.isPurchase()) return 'procurement.purchases.purchaseLines2';
    if (this.context() === 'quote') return 'sales.quotes.quoteLines';
    if (this.context() === 'invoice') return 'sales.orders.invoiceLines';
    return 'sales.orders.orderLines';
  });
  readonly totalLabel = computed(() => {
    if (this.isPurchase()) return 'procurement.purchases.purchaseTotal';
    if (this.context() === 'quote') return 'sales.quotes.quoteTotal';
    if (this.context() === 'invoice') return 'sales.orders.invoiceTotal';
    return 'sales.orders.orderTotal';
  });
  readonly emptyTitleLabel = computed(() => {
    if (this.isPurchase()) return 'procurement.purchases.noPurchaseLines';
    if (this.context() === 'quote') return 'sales.quotes.noQuoteLines';
    if (this.context() === 'invoice') return 'finance.billing.invoices.noInvoiceLines';
    return 'sales.orders.noOrderLines';
  });
  readonly emptyMessageLabel = computed(() => {
    if (this.isPurchase()) return 'procurement.purchases.addProductsToThePurchase';
    if (this.context() === 'quote') return 'sales.quotes.addProductsToTheQuote';
    if (this.context() === 'invoice') return 'finance.billing.invoices.addProductsToTheInvoice';
    return 'sales.orders.addProductsToTheOrder';
  });

  onQuickCodeInput(value: string): void {
    this.quickCode.set(value);
  }

  onQuickCodeEnter(event: Event): void {
    event.preventDefault();
    this.searchQuickCode();
  }

  searchQuickCode(): void {
    void this.lookupByCode(this.quickCode().trim());
  }

  async lookupByCode(rawCode: string): Promise<void> {
    const code = rawCode.trim();
    if (!code || this.quickCodeLoading() || this.addProductDisabled() || this.readonly()) return;
    this.quickCodeLoading.set(true);
    const request$ = this.findProductByCode(code);
    request$
      .pipe(
        switchMap((product) => this.withQuickAddAllocations(product)),
        catchError(() => of(null)),
      )
      .subscribe((prepared) => {
        if (!prepared) {
          this.quickCodeLoading.set(false);
          this.messages?.add({
            severity: 'warn',
            summary: 'Producto',
            detail: 'shared.productNotFound',
            life: 3500,
          });
          return;
        }
        const product = prepared.product;
        if (this.items().some((item) => item.productId === product.id)) {
          this.quickCodeLoading.set(false);
          this.messages?.add({
            severity: 'info',
            summary: 'Producto',
            detail: 'El producto ya está agregado en las líneas.',
            life: 3000,
          });
          this.quickCode.set('');
          return;
        }
        if (prepared.openModal) {
          void this.openLookupStock(product).then((saved) => {
            this.quickCodeLoading.set(false);
            if (!saved) return;
            if ((product.allocations ?? []).every((allocation) => allocation.allocated <= 0)) {
              this.messages?.add({
                severity: 'warn',
                summary: 'Stock',
                detail: 'shared.assignStockQuantityRequired',
                life: 4500,
              });
              this.quickCode.set('');
              return;
            }
            this.addQuickCodeProduct(product);
            this.quickCode.set('');
          });
          return;
        }
        if (this.context() === 'order' || this.context() === 'invoice') {
          this.quickCodeLoading.set(false);
          this.messages?.add({
            severity: 'warn',
            summary: 'Stock',
            detail: 'shared.productOutOfStock',
            life: 4500,
          });
          this.quickCode.set('');
          return;
        }
        this.quickCodeLoading.set(false);
        this.addQuickCodeProduct(product);
        this.quickCode.set('');
      });
  }

  private findProductByCode(code: string): Observable<ProductPickerItem | null> {
    const normalized = code.toLocaleLowerCase();
    if (this.isPurchase()) {
      return this.purchaseApi
        .getProductsForPurchase({ search: code, page: 0, size: 100 })
        .pipe(
          map((response) => {
            const product = response.content.find(
              (item) => item.code.trim().toLocaleLowerCase() === normalized,
            );
            return product ? this.toPickerItem(product) : null;
          }),
        );
    }
    if (this.context() === 'quote') {
      return this.quoteApi
        .getProductByCode(code, this.customerId() ?? undefined)
        .pipe(map((product) => this.toQuotePickerItem(product)));
    }
    const customerId = this.customerId() ?? this.customerIds()[0] ?? '';
    if (!customerId) return of(null);
    return this.orderApi
      .getProductsForOrder({
        customerId,
        customerIds: this.customerIds(),
        search: code,
        page: 0,
        size: 100,
      })
      .pipe(
        map((response) => {
          const product = response.content.find(
            (item) => item.code.trim().toLocaleLowerCase() === normalized,
          );
          return product ? this.toPickerItem(product) : null;
        }),
      );
  }

  private withQuickAddAllocations(
    product: ProductPickerItem | null,
  ): Observable<{ product: ProductPickerItem; openModal: boolean } | null> {
    if (!product) return of(null);
    product.allocations = [];
    product.quantity = 1;
    if (this.isPurchase()) {
      this.toLookupProduct(product);
      return of({ product, openModal: false });
    }
    if (this.context() === 'quote') {
      const warehouses = this.customerWarehouses();
      product.stockItems = warehouses.map((warehouse) => ({
        warehouseId: warehouse.warehouseId,
        warehouseCode: '',
        warehouseName: warehouse.warehouseName,
        quantity: 0,
        reserved: 0,
        available: 0,
      }));
      return of({ product, openModal: warehouses.length > 0 });
    }
    const hasStock = product.stockItems.some((entry) => entry.available > 0);
    return of({ product, openModal: hasStock });
  }

  private addQuickCodeProduct(product: ProductPickerItem): void {
    this.onProductsAdded([
      {
        product,
        quantity: product.quantity ?? 1,
        unitPrice: product.price,
        allocations: product.allocations ?? [],
      },
    ]);
    if (this.onlyWarehousesWithStock() && this.getItemTotalAvailableFromProduct(product) <= 0) {
      this.messages?.add({
        severity: 'warn',
        summary: 'Stock',
        detail: 'shared.productOutOfStock',
        life: 4500,
      });
    }
  }

  private getItemTotalAvailableFromProduct(product: ProductPickerItem): number {
    if (product.stockItems.length > 0) {
      return product.stockItems.reduce((sum, item) => sum + Math.max(0, item.available ?? 0), 0);
    }
    return (product.allocations ?? []).reduce(
      (sum, item) => sum + Math.max(0, item.available ?? 0),
      0,
    );
  }

  private toQuotePickerItem(product: QuoteProduct): ProductPickerItem {
    return {
      id: product.id,
      code: product.code,
      name: product.name,
      categoryName: product.categoryName,
      active: product.active,
      composite: product.composite,
      baseUnit: product.baseUnit,
      sellByLot: product.sellByLot,
      lotType: product.lotType as ProductPickerItem['lotType'],
      unitsPerLot: product.unitsPerLot,
      price: product.customerPrice,
      basePrice: product.customerPrice,
      totalStock: 0,
      stockItems: [],
    };
  }

  openPicker(): void {
    this.selection.open('/catalog/products', {
      title: 'shared.products',
      multiple: true,
      selectedLabel: 'shared.selectedProducts',
      columns: this.isPurchase() ? PURCHASE_PRODUCT_LOOKUP_COLUMNS : PRODUCT_LOOKUP_COLUMNS,
      stockMultiplier: this.effectiveStockMultiplier(),
      loader: (query) => this.loadProductLookup(query),
      onConfirm: (items) => this.onProductsPicked(items),
    });
  }

  private loadProductPage(filters: ProductPickerFilters): Observable<ProductPickerPage> {
    if (this.isPurchase()) {
      return this.purchaseApi
        .getProductsForPurchase({
          search: filters.search,
          categoryId: filters.categoryId,
          composite: filters.composite,
          page: filters.page,
          size: filters.size,
        })
        .pipe(
          map((response) => ({
            content: response.content.map((product) => this.toPickerItem(product)),
            totalElements: response.totalElements,
            totalPages: response.totalPages,
            number: response.number,
          })),
        );
    }

    return this.orderApi
      .getProductsForOrder({
        customerId: this.customerId() ?? '',
        customerIds: this.customerIds(),
        search: filters.search,
        categoryId: filters.categoryId,
        composite: filters.composite,
        withStock: filters.withStock ?? true,
        page: filters.page,
        size: filters.size,
      })
      .pipe(
        map((response) => ({
          content: response.content.map((product) => this.toPickerItem(product)),
          totalElements: response.totalElements,
          totalPages: response.totalPages,
          number: response.number,
        })),
      );
  }

  private loadProductLookup(query: LookupQuery): Observable<LookupResult> {
    return this.loadProductPage({
      search: query.search || undefined,
      page: query.page,
      size: query.size,
    }).pipe(
      map((page) => ({
        items: page.content
          .filter((product) => !this.excludedProductIds().has(product.id))
          .map((product) => {
            const sellByLotCapable =
              this.sellByLotEnabled() && product.sellByLot === true && !!product.lotType;
            const lookupProduct = this.toLookupProduct(product);
            const singleWarehouse = this.singleWarehouse();
            const warehouseStock = singleWarehouse
              ? product.stockItems.filter((item) => item.warehouseId === singleWarehouse.id)
              : product.stockItems;
            const available = warehouseStock.reduce((sum, item) => sum + item.available, 0);
            const reserved = warehouseStock.reduce((sum, item) => sum + item.reserved, 0);
            const cells: Record<string, string> = {
              code: product.code,
              name: product.name,
              category: product.categoryName,
              price: `$${product.price.toFixed(2)}`,
              available: String(available),
              reserved: String(reserved),
              saleMode: sellByLotCapable
                ? `${lotTypeLabel(product.lotType)} (${product.unitsPerLot ?? 0} u)`
                : this.units.displayLabel(product.baseUnit) || 'Unidad',
            };
            return {
              id: product.id,
              label: product.name,
              description: product.code,
              cells,
              detail: this.isPurchase() ? this.purchaseStockDetail(product) : undefined,
              stock: lookupProduct.stock,
              unit: product.baseUnit,
              lot: sellByLotCapable
                ? {
                    sellByLot: false,
                    label: lotTypeLabel(product.lotType),
                    change: (sellByLot: boolean) => {
                      product.sellByLot = sellByLot;
                      const basePrice = product.basePrice ?? product.price;
                      product.basePrice = basePrice;
                      product.price = sellByLot
                        ? basePrice * unitsPerLotValue(product.unitsPerLot)
                        : basePrice;
                      cells['price'] = `$${product.price.toFixed(2)}`;
                    },
                  }
                : undefined,
              data: lookupProduct.data,
            };
          }),
        total: page.totalElements,
      })),
    );
  }

  private onProductsPicked(items: readonly LookupItem[]): void {
    const selections = items
      .map((item) => item.data as ProductPickerItem | undefined)
      .filter((product): product is ProductPickerItem => !!product)
      .map((product) => ({
        product,
        quantity: product.quantity ?? 0,
        unitPrice: product.price,
        allocations: product.allocations ?? [],
      }));
    this.onProductsAdded(selections);
  }

  private toLookupProduct(product: ProductPickerItem): {
    data: ProductPickerItem;
    stock: LookupStockControl;
  } {
    const single = this.singleWarehouse();
    const multiplier = this.effectiveStockMultiplier();
    const unlimited = this.unlimitedStock();
    const initial = product.quantity ?? 0;
    const allowsDecimals = this.units.allowsDecimals(product.baseUnit);
    const input = quantityInputFor(allowsDecimals);

    if (!single) {
      const control: LookupStockControl = {
        mode: 'button',
        labelKey: 'shared.quantity',
        value: initial,
        min: input.min,
        step: input.step,
        maxFractionDigits: input.maxFractionDigits,
        actionLabelKey: 'shared.modifyStock',
        action: () => {
          void this.openLookupStock(product);
        },
        sellByLot: false,
        lotLabel:
          product.sellByLot === true && product.lotType ? lotTypeLabel(product.lotType) : undefined,
      };
      this.lookupStockControls.set(product.id, control);
      product.sellByLot = false;
      this.applyLookupTotal(product, initial, multiplier);

      return { data: product, stock: control };
    }

    const stockEntry = product.stockItems.find((entry) => entry.warehouseId === single.id);
    const available = this.isPurchase()
      ? (stockEntry?.available ?? 999999)
      : (stockEntry?.available ?? 0);
    const unitsPerLot = unitsPerLotValue(product.unitsPerLot);
    const sellByLotCapable =
      this.sellByLotEnabled() && product.sellByLot === true && !!product.lotType;
    let lotMode = false;
    const applyAllocation = (value: number): void => {
      const allocated = clampQuantityToStock(value, {
        available,
        sellByLot: lotMode,
        unitsPerLot,
        allowsDecimals,
        multiplier,
        unlimited,
      });
      product.quantity = allocated;
      product.sellByLot = lotMode;
      product.allocations =
        allocated > 0
          ? [
              {
                warehouseId: single.id,
                warehouseCode: single.code || stockEntry?.warehouseCode || '',
                warehouseName: single.name || stockEntry?.warehouseName || '',
                available,
                allocated,
              },
            ]
          : [];
    };
    applyAllocation(initial);

    const control: LookupStockControl = {
      mode: 'inline',
      labelKey: 'shared.quantity',
      value: initial,
      min: input.min,
      max: this.isPurchase()
        ? 999999
        : maxQuantityForStock({
            available,
            allowsDecimals,
            multiplier,
            unlimited,
          }),
      step: input.step,
      maxFractionDigits: input.maxFractionDigits,
      change: applyAllocation,
    };
    if (sellByLotCapable && product.lotType) {
      control.lot = {
        sellByLot: false,
        label: lotTypeLabel(product.lotType),
        change: (sellByLot: boolean) => {
          lotMode = sellByLot;
          product.sellByLot = sellByLot;
          control.max = this.isPurchase()
            ? 999999
            : maxQuantityForStock({
                available,
                sellByLot,
                unitsPerLot,
                allowsDecimals,
                multiplier,
                unlimited,
              });
          control.step = sellByLot ? 1 : input.step;
          control.maxFractionDigits = sellByLot ? 0 : input.maxFractionDigits;
          const next = clampQuantityToStock(1, {
            available,
            sellByLot,
            unitsPerLot,
            allowsDecimals,
            multiplier,
            unlimited,
          });
          control.value = next;
          applyAllocation(next);
        },
      };
    }

    return { data: product, stock: control };
  }

  private applyLookupTotal(product: ProductPickerItem, total: number, multiplier: number): void {
    let remaining = Math.max(0, total);
    const allocations: ProductPickerAllocation[] = [];
    const allowsDecimals = this.units.allowsDecimals(product.baseUnit);
    for (const stock of product.stockItems) {
      if (remaining <= 0) break;
      const allocated = normalizeQuantity(
        Math.min(remaining, stock.available / multiplier),
        allowsDecimals,
      );
      if (allocated <= 0) continue;
      allocations.push({
        warehouseId: stock.warehouseId,
        warehouseCode: stock.warehouseCode,
        warehouseName: stock.warehouseName,
        available: stock.available,
        allocated,
      });
      remaining -= allocated;
    }
    product.allocations = allocations;
    product.quantity = allocations.reduce((sum, allocation) => sum + allocation.allocated, 0);
  }

  private openLookupStock(product: ProductPickerItem): Promise<boolean> {
    const unitsPerLot = unitsPerLotValue(product.unitsPerLot);
    this.lookupStockProduct = product;
    this.lookupStockSellByLot.set(product.sellByLot ?? false);
    this.lookupStockCanChooseLot.set(
      this.sellByLotEnabled() &&
        product.baseUnit === 'UNIT' &&
        !!product.lotType &&
        unitsPerLot > 0,
    );
    this.lookupStockLotLabel.set(lotTypeLabel(product.lotType));
    this.lookupStockUnitsPerLot.set(unitsPerLot);
    this.lookupStockEntries.set(this.lookupStockEntriesFor(product));
    this.lookupStockVisible.set(true);
    return new Promise<boolean>((resolve) => {
      this.lookupStockResolve = resolve;
    });
  }

  onLookupStockVisibleChange(visible: boolean): void {
    this.lookupStockVisible.set(visible);
    if (!visible && this.lookupStockResolve) {
      const resolve = this.lookupStockResolve;
      this.lookupStockResolve = null;
      this.lookupStockProduct = null;
      resolve(false);
    }
  }

  private lookupStockEntriesFor(product: ProductPickerItem): WarehouseStockEntry[] {
    const allocatedByWarehouse = new Map(
      (product.allocations ?? []).map((allocation) => [
        allocation.warehouseId,
        allocation.allocated,
      ]),
    );
    return this.filterStockEntries(
      product.stockItems.map((stock) => ({
        ...stock,
        allocated: allocatedByWarehouse.get(stock.warehouseId) ?? 0,
        allowsDecimals: this.units.allowsDecimals(product.baseUnit),
      })),
    );
  }

  private filterStockEntries<T extends { available: number; allocated?: number }>(
    entries: T[],
  ): T[] {
    if (!this.onlyWarehousesWithStock()) return entries;
    return entries.filter((entry) => entry.available > 0 || (entry.allocated ?? 0) > 0);
  }

  onLookupStockLotModeSaved(sellByLot: boolean): void {
    const product = this.lookupStockProduct;
    if (!product) return;
    this.lookupStockSellByLot.set(sellByLot);
    const basePrice = product.basePrice ?? product.price;
    product.basePrice = basePrice;
    product.sellByLot = sellByLot;
    product.price = sellByLot ? basePrice * unitsPerLotValue(product.unitsPerLot) : basePrice;
    const control = this.lookupStockControls.get(product.id);
    if (control) {
      control.sellByLot = sellByLot;
      control.lotLabel = product.lotType ? lotTypeLabel(product.lotType) : control.lotLabel;
    }
  }

  onLookupStockSaved(entries: WarehouseStockEntry[]): void {
    const product = this.lookupStockProduct;
    if (!product) return;

    const allocations: ProductPickerAllocation[] = entries
      .filter((entry) => entry.allocated > 0)
      .map((entry) => ({
        warehouseId: entry.warehouseId,
        warehouseCode: entry.warehouseCode,
        warehouseName: entry.warehouseName,
        available: entry.available,
        allocated: entry.allocated,
      }));

    product.allocations = allocations;
    product.quantity = normalizeQuantity(
      allocations.reduce((sum, allocation) => sum + allocation.allocated, 0),
      this.units.allowsDecimals(product.baseUnit),
    );
    const control = this.lookupStockControls.get(product.id);
    if (control) control.value = product.quantity;
    this.lookupStockProduct = null;
    const resolve = this.lookupStockResolve;
    this.lookupStockResolve = null;
    resolve?.(true);
  }

  onProductsAdded(selections: ProductPickerSelection[]): void {
    const current = this.items();
    const merged = [...current];

    for (const selection of selections) {
      const incoming = this.toLineItem(selection);
      const existingIndex = merged.findIndex((i) => i.productId === incoming.productId);
      if (existingIndex >= 0) {
        merged[existingIndex] = { ...merged[existingIndex] };
      } else {
        merged.push(incoming);
      }
    }

    this.itemsChange.emit(merged);
  }

  private toLineItem(selection: ProductPickerSelection): LineItemFormData {
    const base = {
      productId: selection.product.id,
      productCode: selection.product.code,
      productName: selection.product.name,
      quantity: selection.quantity,
      stock: selection.product.stockItems,
      warehouseAllocations: selection.allocations,
      baseUnit: selection.product.baseUnit,
      sellByLot: this.sellByLotEnabled() ? (selection.product.sellByLot ?? false) : false,
      lotType: this.sellByLotEnabled() ? selection.product.lotType : null,
      unitsPerLot: this.sellByLotEnabled() ? selection.product.unitsPerLot : null,
    };

    return this.isPurchase()
      ? {
          ...base,
          unitCost: selection.unitPrice,
          stockDetail: this.purchaseStockDetail(selection.product),
        }
      : { ...base, unitPrice: selection.unitPrice };
  }

  private purchaseStockDetail(product: ProductPickerItem) {
    const format = (value: number | undefined): string =>
      new Intl.NumberFormat('es-VE', { maximumFractionDigits: 4 }).format(value ?? 0);
    const totalAvailable =
      product.totalAvailable ?? product.stockItems.reduce((sum, item) => sum + item.available, 0);
    const totalReserved =
      product.totalReserved ?? product.stockItems.reduce((sum, item) => sum + item.reserved, 0);
    return {
      rows: [
        {
          labelKey: 'shared.stockDetail.minimum',
          value: format(product.minimumStock),
          tone: 'warning' as const,
        },
        {
          labelKey: 'shared.stockDetail.allWarehouses',
          value: format(product.totalStock),
          tone: 'info' as const,
        },
        {
          labelKey: 'shared.stockDetail.availableTotal',
          value: format(totalAvailable),
          tone: 'success' as const,
        },
        {
          labelKey: 'shared.stockDetail.reservedTotal',
          value: format(totalReserved),
          tone: 'warning' as const,
        },
        {
          labelKey: 'shared.stockDetail.manufacturing',
          value: format(product.manufacturing),
          tone: 'info' as const,
        },
        {
          labelKey: 'shared.stockDetail.sent',
          value: format(product.sent),
          tone: 'info' as const,
        },
        {
          labelKey: 'shared.stockDetail.receiving',
          value: format(product.receiving),
          tone: 'warning' as const,
        },
      ],
    };
  }

  lineStockDetail(item: LineItemFormData): LookupDetail {
    if (isPurchaseLineItem(item) && item.stockDetail) return item.stockDetail;
    const stock = item.stock ?? [];
    const format = (value: number): string =>
      new Intl.NumberFormat('es-VE', { maximumFractionDigits: 4 }).format(value);
    return {
      rows: [
        {
          labelKey: 'shared.stockDetail.allWarehouses',
          value: format(stock.reduce((sum, entry) => sum + entry.quantity, 0)),
          tone: 'info',
        },
        {
          labelKey: 'shared.stockDetail.availableTotal',
          value: format(stock.reduce((sum, entry) => sum + entry.available, 0)),
          tone: 'success',
        },
        {
          labelKey: 'shared.stockDetail.reservedTotal',
          value: format(stock.reduce((sum, entry) => sum + entry.reserved, 0)),
          tone: 'warning',
        },
      ],
    };
  }

  showLineDetail(event: Event, item: LineItemFormData, popover: Popover, pin = false): void {
    if (this.lineDetailHideTimer) {
      clearTimeout(this.lineDetailHideTimer);
      this.lineDetailHideTimer = null;
    }
    if (pin) this.lineDetailPinned = true;
    this.activeLineDetail.set(this.lineStockDetail(item));
    popover.show(event);
  }

  toggleLineDetail(event: Event, item: LineItemFormData, popover: Popover): void {
    const detail = this.lineStockDetail(item);
    if (this.lineDetailPinned && this.activeLineDetail() === detail) {
      this.lineDetailPinned = false;
      popover.hide();
      return;
    }
    this.showLineDetail(event, item, popover, true);
  }

  hideLineDetail(popover: Popover): void {
    if (this.lineDetailPinned) return;
    if (this.lineDetailHideTimer) clearTimeout(this.lineDetailHideTimer);
    this.lineDetailHideTimer = setTimeout(() => popover.hide(), 150);
  }

  onLineDetailHide(): void {
    this.lineDetailPinned = false;
  }

  private toPickerItem(product: OrderProduct | PurchaseProduct): ProductPickerItem {
    const price = 'customerPrice' in product ? product.customerPrice : product.purchasePrice;
    const totalStock = 'totalStock' in product ? product.totalStock : product.stock;
    const stockItems = 'stockItems' in product ? product.stockItems : product.stock;
    return {
      id: product.id,
      code: product.code,
      name: product.name,
      categoryName: product.categoryName,
      active: product.active,
      composite: 'composite' in product ? product.composite : false,
      baseUnit: product.baseUnit,
      sellByLot: product.sellByLot,
      lotType: product.lotType,
      unitsPerLot: product.unitsPerLot,
      price,
      basePrice: price,
      totalStock,
      minimumStock: 'minimumStock' in product ? product.minimumStock : undefined,
      totalAvailable: 'totalAvailable' in product ? product.totalAvailable : undefined,
      totalReserved: 'totalReserved' in product ? product.totalReserved : undefined,
      manufacturing: 'manufacturing' in product ? product.manufacturing : undefined,
      sent: 'sent' in product ? product.sent : undefined,
      receiving: 'receiving' in product ? product.receiving : undefined,
      confirmed: 'confirmed' in product ? product.confirmed : undefined,
      returned: 'returned' in product ? product.returned : undefined,
      stockItems,
    };
  }

  removeItem(index: number): void {
    const updated = this.items().filter((_, i) => i !== index);
    this.itemsChange.emit(updated);
  }

  allowsDecimalsFor(item: LineItemFormData): boolean {
    return this.units.allowsDecimals(item.baseUnit);
  }

  canSellByLot(item: LineItemFormData): boolean {
    return (
      this.sellByLotEnabled() &&
      (item.baseUnit === 'UNIT' || item.sellByLot === true) &&
      !!item.lotType &&
      (item.unitsPerLot ?? 0) > 0
    );
  }

  isLotItem(item: LineItemFormData): boolean {
    return this.sellByLotEnabled() && item.sellByLot === true;
  }

  lotTypeLabel(item: LineItemFormData): string {
    return item.lotType ? lotTypeLabel(item.lotType) : '';
  }

  baseQuantity(item: LineItemFormData): number {
    return baseQuantityForLot(item.quantity, item.sellByLot, item.unitsPerLot);
  }

  availableLots(item: LineItemFormData): number {
    const multiplier = this.effectiveStockMultiplier();
    return Math.floor(
      this.getItemTotalAvailable(item) / multiplier / lotFactor(item.sellByLot, item.unitsPerLot),
    );
  }

  reservedLots(item: LineItemFormData): number {
    const multiplier = this.effectiveStockMultiplier();
    return Math.floor(
      this.getItemTotalReserved(item) / multiplier / lotFactor(item.sellByLot, item.unitsPerLot),
    );
  }

  onLotModeChange(item: LineItemFormData, sellByLot: boolean): void {
    if ((item.sellByLot ?? false) === sellByLot) return;

    const unitsPerLot = unitsPerLotValue(item.unitsPerLot);
    const allowsDecimals = this.allowsDecimalsFor(item);
    const multiplier = this.effectiveStockMultiplier();
    const unlimited = this.unlimitedStock();
    const available = this.getItemTotalAvailable(item);
    const limit = {
      sellByLot,
      unitsPerLot: item.unitsPerLot,
      allowsDecimals,
      multiplier,
      unlimited,
    };
    const initial = 1;

    let remaining = initial;
    const allocations = item.warehouseAllocations.map((allocation) => {
      const availableInWarehouse = allocation.available > 0 ? allocation.available : available;
      const availableForAllocation = maxQuantityForStock({
        ...limit,
        available: availableInWarehouse,
      });
      const allocated =
        remaining <= 0
          ? 0
          : normalizeQuantity(
              Math.min(remaining, Math.max(1, availableForAllocation)),
              allowsDecimals,
            );
      remaining -= allocated;
      return {
        ...allocation,
        available: availableInWarehouse,
        allocated,
      };
    });
    const quantity = normalizeQuantity(
      allocations.length > 0
        ? Math.max(
            1,
            allocations.reduce((sum, allocation) => sum + allocation.allocated, 0),
          )
        : initial,
      allowsDecimals,
    );
    const price = this.priceOf(item);
    const unitPrice = sellByLot ? price * unitsPerLot : price / unitsPerLot;

    const updated = this.items().map((entry) =>
      entry === item
        ? this.withPrice(
            { ...entry, sellByLot, quantity, warehouseAllocations: allocations },
            unitPrice,
          )
        : entry,
    );
    this.itemsChange.emit(updated);
  }

  lotModeOptions(item: LineItemFormData): { value: boolean; label: string }[] {
    return [
      { value: false, label: 'Unidad' },
      { value: true, label: this.lotTypeLabel(item) },
    ];
  }

  unitLabelOf(item: LineItemFormData): string {
    return this.units.displayLabel(item.baseUnit) || '—';
  }

  unitSymbolOf(item: LineItemFormData): string {
    if (!item.baseUnit) return '';
    return this.units.units()
      ? this.units.symbol(item.baseUnit)
      : (UNIT_SYMBOLS[item.baseUnit] ?? item.baseUnit);
  }

  unitPriceOf(item: LineItemFormData): number {
    return lineUnitPrice(item);
  }

  onLineQuantityChange(item: LineItemFormData, value: number | null): void {
    const allowsDecimals = this.allowsDecimalsFor(item);
    const quantity = normalizeQuantity(Math.max(0, value ?? 0), allowsDecimals);
    const allocations = this.computeAllocationsForQuantity(item, quantity, allowsDecimals);
    const updated = this.items().map((entry) =>
      entry === item ? { ...entry, quantity, warehouseAllocations: allocations } : entry,
    );
    this.itemsChange.emit(updated);
  }

  private computeAllocationsForQuantity(
    item: LineItemFormData,
    quantity: number,
    allowsDecimals: boolean,
  ): WarehouseAllocation[] {
    if (quantity <= 0) return [];
    const single = this.singleWarehouse();
    if (!single) {
      const existing = item.warehouseAllocations;
      if (existing.length === 0) return [];
      const unlimited = this.unlimitedStock();
      const multiplier = this.effectiveStockMultiplier();
      const allocations: WarehouseAllocation[] = [];
      let remaining = quantity;
      for (const allocation of existing) {
        if (remaining <= 0.000001) break;
        const allocated = unlimited
          ? remaining
          : normalizeQuantity(
              Math.min(remaining, allocation.available / multiplier),
              allowsDecimals,
            );
        if (allocated <= 0) continue;
        allocations.push({ ...allocation, allocated });
        remaining = normalizeQuantity(remaining - allocated, allowsDecimals);
      }
      return allocations;
    }
    const existing = item.warehouseAllocations.find(
      (allocation) => allocation.warehouseId === single.id,
    );
    const stock = (item.stock ?? []).find((entry) => entry.warehouseId === single.id);
    const available = stock?.available ?? existing?.available ?? 0;
    const unlimited = this.unlimitedStock();
    const multiplier = this.effectiveStockMultiplier();
    const allocated = unlimited
      ? quantity
      : normalizeQuantity(
          Math.min(quantity, available / multiplier),
          allowsDecimals,
        );
    return allocated > 0
      ? [
          {
            warehouseId: single.id,
            warehouseCode: single.code ?? existing?.warehouseCode ?? stock?.warehouseCode ?? '',
            warehouseName: single.name || existing?.warehouseName || stock?.warehouseName || '',
            available,
            allocated,
          },
        ]
      : [];
  }

  lineSubtotal(item: LineItemFormData): number {
    return item.quantity * lineUnitPrice(item);
  }

  showAllocationButton(item: LineItemFormData): boolean {
    if (this.readonly() || this.isPurchase()) return false;
    if (this.context() === 'quote') {
      return this.customerWarehouses().length > 0;
    }
    return (
      this.allocationEntriesFor(item)().length > 0 || (item.warehouseAllocations ?? []).length > 0
    );
  }

  private quoteAllocationEntries(
    item: LineItemFormData,
    convert: (value: number) => number,
  ): WarehouseStockEntry[] {
    const existingMap = new Map(
      (item.warehouseAllocations ?? []).map((allocation) => [
        allocation.warehouseId,
        allocation.allocated,
      ]),
    );
    const allowsDecimals = this.units.allowsDecimals(item.baseUnit);
    const warehouses =
      this.customerWarehouses().length > 0
        ? this.customerWarehouses()
        : (item.stock ?? []).map((stock) => ({
            warehouseId: stock.warehouseId,
            warehouseName: stock.warehouseName,
          }));
    return warehouses.map((warehouse) => {
      const stock = (item.stock ?? []).find(
        (entry) => entry.warehouseId === warehouse.warehouseId,
      );
      return {
        warehouseId: warehouse.warehouseId,
        warehouseCode: stock?.warehouseCode ?? '',
        warehouseName: warehouse.warehouseName,
        quantity: convert(stock?.quantity ?? 0),
        reserved: convert(stock?.reserved ?? 0),
        available: convert(stock?.available ?? 0),
        allocated: existingMap.get(warehouse.warehouseId) ?? 0,
        allowsDecimals,
      };
    });
  }

  allocationEntriesFor(item: LineItemFormData): () => WarehouseStockEntry[] {
    return () => {
      const factor = lotFactor(item.sellByLot, item.unitsPerLot);
      const allowsDecimals = this.units.allowsDecimals(item.baseUnit);
      const allocate = (value: number): number => {
        const amount = value / factor;
        return allowsDecimals ? Number(amount.toFixed(3)) : Math.floor(amount + 0.000001);
      };
      if (this.context() === 'quote') {
        return this.filterStockEntries(this.quoteAllocationEntries(item, allocate));
      }
      const existingMap = new Map(
        (item.warehouseAllocations ?? []).map((allocation) => [
          allocation.warehouseId,
          allocation.allocated,
        ]),
      );

      const itemStock = item.stock ?? [];
      const entries =
        itemStock.length > 0
          ? itemStock.map((stock) => ({
              warehouseId: stock.warehouseId,
              warehouseCode: stock.warehouseCode,
              warehouseName: stock.warehouseName,
              quantity: allocate(stock.quantity),
              reserved: allocate(stock.reserved),
              available: allocate(stock.available),
              allocated: existingMap.get(stock.warehouseId) ?? 0,
              allowsDecimals,
            }))
          : item.warehouseAllocations.map((allocation) => ({
              warehouseId: allocation.warehouseId,
              warehouseCode: allocation.warehouseCode,
              warehouseName: allocation.warehouseName,
              quantity: allocate(allocation.available),
              reserved: 0,
              available: allocate(allocation.available),
              allocated: allocation.allocated,
              allowsDecimals,
            }));
      return this.filterStockEntries(entries);
    };
  }

  allocationDialogEntriesFor(item: LineItemFormData): () => WarehouseStockEntry[] {
    return () => {
      const allowsDecimals = this.units.allowsDecimals(item.baseUnit);
      if (this.context() === 'quote') {
        return this.filterStockEntries(this.quoteAllocationEntries(item, (value) => value));
      }
      const existingMap = new Map(
        (item.warehouseAllocations ?? []).map((allocation) => [
          allocation.warehouseId,
          allocation.allocated,
        ]),
      );

      const itemStock = item.stock ?? [];
      const entries =
        itemStock.length > 0
          ? itemStock.map((stock) => ({
              warehouseId: stock.warehouseId,
              warehouseCode: stock.warehouseCode,
              warehouseName: stock.warehouseName,
              quantity: stock.quantity,
              reserved: stock.reserved,
              available: stock.available,
              allocated: existingMap.get(stock.warehouseId) ?? 0,
              allowsDecimals,
            }))
          : item.warehouseAllocations.map((allocation) => ({
              warehouseId: allocation.warehouseId,
              warehouseCode: allocation.warehouseCode,
              warehouseName: allocation.warehouseName,
              quantity: allocation.available,
              reserved: 0,
              available: allocation.available,
              allocated: allocation.allocated,
              allowsDecimals,
            }));
      return this.filterStockEntries(entries);
    };
  }

  onAllocationLotModeSaved(itemIdx: number, sellByLot: boolean): void {
    this.pendingAllocationLotModes.set(itemIdx, sellByLot);
  }

  onAllocationSaved(itemIdx: number, entries: WarehouseStockEntry[]): void {
    if (itemIdx < 0 || itemIdx >= this.items().length) return;

    const item = this.items()[itemIdx];
    const pendingLotMode = this.pendingAllocationLotModes.get(itemIdx);
    this.pendingAllocationLotModes.delete(itemIdx);
    const sellByLot = pendingLotMode ?? item.sellByLot ?? false;
    const unitsPerLot = unitsPerLotValue(item.unitsPerLot);
    const price = this.priceOf(item);
    const unitPrice =
      pendingLotMode === undefined || pendingLotMode === (item.sellByLot ?? false)
        ? price
        : pendingLotMode
          ? price * unitsPerLot
          : price / unitsPerLot;

    const allocations: WarehouseAllocation[] = entries
      .filter((entry) => entry.allocated > 0)
      .map((entry) => ({
        warehouseId: entry.warehouseId,
        warehouseCode: entry.warehouseCode,
        warehouseName: entry.warehouseName,
        available: entry.available,
        allocated: entry.allocated,
      }));

    const quantity = normalizeQuantity(
      allocations.reduce((sum, allocation) => sum + allocation.allocated, 0),
      this.units.allowsDecimals(this.items()[itemIdx]?.baseUnit),
    );

    const updated = this.items().map((current, i) => {
      if (i !== itemIdx) return current;
      return this.withPrice(
        { ...current, quantity, sellByLot, warehouseAllocations: allocations },
        unitPrice,
      );
    });

    this.itemsChange.emit(updated);
  }

  resolveProductName(productId: string): string {
    const item = this.items().find((i) => i.productId === productId);
    if (item?.productCode && item?.productName) return `${item.productCode} — ${item.productName}`;
    const product = this.products().find((p) => p.id === productId);
    return product ? `${product.code} — ${product.name}` : productId;
  }

  resolveProductStock(productId: string): number | null {
    const item = this.items().find((i) => i.productId === productId);
    if (item?.stock) return item.stock.reduce((sum, s) => sum + s.quantity, 0);
    const product = this.products().find((p) => p.id === productId);
    return product?.stockTotal ?? null;
  }

  getItemTotalReserved(item: LineItemFormData): number {
    return (item.stock ?? []).reduce((sum, s) => sum + (s.reserved ?? 0), 0);
  }

  getItemTotalAvailable(item: LineItemFormData): number {
    const stock = item.stock ?? [];
    if (stock.length > 0) {
      return stock.reduce((sum, entry) => sum + Math.max(0, entry.available ?? 0), 0);
    }
    return (item.warehouseAllocations ?? []).reduce(
      (sum, allocation) => sum + Math.max(0, allocation.available ?? 0),
      0,
    );
  }

  isItemOverAllocated(item: LineItemFormData): boolean {
    if (this.unlimitedStock()) return false;
    if (this.stockMultiplier() > 1) {
      return bulkStockIssueFor(item, this.stockMultiplier()) !== null;
    }
    const requiredBase = baseQuantityForLot(item.quantity, item.sellByLot, item.unitsPerLot);
    return requiredBase - this.getItemTotalAvailable(item) > 0.000001;
  }

  getItemRequiredStock(item: LineItemFormData): number {
    const requiredBase = baseQuantityForLot(item.quantity, item.sellByLot, item.unitsPerLot);
    return requiredStockFor(requiredBase, this.effectiveStockMultiplier());
  }

  warehouseForItem(item: LineItemFormData): SingleWarehouseContext | null {
    const warehouse = this.singleWarehouse();
    if (!warehouse) return null;
    return item.warehouseAllocations.length <= 1 ? warehouse : null;
  }

  private priceOf(item: LineItemFormData): number {
    return lineUnitPrice(item);
  }

  private withPrice(item: LineItemFormData, price: number): LineItemFormData {
    return isPurchaseLineItem(item) ? { ...item, unitCost: price } : { ...item, unitPrice: price };
  }
}
