import { OrderStatus } from '@features/sales/orders/models/enums/order-status.enum';
import { OrderItemDetail } from '@features/sales/orders/models/interfaces/order-details.interface';

export interface OrderList {
  id: string;
  orderNumber: string;
  customerAlias: string;
  customerId: string;
  status: OrderStatus;
  totalAmount: number;
  createdAt: string;
  stockAssigned?: boolean;
  lines?: OrderItemDetail[];
}
