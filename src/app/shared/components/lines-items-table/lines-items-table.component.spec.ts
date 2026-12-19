import { provideRouter } from '@angular/router';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NO_ERRORS_SCHEMA, Component } from '@angular/core';
import { LinesItemsTableComponent } from '@shared/components/lines-items-table/lines-items-table.component';
import { OrderItemFormData } from '@features/sales/orders/models/interfaces/order-form-data.interface';
import { PurchaseLineFormData } from '@features/procurement/purchases/models/interfaces/purchase-form-data.interface';
import { ProductList } from '@features/catalog/products/models/interfaces/product-list.interface';
import { ProductPickerSelection } from '@shared/components/product-picker-dialog/product-picker.models';
import { SingleWarehouseContext } from '@features/inventory/warehouses/models/interfaces/single-warehouse.interface';
import { WarehouseAllocation } from '@features/sales/orders/models/interfaces/order-item-allocation.interface';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { companyUnitsMock } from '@core/units/testing/company-units.mock';

const allocation = (warehouseId: string): WarehouseAllocation => ({
  warehouseId,
  warehouseCode: warehouseId.toUpperCase(),
  warehouseName: warehouseId,
  available: 10,
  allocated: 1,
});

const mockAllocationItem = (allocations: WarehouseAllocation[]): OrderItemFormData => ({
  productId: 'p1',
  productCode: 'P1',
  productName: 'Product 1',
  stock: [],
  quantity: 2,
  unitPrice: 100,
  warehouseAllocations: allocations,
});

@Component({
  template: `<app-lines-items-table
    [context]="context"
    [items]="items"
    [products]="products"
    [customerId]="customerId"
    [readonly]="readonly"
    [singleWarehouse]="singleWarehouse"
    (itemsChange)="onItemsChange($event)"
  ></app-lines-items-table>`,
  imports: [LinesItemsTableComponent],
})
class HostComponent {
  context: 'order' | 'invoice' | 'quote' | 'purchase' = 'order';
  items: OrderItemFormData[] = [];
  products: ProductList[] = [];
  customerId: string | null = null;
  readonly = false;
  singleWarehouse: SingleWarehouseContext | null = null;
  onItemsChange = vi.fn();
}

