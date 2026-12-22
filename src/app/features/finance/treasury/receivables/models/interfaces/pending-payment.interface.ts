export interface PaymentSplit {
  id?: string;
  paymentMethodId?: string | null;
  paymentMethodName?: string | null;
  source: string;
  amount: number;
  referenceNumber?: string | null;
  voucherUrl?: string | null;
}

export interface PendingPayment {
  id: string;
  paymentNumber: string;
  customerId: string;
  customerName: string;
  amount: number;
  balanceAmount?: number;
  cashAmount?: number;
  paymentMethodName: string;
  status: string;
  source: string;
  isAdvance?: boolean;
  paymentDate: string;
  createdAt: string;
  invoiceNumber: string | null;
  invoiceCount?: number;
  voucherUrl: string | null;
  referenceNumber?: string;
  notes?: string;
  createdByName?: string;
  paymentSplits?: PaymentSplit[];
}
