import { provideRouter } from '@angular/router';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { LookupItem } from '@core/layouts/models/lookup-definition.model';
import { ProductPickerItem } from '@shared/components/product-picker-dialog/product-picker.models';
import { WarehouseStockTransferDialogComponent } from '@features/inventory/warehouses/components/warehouse-stock-transfer-dialog/warehouse-stock-transfer-dialog.component';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';
import { WarehouseStockProductLookupService } from '@features/inventory/warehouses/services/application/warehouse-stock-product-lookup.service';

function lookupItem(id: string, name: string, totalStock = 10): LookupItem {
  const product: ProductPickerItem = {
    id,
    code: id.toUpperCase(),
    name,
    categoryName: '',
    active: true,
    price: 10,
    totalStock,
    stockItems: [],
  };
  return { id, label: name, description: product.code, data: product };
}

describe('WarehouseStockTransferDialogComponent', () => {
  let fixture: ComponentFixture<WarehouseStockTransferDialogComponent>;
  let component: WarehouseStockTransferDialogComponent;
  const warehouseService = {
    getStock: vi.fn().mockReturnValue(
      of([
        { productId: 'p1', productName: 'Motor', composite: false, quantity: 10 },
        { productId: 'p2', productName: 'Cable', composite: false, quantity: 5 },
      ]),
    ),
    transferStock: vi.fn().mockReturnValue(of(undefined)),
  };
  const selection = { open: vi.fn() };
  const confirmation = {
    confirm: vi.fn((options: { accept?: () => void }) => options.accept?.()),
  };
  const lookup = {
    stockLoader: vi.fn(() => () => of({ items: [], total: 0 })),
    warehouseLoader: vi.fn(() => () => of({ items: [], total: 0 })),
    destinationStock: vi.fn(() => of(new Map<string, number>())),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    confirmation.confirm.mockImplementation((options: { accept?: () => void }) =>
      options.accept?.(),
    );
    TestBed.configureTestingModule({
      imports: [WarehouseStockTransferDialogComponent],
      providers: [
        provideRouter([]),
        { provide: AuthorizationService, useValue: { can: () => true } },
        { provide: WarehouseApplicationService, useValue: warehouseService },
        { provide: RecordSelectionService, useValue: selection },
        { provide: WarehouseStockProductLookupService, useValue: lookup },
        { provide: ConfirmationService, useValue: confirmation },
        MessageService,
      ],
    });
    fixture = TestBed.createComponent(WarehouseStockTransferDialogComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('warehouseId', 'wh-1');
    fixture.componentRef.setInput('warehouseName', 'Central');
  });

  it('loads source warehouse stock when opened', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    expect(warehouseService.getStock).toHaveBeenCalledWith('wh-1');
    expect(component.stock()).toHaveLength(2);
    expect(component.lines.length).toBe(0);
  });

  it('opens the destination warehouse lookup without the source warehouse', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    component.openDestinationWarehousePicker();

    expect(lookup.warehouseLoader).toHaveBeenCalledWith('wh-1');
    expect(selection.open).toHaveBeenCalledWith(
      '/inventory/warehouses',
      expect.objectContaining({ multiple: false }),
    );
  });

  it('uses the stock returned by the lookup for products outside the loaded page', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.onProductsPicked([lookupItem('p-outside-page', 'Lejano', 7)]);

    expect(component.availableStock('p-outside-page')).toBe(7);
  });

  it('selects the destination warehouse from the lookup result', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.openDestinationWarehousePicker();
    const options = selection.open.mock.calls[0][1] as {
      onConfirm: (items: readonly LookupItem[]) => void;
    };
    options.onConfirm([{ id: 'wh-2', label: 'Sucursal', description: '' }]);

    expect(component.form.controls.destinationWarehouseId.value).toBe('wh-2');
    expect(component.destinationWarehouseName()).toBe('Sucursal');
  });

  it('requires a destination warehouse before picking products', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    component.openProductPicker(0);

    expect(selection.open).not.toHaveBeenCalled();
  });

  it('opens the product lookup once a destination warehouse is selected', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.form.controls.destinationWarehouseId.setValue('wh-2');

    component.openProductPicker(0);

    expect(selection.open).toHaveBeenCalledWith(
      '/catalog/products',
      expect.objectContaining({ multiple: true }),
    );
  });

  it('opens the product lookup on the empty line when adding a product', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.form.controls.destinationWarehouseId.setValue('wh-2');

    component.addProduct();

    expect(component.lines.length).toBe(0);
    expect(selection.open).toHaveBeenCalledWith(
      '/catalog/products',
      expect.objectContaining({ multiple: true }),
    );
  });

  it('adds multiple selected products as separate lines', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    component.onProductsPicked([lookupItem('p1', 'Motor'), lookupItem('p2', 'Cable')]);

    expect(component.lines.length).toBe(2);
    expect(component.lines.at(0).get('productId')?.value).toBe('p1');
    expect(component.lines.at(1).get('productId')?.value).toBe('p2');
  });

  it('submits multiple products to the destination warehouse', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.onProductsPicked([lookupItem('p1', 'Motor'), lookupItem('p2', 'Cable')]);
    component.form.controls.destinationWarehouseId.setValue('wh-2');
    component.lines.at(0).patchValue({ quantity: 4 });
    component.lines.at(1).patchValue({ quantity: 2 });
    component.form.controls.notes.setValue(' Reposición ');

    component.submit();

    expect(warehouseService.transferStock).toHaveBeenCalledWith('wh-1', {
      destinationWarehouseId: 'wh-2',
      items: [
        { productId: 'p1', quantity: 4 },
        { productId: 'p2', quantity: 2 },
      ],
      notes: 'Reposición',
    });
  });

  it('requires notes before submitting a transfer', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.onProductsPicked([lookupItem('p1', 'Motor')]);
    component.form.controls.destinationWarehouseId.setValue('wh-2');
    component.lines.at(0).patchValue({ quantity: 4 });
    component.form.controls.notes.setValue('   ');

    component.submit();

    expect(warehouseService.transferStock).not.toHaveBeenCalled();
  });

  it('loads destination stock and calculates resulting stock after the transfer', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.form.controls.destinationWarehouseId.setValue('wh-2');
    lookup.destinationStock.mockReturnValue(of(new Map([['p1', 5]])));

    component.onProductsPicked([lookupItem('p1', 'Motor', 10)]);
    component.lines.at(0).patchValue({ quantity: 4 });

    expect(lookup.destinationStock).toHaveBeenCalledWith('wh-2', ['p1']);
    expect(component.destinationStock('p1')).toBe(5);
    expect(component.sourceResultingStock(0)).toBe(6);
    expect(component.destinationResultingStock(0)).toBe(9);
  });

  it('reloads destination stock when the destination warehouse changes', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.form.controls.destinationWarehouseId.setValue('wh-2');
    component.onProductsPicked([lookupItem('p1', 'Motor', 10)]);
    lookup.destinationStock.mockReturnValue(of(new Map([['p1', 3]])));

    component.openDestinationWarehousePicker();
    const options = selection.open.mock.calls.at(-1)![1] as {
      onConfirm: (items: readonly LookupItem[]) => void;
    };
    options.onConfirm([{ id: 'wh-3', label: 'Sucursal', description: '' }]);

    expect(lookup.destinationStock).toHaveBeenLastCalledWith('wh-3', ['p1']);
    expect(component.destinationStock('p1')).toBe(3);
  });

  it('asks for confirmation before changing destination with selected products', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.form.controls.destinationWarehouseId.setValue('wh-2');
    component.onProductsPicked([lookupItem('p1', 'Motor', 10)]);
    component.openDestinationWarehousePicker();
    const options = selection.open.mock.calls.at(-1)![1] as {
      onConfirm: (items: readonly LookupItem[]) => void;
    };

    options.onConfirm([{ id: 'wh-3', label: 'Sucursal', description: '' }]);

    expect(confirmation.confirm).toHaveBeenCalledOnce();
    expect(confirmation.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'inventory.warehouses.changeDestinationWarehouseMessage',
      }),
    );
    expect(component.form.controls.destinationWarehouseId.value).toBe('wh-3');
  });

  it('keeps the destination when the change confirmation is rejected', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.form.controls.destinationWarehouseId.setValue('wh-2');
    component.onProductsPicked([lookupItem('p1', 'Motor', 10)]);
    component.openDestinationWarehousePicker();
    const options = selection.open.mock.calls.at(-1)![1] as {
      onConfirm: (items: readonly LookupItem[]) => void;
    };
    confirmation.confirm.mockImplementationOnce(() => undefined);

    options.onConfirm([{ id: 'wh-3', label: 'Sucursal', description: '' }]);

    expect(component.form.controls.destinationWarehouseId.value).toBe('wh-2');
  });

  it('blocks transfers exceeding the available stock', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.onProductsPicked([lookupItem('p1', 'Motor')]);
    component.form.controls.destinationWarehouseId.setValue('wh-2');
    component.lines.at(0).patchValue({ quantity: 11 });

    expect(component.exceedsAvailable(0)).toBe(true);
    expect(component.hasExceededAvailable()).toBe(true);
    component.submit();

    expect(warehouseService.transferStock).not.toHaveBeenCalled();
  });
});