describe('LinesItemsTableComponent', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: LinesItemsTableComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthorizationService, useValue: { can: () => true } },
        { provide: CompanyUnitsService, useValue: companyUnitsMock() },
      ],
      imports: [HostComponent],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(HostComponent);
    hostComponent = fixture.componentInstance;
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  });

  const recreateWithSingleWarehouse = (warehouse: SingleWarehouseContext): void => {
    fixture = TestBed.createComponent(HostComponent);
    hostComponent = fixture.componentInstance;
    hostComponent.singleWarehouse = warehouse;
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  };

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have default context as order', () => {
    expect(component.context()).toBe('order');
  });

  it('should have default items as empty array', () => {
    expect(component.items()).toEqual([]);
  });

  it('should have default products as empty array', () => {
    expect(component.products()).toEqual([]);
  });

  it('should have default customerId as null', () => {
    expect(component.customerId()).toBeNull();
  });

  it('should have default readonly as false', () => {
    expect(component.readonly()).toBe(false);
  });

  it('should have titleLabel for order context', () => {
    expect(component.titleLabel()).toBe('sales.orders.orderLines');
  });

  it('should have totalLabel for order context', () => {
    expect(component.totalLabel()).toBe('sales.orders.orderTotal');
  });

  it('should calculate total as 0 for empty items', () => {
    expect(component.total()).toBe(0);
  });

  it('should close picker on products added and emit itemsChange', () => {
    const newItems: ProductPickerSelection[] = [
      {
        product: {
          id: 'p1',
          code: 'P1',
          name: 'Product 1',
          categoryName: 'Category',
          active: true,
          price: 100,
          totalStock: 0,
          stockItems: [],
        },
        quantity: 1,
        unitPrice: 100,
        allocations: [],
      },
    ];
    component.onProductsAdded(newItems);
    expect(hostComponent.onItemsChange).toHaveBeenCalledWith([
      expect.objectContaining({ productId: 'p1', quantity: 1, unitPrice: 100 }),
    ]);
  });

  it('should return productId when product not found', () => {
    expect(component.resolveProductName('unknown')).toBe('unknown');
  });

  it('should return null for resolveProductStock when not found', () => {
    expect(component.resolveProductStock('unknown')).toBeNull();
  });

  it('should calculate getItemTotalReserved', () => {
    const item: OrderItemFormData = {
      productId: 'p1',
      productCode: 'P1',
      productName: 'Product 1',
      stock: [
        {
          warehouseId: 'wh1',
          warehouseCode: 'WH1',
          warehouseName: 'WH1',
          quantity: 10,
          reserved: 3,
          available: 7,
        },
        {
          warehouseId: 'wh2',
          warehouseCode: 'WH2',
          warehouseName: 'WH2',
          quantity: 20,
          reserved: 5,
          available: 15,
        },
      ],
      quantity: 1,
      unitPrice: 100,
      warehouseAllocations: [],
    };
    expect(component.getItemTotalReserved(item)).toBe(8);
  });

  it('should calculate getItemTotalReserved with undefined stock', () => {
    const item: OrderItemFormData = {
      productId: 'p1',
      productCode: 'P1',
      productName: 'Product 1',
      stock: undefined as any,
      quantity: 1,
      unitPrice: 100,
      warehouseAllocations: [],
    };
    expect(component.getItemTotalReserved(item)).toBe(0);
  });

  it('should calculate getItemTotalAvailable', () => {
    const item: OrderItemFormData = {
      productId: 'p1',
      productCode: 'P1',
      productName: 'Product 1',
      stock: [
        {
          warehouseId: 'wh1',
          warehouseCode: 'WH1',
          warehouseName: 'WH1',
          quantity: 10,
          reserved: 3,
          available: 7,
        },
        {
          warehouseId: 'wh2',
          warehouseCode: 'WH2',
          warehouseName: 'WH2',
          quantity: 20,
          reserved: 5,
          available: 15,
        },
      ],
      quantity: 1,
      unitPrice: 100,
      warehouseAllocations: [],
    };
    expect(component.getItemTotalAvailable(item)).toBe(22);
  });

  it('should detect over-allocated item', () => {
    const item: OrderItemFormData = {
      productId: 'p1',
      productCode: 'P1',
      productName: 'Product 1',
      stock: [
        {
          warehouseId: 'wh1',
          warehouseCode: 'WH1',
          warehouseName: 'WH1',
          quantity: 10,
          reserved: 0,
          available: 10,
        },
      ],
      quantity: 15,
      unitPrice: 100,
      warehouseAllocations: [],
    };
    expect(component.isItemOverAllocated(item)).toBe(true);
  });

  it('should not detect over-allocated item when quantity is within available', () => {
    const item: OrderItemFormData = {
      productId: 'p1',
      productCode: 'P1',
      productName: 'Product 1',
      stock: [
        {
          warehouseId: 'wh1',
          warehouseCode: 'WH1',
          warehouseName: 'WH1',
          quantity: 10,
          reserved: 0,
          available: 10,
        },
      ],
      quantity: 5,
      unitPrice: 100,
      warehouseAllocations: [],
    };
    expect(component.isItemOverAllocated(item)).toBe(false);
  });

  it('should use the single warehouse when the item has no allocation', () => {
    recreateWithSingleWarehouse({ id: 'wh1', code: 'WH1', name: 'Warehouse 1' });

    expect(component.warehouseForItem(mockAllocationItem([]))).toEqual({
      id: 'wh1',
      code: 'WH1',
      name: 'Warehouse 1',
    });
  });

  it('should use the single warehouse when the item has a single allocation', () => {
    recreateWithSingleWarehouse({ id: 'wh1', code: 'WH1', name: 'Warehouse 1' });

    expect(component.warehouseForItem(mockAllocationItem([allocation('wh1')]))).not.toBeNull();
  });

  it('should fall back to the dialog when the item has several allocations', () => {
    recreateWithSingleWarehouse({ id: 'wh1', code: 'WH1', name: 'Warehouse 1' });

    expect(
      component.warehouseForItem(mockAllocationItem([allocation('wh1'), allocation('wh2')])),
    ).toBeNull();
  });

  it('should fall back to the dialog without a single warehouse', () => {
    expect(component.warehouseForItem(mockAllocationItem([]))).toBeNull();
  });
});

