import { LookupColumn, LookupItem } from '@core/layouts/models/lookup-definition.model';
import { OrderList } from '@features/sales/orders/models/interfaces/order-list.interface';
import { QuoteList } from '@features/sales/quotes/models/interfaces/quote-list.interface';
import { OrderItemFormData } from '@features/sales/orders/models/interfaces/order-form-data.interface';
import {
  OrderDetails,
  OrderItemDetail,
} from '@features/sales/orders/models/interfaces/order-details.interface';
import {
  QuoteDetails,
  QuoteLineDetail,
} from '@features/sales/quotes/models/interfaces/quote-details.interface';
import { Observable } from 'rxjs';
import { orderStatusVariant } from '@features/sales/orders/models/order-status.presentation';
import { quoteStatusVariant } from '@features/sales/quotes/models/quote-status.presentation';
import { lookupDescription, lookupStatusKey } from '@shared/utils/navigation-lookup';

export const SOURCE_DOCUMENT_COLUMNS: readonly LookupColumn[] = [
  { key: 'number', label: 'analytics.dashboard.number', width: '9rem', mono: true, emphasis: true },
  { key: 'customer', label: 'shared.customer' },
  {
    key: 'status',
    label: 'finance.billing.invoices.status',
    width: '10rem',
    translate: true,
    badge: true,
  },
  { key: 'date', label: 'finance.billing.invoices.date', width: '8rem', format: 'date' },
];

export const SOURCE_LINE_COLUMNS: readonly LookupColumn[] = [
  { key: 'product', label: 'finance.billing.invoices.product' },
  {
    key: 'quantity',
    label: 'finance.billing.invoices.quantity',
    width: '6rem',
    format: 'number',
    alignRight: true,
  },
  {
    key: 'unitPrice',
    label: 'finance.billing.invoices.unitPrice',
    width: '8rem',
    format: 'currency',
    alignRight: true,
  },
  {
    key: 'subtotal',
    label: 'finance.billing.invoices.subtotal',
    width: '8rem',
    format: 'currency',
    alignRight: true,
  },
  { key: 'stock', label: 'finance.billing.returns.stock', width: '14rem', alignRight: true },
];

export function orderToLookupItem(
  order: OrderList,
  loadDetails?: () => Observable<readonly Readonly<Record<string, string | number>>[]>,
): LookupItem {
  return {
    id: order.id,
    label: order.orderNumber,
    description: lookupDescription(order.customerAlias, lookupStatusKey(order.status)),
    cells: {
      number: order.orderNumber,
      customer: order.customerAlias,
      status: lookupStatusKey(order.status),
      date: order.createdAt,
    },
    badges: {
      status: { variant: orderStatusVariant(order.status) },
    },
    details: order.lines?.length ? order.lines.map(orderDetailRow) : undefined,
    loadDetails,
    data: order,
  };
}

export function quoteToLookupItem(
  quote: QuoteList,
  loadDetails?: () => Observable<readonly Readonly<Record<string, string | number>>[]>,
): LookupItem {
  return {
    id: quote.id,
    label: quote.quoteNumber,
    description: lookupDescription(quote.customerName, lookupStatusKey(quote.status)),
    cells: {
      number: quote.quoteNumber,
      customer: quote.customerName,
      status: lookupStatusKey(quote.status),
      date: quote.createdAt,
    },
    badges: {
      status: { variant: quoteStatusVariant(quote.status) },
    },
    details: quote.lines?.length ? quote.lines.map(quoteDetailRow) : undefined,
    loadDetails,
    data: quote,
  };
}

export function orderItemsToForm(order: OrderList): OrderItemFormData[] {
  return (order.lines ?? []).map((line) => orderLineToForm(line));
}

export function quoteItemsToForm(quote: QuoteList): OrderItemFormData[] {
  return (quote.lines ?? []).map(quoteLineToForm);
}

export function orderDetailsToForm(detail: OrderDetails): OrderItemFormData[] {
  return detail.items.map((line) => orderLineToForm(line, true));
}

export function quoteDetailsToForm(detail: QuoteDetails): OrderItemFormData[] {
  return detail.lines.map(quoteLineToForm);
}

export function orderLinesToForm(lines: OrderItemDetail[]): OrderItemFormData[] {
  return lines.map((line) => orderLineToForm(line));
}

export function quoteLinesToForm(lines: QuoteLineDetail[]): OrderItemFormData[] {
  return lines.map(quoteLineToForm);
}

export function orderLinesToLookupRows(
  lines: OrderItemDetail[],
): readonly Readonly<Record<string, string | number>>[] {
  return lines.map(orderDetailRow);
}

