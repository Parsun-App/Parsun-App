import { PurchaseReturnType } from '@features/procurement/purchase-returns/models/enums/purchase-return-type.enum';

export interface PurchaseReturnList {
  id: string;
  returnNumber: string;
  purchaseId: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  returnType: PurchaseReturnType;
  reason: string;
  total: number;
  lineCount: number;
  createdAt: string;
  status: string;
}

export interface PurchaseReturnAllocation {
  warehouseId: string;
  warehouseName: string;
  allocated: number;
}

export interface PurchaseReturnLine {
  purchaseLineId: string;
  productId: string;
  productName?: string;
  productCode?: string;
  quantity: number;
  unitCost: number;
  subtotal: number;
  allocations: PurchaseReturnAllocation[];
}

export interface PurchaseReturnDetail {
  id: string;
  returnNumber: string;
  purchaseId: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  supplierRif: string;
  returnType: PurchaseReturnType;
  reason: string;
  total: number;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  status: string;
  cancelledReason?: string;
  cancelledAt?: string;
  lines: PurchaseReturnLine[];
}

export interface PurchaseReturnAllocationCreate {
  warehouseId: string;
  allocated: number;
}

export interface PurchaseReturnLineCreate {
  purchaseLineId: string;
  productId: string;
  quantity: number;
  unitCost: number;
  subtotal: number;
  allocations: PurchaseReturnAllocationCreate[];
}

export interface PurchaseReturnCreate {
  purchaseId: string;
  returnType: PurchaseReturnType;
  reason: string;
  lines: PurchaseReturnLineCreate[];
}

export interface PurchaseReturnCancelRequest {
  reason: string;
  confirmationPassword: string;
}
