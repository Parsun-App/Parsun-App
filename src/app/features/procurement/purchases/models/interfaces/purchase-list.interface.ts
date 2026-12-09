import { PurchaseStatus } from '@features/procurement/purchases/models/enums/purchase-status.enum';

export interface PurchaseList {
  id: string;
  purchaseNumber: string;
  supplierName: string;
  supplierRif: string;
  status: PurchaseStatus;
  paymentType?: string | null;
  subtotal: number;
  createdAt: string;
}
