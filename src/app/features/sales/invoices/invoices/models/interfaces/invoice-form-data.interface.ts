import { OrderItemFormData } from '@features/sales/orders/models/interfaces/order-form-data.interface';
import { PaymentType } from '@features/sales/invoices/invoices/models/enums/payment-type.enum';

export interface InvoiceFormData {
  customerId: string;
  issueDate?: string;
  customerAlias: string;
  customerLegalName: string;
  paymentType?: PaymentType;
  creditDays?: number;
  notes: string;
  items: OrderItemFormData[];
  orderIds?: string[];
  quoteIds?: string[];
}
