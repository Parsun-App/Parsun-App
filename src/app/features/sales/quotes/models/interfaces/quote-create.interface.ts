export interface QuoteLineAllocationCreate {
  warehouseId: string;
  allocatedQuantity: number;
}

export interface QuoteLineCreate {
  productId: string;
  sellByLot?: boolean;
  quantity: number;
  unitPrice: number;
  warehouseAllocations: QuoteLineAllocationCreate[];
}

export interface QuoteCreate {
  customerId: string;
  notes: string | null;
  lines: QuoteLineCreate[];
}
