import { OrderItemFormData } from '@features/sales/orders/models/interfaces/order-form-data.interface';
import { QuoteList } from '@features/sales/quotes/models/interfaces/quote-list.interface';
import { quoteItemsToForm } from '@features/sales/shared/sales-line.mapper';
import { mergeOrderItems } from '@features/sales/orders/utils/merge-order-items';
import { baseQuantityForLot } from '@core/units/lot.models';

export function isQuoteStockInsufficient(quote: QuoteList): boolean {
  if (!quote.lines?.length) return false;
  return quote.lines.some((line) => {
    const available = (line.warehouseStocks ?? []).reduce(
      (sum, stock) => sum + Number(stock.available ?? 0),
      0,
    );
    const required = baseQuantityForLot(Number(line.quantity), line.sellByLot, line.unitsPerLot);
    return required > available;
  });
}

export function findStockIssue(items: OrderItemFormData[]): string | null {
  for (const item of items) {
    const available = item.stock.reduce((sum, stock) => sum + Number(stock.available ?? 0), 0);
    const required = baseQuantityForLot(item.quantity, item.sellByLot, item.unitsPerLot);
    if (item.stock.length > 0 && required > available + 0.0001) {
      return `${item.productName}: solicitado ${required}, disponible ${available}.`;
    }
    for (const allocation of item.warehouseAllocations) {
      const stock = item.stock.find((entry) => entry.warehouseId === allocation.warehouseId);
      const availableInWarehouse = stock?.available ?? allocation.available;
      const requiredInWarehouse = baseQuantityForLot(
        allocation.allocated,
        item.sellByLot,
        item.unitsPerLot,
      );
      if (requiredInWarehouse > availableInWarehouse + 0.0001) {
        return `${item.productName}: solicitado ${requiredInWarehouse} en ${allocation.warehouseName}, disponible ${availableInWarehouse}.`;
      }
    }
  }
  return null;
}

export function quoteSelectionWouldExceedStock(
  currentItems: OrderItemFormData[],
  candidate: QuoteList,
  selected: readonly QuoteList[],
): boolean {
  const items = [...selected, candidate].flatMap(quoteItemsToForm);
  return findStockIssue(mergeOrderItems(currentItems, items)) !== null;
}
