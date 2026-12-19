export interface WarehouseList {
  id: string;
  name: string;
  active: boolean;
  deletable: boolean;
}

export interface WarehouseOption {
  id: string;
  name: string;
}

export interface WarehouseStockItem {
  productId: string;
  productName: string;
  composite: boolean;
  quantity: number;
}

export interface WarehouseMovementItem {
  id: string;
  warehouseId: string;
  productId: string;
  productCode: string;
  productName: string;
  movementType: string;
  quantity: number;
  previousStock: number;
  newStock: number;
  referenceType?: string;
  referenceId?: string;
  referenceNumber?: string;
  notes?: string;
  createdAt: string;
}

export interface MovementFilters {
  productId?: string;
  movementType?: string;
  page?: number;
  size?: number;
}

export interface WarehouseDetails {
  id: string;
  name: string;
  address?: string;
  description?: string;
  active: boolean;
  deletable?: boolean;
  stock: WarehouseStockItem[];
  recentMovements: WarehouseMovementItem[];
  createdAt: string;
  updatedAt: string;
}

export interface WarehouseCreate {
  name: string;
  address?: string;
  description?: string;
}

export interface WarehouseUpdate {
  name: string;
  address?: string;
  description?: string;
}

export interface StockBatchItem {
  productId: string;
  quantity: number;
  unitPrice?: number;
  minimumStock?: number;
  notes?: string;
}

export interface StockEntryRequest {
  items: StockBatchItem[];
}

export interface StockExitRequest {
  items: StockBatchItem[];
}

export interface StockAdjustmentItem {
  productId: string;
  adjustment: number;
}

export interface StockAdjustmentRequest {
  items: StockAdjustmentItem[];
  notes?: string;
}

export interface StockTransferItem {
  productId: string;
  quantity: number;
}

export interface StockTransferRequest {
  destinationWarehouseId: string;
  items: StockTransferItem[];
  notes?: string;
}
