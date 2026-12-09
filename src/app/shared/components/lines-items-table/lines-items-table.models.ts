import { OrderItemFormData } from '@features/sales/orders/models/interfaces/order-form-data.interface';
import { PurchaseLineFormData } from '@features/procurement/purchases/models/interfaces/purchase-form-data.interface';

export type LineItemsContext = 'order' | 'invoice' | 'quote' | 'purchase';

export type LineItemFormData = OrderItemFormData | PurchaseLineFormData;

export function isPurchaseLineItem(item: LineItemFormData): item is PurchaseLineFormData {
  return 'unitCost' in item;
}

export function isSalesLineItem(item: LineItemFormData): item is OrderItemFormData {
  return 'unitPrice' in item;
}

export function lineUnitPrice(item: LineItemFormData): number {
  return isPurchaseLineItem(item) ? item.unitCost : item.unitPrice;
}
