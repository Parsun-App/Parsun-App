export interface PaymentSplitRequest {
  paymentMethodId: string | null;
  amount: number;
  referenceNumber?: string;
  voucherIndex?: number;
  file?: File | null;
}

export interface PayInvoiceRequest {
  paymentMethodId?: string;
  referenceNumber?: string;
  paymentDate: string;
  amount?: number;
  useBalance?: boolean;
  balanceAmount?: number;
  notes?: string;
  justificante?: File;
  paymentSplits?: PaymentSplitRequest[];
}

export interface PayCustomerDebtRequest {
  paymentMethodId?: string;
  referenceNumber?: string;
  paymentDate: string;
  amount?: number;
  useBalance?: boolean;
  balanceAmount?: number;
  notes?: string;
  justificante?: File;
  paymentSplits?: PaymentSplitRequest[];
}

export interface PayPartialDebtRequest {
  paymentMethodId?: string;
  referenceNumber?: string;
  paymentDate: string;
  amount: number;
  useBalance?: boolean;
  balanceAmount?: number;
  notes?: string;
  justificante?: File;
  paymentSplits?: PaymentSplitRequest[];
}

export interface PaymentTargetRequest {
  invoiceId: string;
  amount: number;
}

export interface CreatePaymentRequest {
  customerId: string;
  targetInvoiceId?: string;
  targets?: PaymentTargetRequest[];
  status: 'PENDING';
  amount: number;
  balanceAmount?: number;
  paymentMethodId?: string;
  referenceNumber?: string;
  paymentDate: string;
  notes?: string;
  justificante?: File;
  paymentSplits?: PaymentSplitRequest[];
}

export interface CreatedPaymentResponse {
  id: string;
  paymentNumber: string;
  customerId: string;
  amount: number;
  status: string;
  paymentMethodId?: string;
  referenceNumber: string | null;
  paymentDate: string;
  notes: string | null;
  createdAt: string;
}
