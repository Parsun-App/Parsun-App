import { LotType } from '@core/units/lot.models';
import { PurchaseStatus } from '@features/procurement/purchases/models/enums/purchase-status.enum';
import { PurchasePaymentType } from '@features/procurement/purchases/models/interfaces/purchase-list.interface';

export interface PurchaseAllocationDetail {
  warehouseId: string;
  warehouseName: string;
  warehouseCode?: string;
  allocatedQuantity: number;
}

export interface PurchaseStockItemDetail {
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
  reserved: number;
  available: number;
}

export interface PurchaseLineDetail {
  id: string;
  productId: string;
  productName: string;
  productCode: string;
  quantity: number;
  unitCost: number;
  subtotal: number;
  baseUnit?: string;
  sellByLot?: boolean;
  lotType?: LotType | null;
  unitsPerLot?: number | null;
  baseQuantity?: number;
  returnedQuantity?: number;
  allocations: PurchaseAllocationDetail[];
  stockItems: PurchaseStockItemDetail[];
}

export interface PurchaseDetails {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  supplierRif: string;
  createdBy: string;
  createdByName: string;
  status: PurchaseStatus;
  paymentType?: PurchasePaymentType;
  issueDate?: string;
  dueDate?: string;
  notes: string | null;
  subtotal: number;
  returnedTotal?: number;
  totalPaid?: number;
  balance?: number;
  confirmedAt?: string | null;
  cancelledAt?: string | null;
  cancelledReason?: string | null;
  lines: PurchaseLineDetail[];
  createdAt: string;
  updatedAt: string;
}