describe('LinesItemsTableComponent - with items', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: LinesItemsTableComponent;

  const mockItems: OrderItemFormData[] = [
    {
      productId: 'p1',
      productCode: 'P1',
      productName: 'Product One',
      stock: [],
      quantity: 2,
      unitPrice: 100,
      warehouseAllocations: [],
    },
    {
      productId: 'p2',
      productCode: 'P2',
      productName: 'Product Two',
      stock: [],
      quantity: 3,
      unitPrice: 50,
      warehouseAllocations: [],
    },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(HostComponent);
    hostComponent = fixture.componentInstance;
    hostComponent.items = mockItems;
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  });

  it('should calculate total from items', () => {
    expect(component.total()).toBe(350);
  });

  it('should compute excludedProductIds from items', () => {
    const excluded = component.excludedProductIds();
    expect(excluded.has('p1')).toBe(true);
    expect(excluded.has('p3')).toBe(false);
  });

  it('should resolve product name from item data', () => {
    expect(component.resolveProductName('p1')).toBe('P1 — Product One');
  });

  it('should remove item and emit updated items', () => {
    component.removeItem(0);
    expect(hostComponent.onItemsChange).toHaveBeenCalledWith([
      expect.objectContaining({ productId: 'p2' }),
    ]);
  });
});

describe('LinesItemsTableComponent - invoice context', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: LinesItemsTableComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(HostComponent);
    hostComponent = fixture.componentInstance;
    hostComponent.context = 'invoice';
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  });

  it('should have titleLabel for invoice context', () => {
    expect(component.titleLabel()).toBe('sales.orders.invoiceLines');
  });

  it('should have totalLabel for invoice context', () => {
    expect(component.totalLabel()).toBe('sales.orders.invoiceTotal');
  });
});

describe('LinesItemsTableComponent - with customerId', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: LinesItemsTableComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(HostComponent);
    hostComponent = fixture.componentInstance;
    hostComponent.customerId = 'c1';
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  });

  it('should open picker with customerId', () => {
    const selection = TestBed.inject(RecordSelectionService);
    const openSpy = vi.spyOn(selection, 'open');
    component.openPicker();
    expect(openSpy).toHaveBeenCalledWith('/catalog/products', expect.any(Object));
  });
});

describe('LinesItemsTableComponent - with products', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: LinesItemsTableComponent;

  const mockItems: OrderItemFormData[] = [
    {
      productId: 'p1',
      productCode: '',
      productName: '',
      stock: undefined as any,
      quantity: 1,
      unitPrice: 100,
      warehouseAllocations: [],
    },
  ];

  const mockProducts: ProductList[] = [
    { id: 'p1', code: 'PC', name: 'Product From List', stockTotal: 15, active: true },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(HostComponent);
    hostComponent = fixture.componentInstance;
    hostComponent.items = mockItems;
    hostComponent.products = mockProducts;
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  });

  it('should resolve product name from products list when item lacks name', () => {
    expect(component.resolveProductName('p1')).toBe('PC — Product From List');
  });

  it('should resolve product stock from products list', () => {
    expect(component.resolveProductStock('p1')).toBe(15);
  });
});

describe('LinesItemsTableComponent - with stock items', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: LinesItemsTableComponent;

  const mockItems: OrderItemFormData[] = [
    {
      productId: 'p1',
      productCode: 'P1',
      productName: 'Product 1',
      stock: [
        {
          warehouseId: 'wh1',
          warehouseCode: 'WH1',
          warehouseName: 'WH1',
          quantity: 10,
          reserved: 0,
          available: 10,
        },
        {
          warehouseId: 'wh2',
          warehouseCode: 'WH2',
          warehouseName: 'WH2',
          quantity: 20,
          reserved: 0,
          available: 20,
        },
      ],
      quantity: 1,
      unitPrice: 100,
      warehouseAllocations: [],
    },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(HostComponent);
    hostComponent = fixture.componentInstance;
    hostComponent.items = mockItems;
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  });

  it('should resolve product stock from item stock', () => {
    expect(component.resolveProductStock('p1')).toBe(30);
  });
});

