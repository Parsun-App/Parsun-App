export interface PendingPaymentSummary {
  id: string;
  amount: number;
  status: string;
  registeredAt: string;
}

export const DEFAULT_DEBT_INVOICE_STATUSES = ['PENDING_PAYMENT', 'PARTIALLY_PAID'] as const;

export interface CustomerInvoiceDebt {
  invoiceId: string;
  invoiceNumber: string;
  status: string;
  displayStatus: string;
  invoiceDate: string;
  dueDate?: string;
  subtotal: number;
  returnedTotal: number;
  totalPaid: number;
  creditApplied: number;
  debitApplied: number;
  total: number;
  balance: number;
  realBalance: number;
  pendingPayment: PendingPaymentSummary | null;
  merchantId: string | null;
  merchantName: string | null;
  lineCount: number;
  hasDeliveryFile: boolean | null;
}
