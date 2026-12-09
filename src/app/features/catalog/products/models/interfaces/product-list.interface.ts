import { LotType } from '@core/units/lot.models';

export interface ProductPriceListItem {
  priceTypeId: string;
  price: number;
}

export interface ProductList {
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
  purchasePrice?: number;
  taxRate?: number;
  productPrices: ProductPriceListItem[];
  stockTotal?: number;
  lowStock?: boolean;
  deletable: boolean;
}
