import { PaymentType } from '@features/sales/invoices/invoices/models/enums/payment-type.enum';

export interface InvoiceLineCreate {
  productId: string;
  sellByLot?: boolean;
  quantity: number;
  unitPrice: number;
  warehouseAllocations: { warehouseId: string; allocated: number }[];
}

export interface InvoiceCreate {
  customerId: string;
  issueDate?: string;
  orders?: string[];
  quotes?: string[];
  paymentType: PaymentType;
  notes?: string;
  useBalance?: boolean;
  balanceAmount?: number;
  paymentMethodId?: string;
  lines: InvoiceLineCreate[];
}

export interface InvoiceBulkCreate {
  customerIds: string[];
  paymentType: PaymentType;
  issueDate?: string;
  notes?: string;
  lines: InvoiceLineCreate[];
}

export interface InvoiceBulkItem {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  paymentType: PaymentType;
  issueDate: string;
  dueDate: string;
}

export interface InvoiceBulkResponse {
  invoices: InvoiceBulkItem[];
}
