import { LotType } from '@core/units/lot.models';

export interface PurchaseProduct {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  categoryName: string;
  active: boolean;
  baseUnit?: string;
  sellByLot?: boolean;
  lotType?: LotType | null;
  unitsPerLot?: number | null;
  stock: number;
  minimumStock: number;
  totalAvailable: number;
  totalReserved: number;
  manufacturing: number;
  sent: number;
  receiving: number;
  confirmed: number;
  returned: number;
  stockItems: PurchaseProductStockItem[];
  purchasePrice: number;
}

export interface PurchaseProductStockItem {
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
  reserved: number;
  available: number;
  minimumStock: number;
}
