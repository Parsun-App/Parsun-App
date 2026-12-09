import { ProductPriceFormItem } from '@features/catalog/products/models/interfaces/product-price-form-item.interface';
import { LotType } from '@core/units/lot.models';

export interface ProductComponentInput {
  componentProductId: string;
  quantity: number;
}

export interface ProductCreate {
  code?: string;
  name: string;
  categoryId: string;
  description?: string;
  composite: boolean;
  baseUnit?: string;
  purchasePrice?: number;
  taxRate?: number;
  components?: ProductComponentInput[];
  productPrices: ProductPriceFormItem[];
  sellByLot?: boolean;
  lotType?: LotType;
  unitsPerLot?: number;
}

export interface ProductUpdate {
  name: string;
  categoryId: string;
  description?: string;
  baseUnit?: string;
  purchasePrice?: number;
  taxRate?: number;
  components?: ProductComponentInput[];
  productPrices: ProductPriceFormItem[];
  sellByLot?: boolean;
  lotType?: LotType;
  unitsPerLot?: number;
}
