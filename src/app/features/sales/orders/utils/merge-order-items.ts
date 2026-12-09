import { OrderItemFormData } from '@features/sales/orders/models/interfaces/order-form-data.interface';

export function mergeOrderItems(
  current: OrderItemFormData[],
  incoming: OrderItemFormData[],
): OrderItemFormData[] {
  const merged = new Map(current.map((item) => [item.productId, cloneItem(item)]));

  for (const item of incoming) {
    const existing = merged.get(item.productId);
    if (!existing) {
      merged.set(item.productId, cloneItem(item));
      continue;
    }

    existing.quantity += item.quantity;
    if (!existing.unitPrice) existing.unitPrice = item.unitPrice;
    existing.stock = mergeStock(existing.stock, item.stock);
    existing.warehouseAllocations = mergeAllocations(
      existing.warehouseAllocations,
      item.warehouseAllocations,
    );
  }

  return [...merged.values()];
}

function cloneItem(item: OrderItemFormData): OrderItemFormData {
  return {
    ...item,
    stock: item.stock.map((stock) => ({ ...stock })),
    warehouseAllocations: item.warehouseAllocations.map((allocation) => ({
      ...allocation,
    })),
  };
}

function mergeStock(
  current: OrderItemFormData['stock'],
  incoming: OrderItemFormData['stock'],
): OrderItemFormData['stock'] {
  const merged = new Map(current.map((stock) => [stock.warehouseId, { ...stock }]));
  for (const stock of incoming) {
    if (!merged.has(stock.warehouseId)) {
      merged.set(stock.warehouseId, { ...stock });
    }
  }
  return [...merged.values()];
}

function mergeAllocations(
  current: OrderItemFormData['warehouseAllocations'],
  incoming: OrderItemFormData['warehouseAllocations'],
): OrderItemFormData['warehouseAllocations'] {
  const merged = new Map(current.map((allocation) => [allocation.warehouseId, { ...allocation }]));
  for (const allocation of incoming) {
    const existing = merged.get(allocation.warehouseId);
    if (!existing) {
      merged.set(allocation.warehouseId, { ...allocation });
      continue;
    }
    existing.allocated += allocation.allocated;
    existing.available = Math.max(existing.available, allocation.available);
  }
  return [...merged.values()];
}
