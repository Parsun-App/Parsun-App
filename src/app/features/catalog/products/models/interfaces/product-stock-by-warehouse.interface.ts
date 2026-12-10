export interface ProductStockByWarehouse {
  warehouseId: string;
  warehouseName: string;
  quantity: number;
  minimumStock: number;
  lastMovementAt: string | null;
}
