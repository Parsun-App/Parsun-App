import { OrderProductStockItem } from '@features/sales/orders/models/interfaces/order-product.interface';
import { WarehouseAllocation } from '@features/sales/orders/models/interfaces/order-item-allocation.interface';
import { LotType } from '@core/units/lot.models';
import { LookupDetail } from '@core/layouts/models/lookup-definition.model';

export interface PurchaseFormData {
  supplierId: string;
  warehouseId?: string;
  supplierName: string;
  supplierRif: string;
  paymentType?: 'CASH' | 'CREDIT';
  issueDate?: string;
  dueDate?: string;
  notes: string;
  items: PurchaseLineFormData[];
}

export interface PurchaseLineFormData {
  productId: string;
  productCode: string;
  productName: string;
  quantity: number;
  unitCost: number;
  stock: OrderProductStockItem[];
  warehouseAllocations: WarehouseAllocation[];
  baseUnit?: string;
  sellByLot?: boolean;
  lotType?: LotType | null;
  unitsPerLot?: number | null;
  stockDetail?: LookupDetail;
}
