export interface WarehouseAllocationEdit {
  warehouseId: string;
  allocated: number;
}

export interface OrderItemEdit {
  productId: string;
  sellByLot?: boolean;
  quantity: number;
  unitPrice: number;
  warehouseAllocations: WarehouseAllocationEdit[];
}

export interface OrderEdit {
  notes: string | null;
  lines: OrderItemEdit[];
  quoteIds?: string[];
}