export function quoteLinesToLookupRows(
  lines: QuoteLineDetail[],
): readonly Readonly<Record<string, string | number>>[] {
  return lines.map(quoteDetailRow);
}

export function orderDetailsToLookupRows(
  detail: OrderDetails,
): readonly Readonly<Record<string, string | number>>[] {
  return detail.items.map(orderDetailRow);
}

export function quoteDetailsToLookupRows(
  detail: QuoteDetails,
): readonly Readonly<Record<string, string | number>>[] {
  return detail.lines.map(quoteDetailRow);
}

function orderDetailRow(line: OrderItemDetail): Readonly<Record<string, string | number>> {
  return {
    product: `${line.productCode} — ${line.productName}`,
    quantity: Number(line.quantity),
    unitPrice: Number(line.unitPrice),
    subtotal: Number(line.subtotal),
    stock: warehouseStockLabel(
      (line.warehouseStocks ?? []).map((stock) => ({
        name: stock.warehouseName,
        available: Number(stock.available ?? 0),
      })),
    ),
  };
}

function quoteDetailRow(line: QuoteLineDetail): Readonly<Record<string, string | number>> {
  return {
    product: `${line.productCode} — ${line.productName}`,
    quantity: Number(line.quantity),
    unitPrice: Number(line.unitPrice),
    subtotal: Number(line.subtotal),
    stock: warehouseStockLabel(
      (line.warehouseStocks ?? []).map((stock) => ({
        name: stock.warehouseName,
        available: Number(stock.available ?? 0),
      })),
    ),
  };
}

function warehouseStockLabel(warehouses: { name: string; available: number }[]): string {
  if (warehouses.length === 0) return '—';
  return warehouses.map((warehouse) => `${warehouse.name}: ${warehouse.available}`).join(' | ');
}

function orderLineToForm(line: OrderItemDetail, includeOwnReservation = false): OrderItemFormData {
  const allocations = line.warehouseAllocations ?? [];
  const ownAllocatedByWarehouse = new Map(
    allocations.map((allocation) => [allocation.warehouseId, allocation.allocated]),
  );
  const stock = (line.warehouseStocks ?? []).map((entry) => {
    const ownAllocated = includeOwnReservation
      ? (ownAllocatedByWarehouse.get(entry.warehouseId) ?? 0)
      : 0;
    return {
      warehouseId: entry.warehouseId,
      warehouseCode: entry.warehouseCode,
      warehouseName: entry.warehouseName,
      quantity: entry.quantity,
      reserved: Math.max(0, entry.reserved - ownAllocated),
      available: entry.available + ownAllocated,
    };
  });
  const effectiveAvailableByWarehouse = new Map(
    stock.map((entry) => [entry.warehouseId, entry.available]),
  );
  return {
    productId: line.productId,
    productCode: line.productCode,
    productName: line.productName,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    baseUnit: line.baseUnit,
    sellByLot: line.sellByLot,
    lotType: line.lotType ?? null,
    unitsPerLot: line.unitsPerLot ?? null,
    stock,
    warehouseAllocations: allocations.map((allocation) => ({
      warehouseId: allocation.warehouseId,
      warehouseCode: allocation.warehouseCode,
      warehouseName: allocation.warehouseName,
      available:
        effectiveAvailableByWarehouse.get(allocation.warehouseId) ??
        allocation.available +
          (includeOwnReservation ? (ownAllocatedByWarehouse.get(allocation.warehouseId) ?? 0) : 0),
      allocated: allocation.allocated,
    })),
  };
}

function quoteLineToForm(line: QuoteLineDetail): OrderItemFormData {
  const stockByWarehouse = new Map(
    (line.warehouseStocks ?? []).map((stock) => [stock.warehouseId, stock]),
  );
  return {
    productId: line.productId,
    productCode: line.productCode,
    productName: line.productName,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    baseUnit: line.baseUnit,
    sellByLot: line.sellByLot,
    lotType: line.lotType ?? null,
    unitsPerLot: line.unitsPerLot ?? null,
    stock: (line.warehouseStocks ?? []).map((stock) => ({
      warehouseId: stock.warehouseId,
      warehouseCode: '',
      warehouseName: stock.warehouseName,
      quantity: stock.available,
      reserved: 0,
      available: stock.available,
    })),
    warehouseAllocations: (line.allocations ?? []).map((allocation) => ({
      warehouseId: allocation.warehouseId,
      warehouseCode: allocation.warehouseCode ?? '',
      warehouseName: allocation.warehouseName,
      available: stockByWarehouse.get(allocation.warehouseId)?.available ?? 0,
      allocated: allocation.allocatedQuantity,
    })),
  };
}