describe('LinesItemsTableComponent - allocation popover', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: LinesItemsTableComponent;

  const mockItem: OrderItemFormData = {
    productId: 'p1',
    productCode: 'P1',
    productName: 'Product 1',
    stock: [
      {
        warehouseId: 'wh1',
        warehouseCode: 'WH1',
        warehouseName: 'Warehouse 1',
        quantity: 30,
        reserved: 5,
        available: 25,
      },
      {
        warehouseId: 'wh2',
        warehouseCode: 'WH2',
        warehouseName: 'Warehouse 2',
        quantity: 20,
        reserved: 0,
        available: 20,
      },
    ],
    quantity: 10,
    unitPrice: 100,
    warehouseAllocations: [
      {
        warehouseId: 'wh1',
        warehouseCode: 'WH1',
        warehouseName: 'Warehouse 1',
        available: 25,
        allocated: 5,
      },
      {
        warehouseId: 'wh2',
        warehouseCode: 'WH2',
        warehouseName: 'Warehouse 2',
        available: 20,
        allocated: 5,
      },
    ],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(HostComponent);
    hostComponent = fixture.componentInstance;
    hostComponent.items = [mockItem];
    hostComponent.customerId = 'c1';
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  });

  it('should build the allocation entries for the item', () => {
    const entries = component.allocationEntriesFor(hostComponent.items[0])();

    expect(entries).toHaveLength(2);
    expect(entries[0].available).toBe(25);
  });

  it('should confirm allocations and emit itemsChange', () => {
    component.onAllocationSaved(0, [
      {
        warehouseId: 'wh1',
        warehouseCode: 'WH1',
        warehouseName: 'WH1',
        quantity: 30,
        reserved: 5,
        available: 25,
        allocated: 10,
      },
      {
        warehouseId: 'wh2',
        warehouseCode: 'WH2',
        warehouseName: 'WH2',
        quantity: 20,
        reserved: 0,
        available: 20,
        allocated: 5,
      },
    ]);
    expect(hostComponent.onItemsChange).toHaveBeenCalled();
    const emitted = hostComponent.onItemsChange.mock.calls[0][0];
    expect(emitted[0].quantity).toBe(15);
    expect(emitted[0].warehouseAllocations).toHaveLength(2);
  });

  it('should not confirm allocations for an unknown line', () => {
    component.onAllocationSaved(99, []);
    expect(hostComponent.onItemsChange).not.toHaveBeenCalled();
  });

  it('hides warehouses without stock in order and invoice allocation dialogs', () => {
    const itemWithEmptyWarehouse: OrderItemFormData = {
      ...mockItem,
      stock: [
        ...mockItem.stock!,
        {
          warehouseId: 'wh3',
          warehouseCode: 'WH3',
          warehouseName: 'Warehouse 3',
          quantity: 0,
          reserved: 0,
          available: 0,
        },
      ],
    };
    for (const context of ['order', 'invoice'] as const) {
      const contextFixture = TestBed.createComponent(HostComponent);
      contextFixture.componentInstance.context = context;
      contextFixture.componentInstance.items = [itemWithEmptyWarehouse];
      contextFixture.detectChanges();
      const contextComponent = contextFixture.debugElement.children[0]
        .componentInstance as LinesItemsTableComponent;

      expect(contextComponent.allocationEntriesFor(itemWithEmptyWarehouse)()).toHaveLength(2);
      expect(contextComponent.allocationDialogEntriesFor(itemWithEmptyWarehouse)()).toHaveLength(2);
    }
  });

  it('keeps warehouses without stock in purchase and quote allocation dialogs', () => {
    const itemWithEmptyWarehouse: OrderItemFormData = {
      ...mockItem,
      stock: [
        ...mockItem.stock!,
        {
          warehouseId: 'wh3',
          warehouseCode: 'WH3',
          warehouseName: 'Warehouse 3',
          quantity: 0,
          reserved: 0,
          available: 0,
        },
      ],
    };
    for (const context of ['purchase', 'quote'] as const) {
      const contextFixture = TestBed.createComponent(HostComponent);
      contextFixture.componentInstance.context = context;
      contextFixture.componentInstance.items = [itemWithEmptyWarehouse];
      contextFixture.detectChanges();
      const contextComponent = contextFixture.debugElement.children[0]
        .componentInstance as LinesItemsTableComponent;

      expect(contextComponent.allocationEntriesFor(itemWithEmptyWarehouse)()).toHaveLength(3);
      expect(contextComponent.allocationDialogEntriesFor(itemWithEmptyWarehouse)()).toHaveLength(3);
    }
  });

  it('keeps an allocated warehouse even when its available stock is zero', () => {
    const itemWithExistingAllocation: OrderItemFormData = {
      ...mockItem,
      stock: [
        ...mockItem.stock!,
        {
          warehouseId: 'wh3',
          warehouseCode: 'WH3',
          warehouseName: 'Warehouse 3',
          quantity: 5,
          reserved: 5,
          available: 0,
        },
      ],
      warehouseAllocations: [
        ...(mockItem.warehouseAllocations ?? []),
        {
          warehouseId: 'wh3',
          warehouseCode: 'WH3',
          warehouseName: 'Warehouse 3',
          available: 0,
          allocated: 5,
        },
      ],
    };

    expect(component.allocationEntriesFor(itemWithExistingAllocation)()).toHaveLength(3);
    expect(component.allocationDialogEntriesFor(itemWithExistingAllocation)()).toHaveLength(3);
  });

  it('should merge existing items when products added', () => {
    const newItems: ProductPickerSelection[] = [
      {
        product: {
          id: 'p2',
          code: 'P2',
          name: 'Product 2',
          categoryName: 'Category',
          active: true,
          price: 50,
          totalStock: 0,
          stockItems: [],
        },
        quantity: 2,
        unitPrice: 50,
        allocations: [],
      },
    ];
    component.onProductsAdded(newItems);
    expect(hostComponent.onItemsChange).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ productId: 'p1' }),
        expect.objectContaining({ productId: 'p2' }),
      ]),
    );
  });
});

