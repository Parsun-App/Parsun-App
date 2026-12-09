import { OrderProductStockItem } from '@features/sales/orders/models/interfaces/order-product.interface';
import { WarehouseAllocation } from '@features/sales/orders/models/interfaces/order-item-allocation.interface';
import { LotType } from '@core/units/lot.models';

export interface OrderFormData {
  customerId: string;
  customerAlias: string;
  customerLegalName: string;
  notes: string;
  items: OrderItemFormData[];
  quoteIds?: string[];
}

export interface OrderItemFormData {
  productId: string;
  productCode: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  stock: OrderProductStockItem[];
  warehouseAllocations: WarehouseAllocation[];
  baseUnit?: string;
  sellByLot?: boolean;
  lotType?: LotType | null;
  unitsPerLot?: number | null;
}
