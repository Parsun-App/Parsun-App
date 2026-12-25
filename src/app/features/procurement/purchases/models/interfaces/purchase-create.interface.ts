import { PurchasePaymentType } from '@features/procurement/purchases/models/interfaces/purchase-list.interface';

export interface PurchaseLineAllocationCreate {
  warehouseId: string;
  quantity: number;
}

export interface PurchaseLineCreate {
  productId: string;
  sellByLot?: boolean;
  quantity: number;
  unitCost: number;
  warehouseAllocations: PurchaseLineAllocationCreate[];
}

export interface PurchaseCreate {
  supplierId: string;
  warehouseId?: string;
  paymentType?: PurchasePaymentType;
  issueDate?: string;
  dueDate?: string;
  notes: string | null;
  lines: PurchaseLineCreate[];
}
