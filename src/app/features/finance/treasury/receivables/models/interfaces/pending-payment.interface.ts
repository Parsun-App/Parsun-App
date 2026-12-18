export interface PendingPayment {
  id: string;
  paymentNumber: string;
  customerId: string;
  customerName: string;
  amount: number;
  paymentMethodName: string;
  status: string;
  source: string;
  paymentDate: string;
  createdAt: string;
  invoiceNumber: string | null;
  invoiceCount?: number;
  voucherUrl: string | null;
  referenceNumber?: string;
  notes?: string;
  createdByName?: string;
}
