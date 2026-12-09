import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { firstValueFrom, of, throwError } from 'rxjs';
import { SingleWarehouseResolverService } from '@features/inventory/warehouses/services/application/single-warehouse-resolver.service';
import { WarehouseApiService } from '@features/inventory/warehouses/services/api/warehouse-api.service';
import { CustomerApiService } from '@features/partners/customers/services/api/customer-api.service';
import { WarehouseOption } from '@features/inventory/warehouses/models/interfaces/warehouse.interfaces';
import { CustomerWarehouseAccessItem } from '@features/partners/customers/models/interfaces/customer-warehouse-access.interface';

const option = (id: string, name: string): WarehouseOption => ({ id, name });

const assignment = (warehouseId: string, warehouseName: string): CustomerWarehouseAccessItem => ({
  warehouseId,
  warehouseName,
});

describe('SingleWarehouseResolverService', () => {
  let service: SingleWarehouseResolverService;
  let warehouseApi: { getOptions: ReturnType<typeof vi.fn> };
  let customerApi: { getWarehouseAccess: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    warehouseApi = { getOptions: vi.fn() };
    customerApi = { getWarehouseAccess: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        SingleWarehouseResolverService,
        { provide: WarehouseApiService, useValue: warehouseApi },
        { provide: CustomerApiService, useValue: customerApi },
      ],
    });

    service = TestBed.inject(SingleWarehouseResolverService);
  });

  it('should resolve the only active warehouse for the company', async () => {
    warehouseApi.getOptions.mockReturnValue(of([option('wh-1', 'Principal')]));

    const result = await firstValueFrom(service.resolveForCompany());

    expect(result).toEqual({ id: 'wh-1', code: '', name: 'Principal' });
    expect(warehouseApi.getOptions).toHaveBeenCalledWith(true);
  });

  it('should return null when the company has several warehouses', async () => {
    warehouseApi.getOptions.mockReturnValue(
      of([option('wh-1', 'Principal'), option('wh-2', 'Secundario')]),
    );

    const result = await firstValueFrom(service.resolveForCompany());

    expect(result).toBeNull();
  });

  it('should resolve the single warehouse assigned to the customer with one request', async () => {
    customerApi.getWarehouseAccess.mockReturnValue(of([assignment('wh-2', 'Secundario')]));

    const result = await firstValueFrom(service.resolveForCustomer('customer-1'));

    expect(result).toEqual({ id: 'wh-2', code: '', name: 'Secundario' });
    expect(warehouseApi.getOptions).not.toHaveBeenCalled();
  });

  it('should return null without a customer id', async () => {
    const result = await firstValueFrom(service.resolveForCustomer(null));

    expect(result).toBeNull();
    expect(customerApi.getWarehouseAccess).not.toHaveBeenCalled();
    expect(warehouseApi.getOptions).not.toHaveBeenCalled();
  });

  it('should return null when options cannot be loaded', async () => {
    warehouseApi.getOptions.mockReturnValue(throwError(() => new Error('boom')));

    await expect(firstValueFrom(service.resolveForCompany())).resolves.toBeNull();
  });

  it('should return null when customer warehouses cannot be loaded', async () => {
    customerApi.getWarehouseAccess.mockReturnValue(throwError(() => new Error('forbidden')));

    const result = await firstValueFrom(service.resolveForCustomer('customer-1'));

    expect(result).toBeNull();
  });

  it('should return null when the customer has several assigned warehouses', async () => {
    customerApi.getWarehouseAccess.mockReturnValue(
      of([assignment('wh-1', 'Principal'), assignment('wh-2', 'Secundario')]),
    );

    const result = await firstValueFrom(service.resolveForCustomer('customer-1'));

    expect(result).toBeNull();
    expect(warehouseApi.getOptions).not.toHaveBeenCalled();
  });

  it('should return null when the customer has no assignment', async () => {
    customerApi.getWarehouseAccess.mockReturnValue(of([]));

    const result = await firstValueFrom(service.resolveForCustomer('customer-1'));

    expect(result).toBeNull();
    expect(warehouseApi.getOptions).not.toHaveBeenCalled();
  });

  it('should resolve the shared single warehouse for several customers', async () => {
    customerApi.getWarehouseAccess.mockReturnValue(of([assignment('wh-1', 'Principal')]));

    const result = await firstValueFrom(service.resolveForCustomers(['customer-1', 'customer-2']));

    expect(result).toEqual({ id: 'wh-1', code: '', name: 'Principal' });
    expect(customerApi.getWarehouseAccess).toHaveBeenCalledTimes(2);
  });

  it('should return null when the customers have different warehouses', async () => {
    customerApi.getWarehouseAccess.mockImplementation((customerId: string) =>
      of([assignment(customerId === 'customer-1' ? 'wh-1' : 'wh-2', 'Warehouse')]),
    );

    const result = await firstValueFrom(service.resolveForCustomers(['customer-1', 'customer-2']));

    expect(result).toBeNull();
  });

  it('should return null when any customer has several warehouses', async () => {
    customerApi.getWarehouseAccess.mockReturnValue(
      of([assignment('wh-1', 'Principal'), assignment('wh-2', 'Secundario')]),
    );

    const result = await firstValueFrom(service.resolveForCustomers(['customer-1', 'customer-2']));

    expect(result).toBeNull();
  });

  it('should reuse the single customer resolution', async () => {
    customerApi.getWarehouseAccess.mockReturnValue(of([assignment('wh-2', 'Secundario')]));

    const result = await firstValueFrom(service.resolveForCustomers(['customer-1']));

    expect(result).toEqual({ id: 'wh-2', code: '', name: 'Secundario' });
  });
});
