import { OrderItemFormData } from '@features/sales/orders/models/interfaces/order-form-data.interface';

export * from '@features/sales/shared/sales-line.mapper';

export interface InvoiceSourceSelection {
  orderIds: string[];
  quoteIds: string[];
  items: OrderItemFormData[];
}
