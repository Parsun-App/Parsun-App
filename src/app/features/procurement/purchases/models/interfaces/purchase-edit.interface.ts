import { PurchasePaymentType } from '@features/procurement/purchases/models/interfaces/purchase-list.interface';

export interface PurchaseLineAllocationEdit {
  warehouseId: string;
  quantity: number;
}

export interface PurchaseLineEdit {
  id?: string;
  productId: string;
  sellByLot?: boolean;
  productName?: string;
  productCode?: string;
  quantity: number;
  unitCost: number;
  warehouseAllocations: PurchaseLineAllocationEdit[];
}

export interface PurchaseEdit {
  warehouseId?: string;
  notes: string | null;
  paymentType?: PurchasePaymentType;
  issueDate?: string;
  dueDate?: string;
  lines: PurchaseLineEdit[];
}
