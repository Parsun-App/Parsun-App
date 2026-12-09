import { ProductPriceItem } from '@features/catalog/products/models/interfaces/product-price-item.interface';
import { LotType } from '@core/units/lot.models';

export interface ProductComponentItem {
  id: string;
  componentProductId: string;
  componentProductCode: string;
  componentProductName: string;
  quantity: number;
}

export interface ProductDetails {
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
  photo: string | null;
  purchasePrice?: number;
  taxRate?: number;
  description?: string;
  active: boolean;
  deletable?: boolean;
  stockTotal?: number;
  components: ProductComponentItem[];
  productPrices: ProductPriceItem[];
  createdAt: string;
  updatedAt: string;
}
