import { describe, it, expect } from 'vitest';
import type { CustomerWarehouseAccessItem } from '@features/partners/customers/models/interfaces/customer-warehouse-access.interface';

describe('CustomerWarehouseAccessItem interface', () => {
  it('should expose only the minimal warehouse properties', () => {
    const item: CustomerWarehouseAccessItem = {
      warehouseId: 'wh-001',
      warehouseName: 'Main Warehouse',
    };

    expect(item.warehouseId).toBe('wh-001');
    expect(item.warehouseName).toBe('Main Warehouse');
  });
});