describe('LinesItemsTableComponent - lot stock limits', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: LinesItemsTableComponent;

  const lotItem: OrderItemFormData = {
    productId: 'p1',
    productCode: 'P1',
    productName: 'Product 1',
    stock: [
      {
        warehouseId: 'wh1',
        warehouseCode: 'WH1',
        warehouseName: 'WH1',
        quantity: 30,
        reserved: 0,
        available: 30,
      },
    ],
    quantity: 30,
    unitPrice: 100,
    warehouseAllocations: [
      {
        warehouseId: 'wh1',
        warehouseCode: 'WH1',
        warehouseName: 'WH1',
        available: 30,
        allocated: 30,
      },
    ],
    baseUnit: 'UNIT',
    sellByLot: false,
    lotType: 'BOX',
    unitsPerLot: 10,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(HostComponent);
    hostComponent = fixture.componentInstance;
    hostComponent.items = [lotItem];
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  });

  it('starts at one lot when switching to lot mode', () => {
    component.onLotModeChange(lotItem, true);

    const emitted = hostComponent.onItemsChange.mock.calls[0][0] as OrderItemFormData[];
    expect(emitted[0].sellByLot).toBe(true);
    expect(emitted[0].quantity).toBe(1);
    expect(emitted[0].warehouseAllocations[0].allocated).toBe(1);
  });

  it('starts at one unit when switching back to unit mode', () => {
    const allocatedItem: OrderItemFormData = {
      ...lotItem,
      quantity: 3,
      sellByLot: true,
      warehouseAllocations: [{ ...lotItem.warehouseAllocations[0], allocated: 3 }],
    };
    hostComponent.items = [allocatedItem];
    fixture.detectChanges();

    component.onLotModeChange(allocatedItem, false);

    const emitted = hostComponent.onItemsChange.mock.calls[0][0] as OrderItemFormData[];
    expect(emitted[0].sellByLot).toBe(false);
    expect(emitted[0].quantity).toBe(1);
    expect(emitted[0].warehouseAllocations[0].allocated).toBe(1);
  });

  it('detects over-allocation using base quantities in lot mode', () => {
    expect(component.isItemOverAllocated({ ...lotItem, sellByLot: true, quantity: 3 })).toBe(false);
    expect(component.isItemOverAllocated({ ...lotItem, sellByLot: true, quantity: 4 })).toBe(true);
  });

  it('starts at one lot and updates the lot price', () => {
    const smallItem: OrderItemFormData = {
      ...lotItem,
      quantity: 1,
      warehouseAllocations: [{ ...lotItem.warehouseAllocations[0], allocated: 1 }],
    };
    hostComponent.items = [smallItem];
    fixture.detectChanges();

    component.onLotModeChange(smallItem, true);

    const emitted = hostComponent.onItemsChange.mock.calls[0][0] as OrderItemFormData[];
    expect(emitted[0].quantity).toBe(1);
    expect(emitted[0].warehouseAllocations[0].allocated).toBe(1);
    expect(emitted[0].unitPrice).toBe(1000);
  });

  it('shows whole lots as available stock in the allocation input', () => {
    const entries = component.allocationEntriesFor({
      ...lotItem,
      sellByLot: true,
      quantity: 1,
      warehouseAllocations: [{ ...lotItem.warehouseAllocations[0], allocated: 1 }],
    })();

    expect(entries[0].available).toBe(3);
    expect(Number.isInteger(entries[0].available)).toBe(true);
  });
});

