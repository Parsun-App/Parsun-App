import { baseQuantityForLot } from '@core/units/lot.models';

export interface BulkStockItem {
  productId: string;
  quantity: number;
  sellByLot?: boolean;
  unitsPerLot?: number | null;
  stock: readonly { warehouseId: string; available: number }[];
  warehouseAllocations: readonly {
    warehouseId: string;
    allocated: number;
    available?: number;
  }[];
}

export interface BulkStockIssue {
  productId: string;
  required: number;
  available: number;
  warehouseId: string | null;
}

const EPSILON = 0.000001;

export function stockMultiplierFor(customerCount: number): number {
  return Math.max(customerCount, 1);
}

export function requiredStockFor(quantity: number, customerCount: number): number {
  return quantity * stockMultiplierFor(customerCount);
}

export function maxAllocationFor(available: number, customerCount: number): number {
  return available / stockMultiplierFor(customerCount);
}

export function bulkStockIssueFor(
  item: BulkStockItem,
  customerCount: number,
): BulkStockIssue | null {
  const multiplier = stockMultiplierFor(customerCount);
  if (multiplier <= 1) return null;

  const required = baseQuantityForLot(item.quantity, item.sellByLot, item.unitsPerLot) * multiplier;
  const totalAvailable = item.stock.reduce((sum, entry) => sum + entry.available, 0);
  if (required - totalAvailable > EPSILON) {
    return {
      productId: item.productId,
      required,
      available: totalAvailable,
      warehouseId: null,
    };
  }

  for (const allocation of item.warehouseAllocations) {
    if (allocation.allocated <= 0) continue;
    const stock = item.stock.find((entry) => entry.warehouseId === allocation.warehouseId);
    const available = stock?.available ?? allocation.available ?? 0;
    const requiredAllocation =
      baseQuantityForLot(allocation.allocated, item.sellByLot, item.unitsPerLot) * multiplier;
    if (requiredAllocation - available > EPSILON) {
      return {
        productId: item.productId,
        required: requiredAllocation,
        available,
        warehouseId: allocation.warehouseId,
      };
    }
  }

  return null;
}
