import { LotType } from '@core/units/lot.models';

export interface OrderProductStockItem {
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
  reserved: number;
  available: number;
}

export interface OrderProduct {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  categoryName: string;
  composite: boolean;
  baseUnit?: string;
  sellByLot?: boolean;
  lotType?: LotType | null;
  unitsPerLot?: number | null;
  active: boolean;
  photo: string | null;
  customerPrice: number;
  totalStock: number;
  stock: OrderProductStockItem[];
}