describe('LinesItemsTableComponent - quote context', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: LinesItemsTableComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(HostComponent);
    hostComponent = fixture.componentInstance;
    hostComponent.context = 'quote';
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  });

  it('should use the quote translations', () => {
    expect(component.titleLabel()).toBe('sales.quotes.quoteLines');
    expect(component.totalLabel()).toBe('sales.quotes.quoteTotal');
  });
});

const purchaseLine = (allocations: WarehouseAllocation[]): PurchaseLineFormData => ({
  productId: 'p1',
  productCode: 'P1',
  productName: 'Product 1',
  quantity: 2,
  unitCost: 100,
  stock: [],
  warehouseAllocations: allocations,
});

@Component({
  template: `<app-lines-items-table
    context="purchase"
    [items]="items"
    [readonly]="readonly"
    [singleWarehouse]="singleWarehouse"
    (itemsChange)="onItemsChange($event)"
  />`,
  imports: [LinesItemsTableComponent],
})
class PurchaseHostComponent {
  items: PurchaseLineFormData[] = [purchaseLine([])];
  readonly = false;
  singleWarehouse: SingleWarehouseContext | null = null;
  onItemsChange = vi.fn();
}

describe('LinesItemsTableComponent - purchase context', () => {
  let component: LinesItemsTableComponent;
  let host: PurchaseHostComponent;

  const build = (warehouse: SingleWarehouseContext | null): void => {
    const fixture: ComponentFixture<PurchaseHostComponent> =
      TestBed.createComponent(PurchaseHostComponent);
    host = fixture.componentInstance;
    host.singleWarehouse = warehouse;
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PurchaseHostComponent],
      providers: [{ provide: CompanyUnitsService, useValue: companyUnitsMock() }],
      schemas: [NO_ERRORS_SCHEMA],
    });
  });

  it('should expose the purchase title and empty state labels', () => {
    build(null);

    expect(component.titleLabel()).toBe('procurement.purchases.purchaseLines2');
    expect(component.emptyTitleLabel()).toBe('procurement.purchases.noPurchaseLines');
    expect(component.emptyMessageLabel()).toBe('procurement.purchases.addProductsToThePurchase');
  });

  it('should total purchase lines using unit cost', () => {
    build(null);

    expect(component.total()).toBe(200);
    expect(component.unitPriceLabel()).toBe('procurement.purchases.unitCost');
  });

  it('should never flag purchase lines as over allocated', () => {
    build(null);

    expect(component.isItemOverAllocated(purchaseLine([]))).toBe(false);
  });

  it('should expose the single warehouse for a purchase line without allocations', () => {
    build({ id: 'wh1', code: 'WH1', name: 'Warehouse 1' });

    expect(component.warehouseForItem(purchaseLine([]))).toEqual({
      id: 'wh1',
      code: 'WH1',
      name: 'Warehouse 1',
    });
  });

  it('should fall back to the dialog when the purchase line has several allocations', () => {
    build({ id: 'wh1', code: 'WH1', name: 'Warehouse 1' });

    expect(
      component.warehouseForItem(purchaseLine([allocation('wh1'), allocation('wh2')])),
    ).toBeNull();
  });

  it('should allow lot mode for purchase lines with lot data', () => {
    build(null);

    expect(
      component.canSellByLot({
        ...purchaseLine([]),
        baseUnit: 'UNIT',
        sellByLot: true,
        lotType: 'BAG',
        unitsPerLot: 10,
      }),
    ).toBe(true);
  });

  it('should build purchase lines with unit cost when products are added', () => {
    build(null);

    component.onProductsAdded([
      {
        product: {
          id: 'p2',
          code: 'P2',
          name: 'Product 2',
          categoryName: 'Category',
          active: true,
          price: 50,
          totalStock: 5,
          stockItems: [],
        },
        quantity: 1,
        unitPrice: 50,
        allocations: [],
      },
    ]);

    const emitted = host.onItemsChange.mock.calls[0][0] as PurchaseLineFormData[];

    expect(emitted.at(-1)).toEqual(expect.objectContaining({ productId: 'p2', unitCost: 50 }));
  });
});
