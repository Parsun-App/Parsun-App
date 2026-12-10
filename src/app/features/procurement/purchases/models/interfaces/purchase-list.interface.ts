import { PurchaseStatus } from '@features/procurement/purchases/models/enums/purchase-status.enum';

export type PurchasePaymentType = 'CASH' | 'CREDIT';

export interface PurchaseList {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  status: PurchaseStatus;
  paymentType?: PurchasePaymentType | null;
  issueDate?: string;
  dueDate?: string;
  subtotal: number;
  lineCount?: number;
  createdAt: string;
}
