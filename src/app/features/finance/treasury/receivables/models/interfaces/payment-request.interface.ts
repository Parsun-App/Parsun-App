export interface PayInvoiceRequest {
  paymentMethodId: string;
  referenceNumber?: string;
  paymentDate: string;
  amount?: number;
  useBalance?: boolean;
  balanceAmount?: number;
  notes?: string;
  justificante?: File;
}

export interface PayCustomerDebtRequest {
  paymentMethodId: string;
  referenceNumber?: string;
  paymentDate: string;
  useBalance?: boolean;
  balanceAmount?: number;
  notes?: string;
  justificante?: File;
}

export interface PayPartialDebtRequest {
  paymentMethodId: string;
  referenceNumber?: string;
  paymentDate: string;
  amount: number;
  useBalance?: boolean;
  balanceAmount?: number;
  notes?: string;
  justificante?: File;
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
  paymentMethodId: string;
  referenceNumber?: string;
  paymentDate: string;
  notes?: string;
  justificante?: File;
}

export interface CreatedPaymentResponse {
  id: string;
  paymentNumber: string;
  customerId: string;
  amount: number;
  status: string;
  paymentMethodId: string;
  referenceNumber: string | null;
  paymentDate: string;
  notes: string | null;
  createdAt: string;
}
