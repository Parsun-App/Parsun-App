export type LotType =
  | 'BOX'
  | 'BAG'
  | 'PACK'
  | 'SACK'
  | 'CASE'
  | 'ROLL'
  | 'PALLET'
  | 'CONTAINER'
  | 'DOZEN'
  | 'PAIR'
  | 'OTHER';

export interface LotTypeOption {
  value: LotType;
  label: string;
}

export const LOT_TYPES: readonly LotTypeOption[] = [
  { value: 'BOX', label: 'Caja' },
  { value: 'BAG', label: 'Bolsa' },
  { value: 'PACK', label: 'Bulto' },
  { value: 'SACK', label: 'Saco' },
  { value: 'CASE', label: 'Caja máster' },
  { value: 'ROLL', label: 'Rollo' },
  { value: 'PALLET', label: 'Pallet' },
  { value: 'CONTAINER', label: 'Contenedor' },
  { value: 'DOZEN', label: 'Docena' },
  { value: 'PAIR', label: 'Par' },
  { value: 'OTHER', label: 'Otro' },
] as const;

export const LOT_TYPE_LABELS: Record<LotType, string> = LOT_TYPES.reduce(
  (labels, option) => ({ ...labels, [option.value]: option.label }),
  {} as Record<LotType, string>,
);

export function lotTypeLabel(type: LotType | null | undefined): string {
  return type ? (LOT_TYPE_LABELS[type] ?? type) : '';
}

export interface ProductLotConfig {
  sellByLot: boolean;
  lotType: LotType | null;
  unitsPerLot: number | null;
}

export function canSellByLot(config: {
  baseUnit?: string | null;
  sellByLot?: boolean | null;
  lotType?: LotType | null;
  unitsPerLot?: number | null;
  sellByLotEnabled?: boolean;
}): boolean {
  return (
    config.sellByLotEnabled !== false &&
    config.baseUnit === 'UNIT' &&
    config.sellByLot === true &&
    !!config.lotType &&
    (config.unitsPerLot ?? 0) > 0
  );
}

export function baseQuantityForLot(
  quantity: number,
  sellByLot: boolean | undefined,
  unitsPerLot: number | null | undefined,
): number {
  return sellByLot ? quantity * unitsPerLotValue(unitsPerLot) : quantity;
}

export function unitsPerLotValue(unitsPerLot: number | null | undefined): number {
  const value = unitsPerLot ?? 1;
  return value > 0 ? value : 1;
}

export function lotFactor(
  sellByLot: boolean | null | undefined,
  unitsPerLot: number | null | undefined,
): number {
  return sellByLot ? unitsPerLotValue(unitsPerLot) : 1;
}

export interface StockQuantityLimit {
  available: number;
  sellByLot?: boolean | null;
  unitsPerLot?: number | null;
  allowsDecimals?: boolean | null;
  multiplier?: number;
  unlimited?: boolean;
}

const QUANTITY_EPSILON = 0.000001;

export function maxQuantityForStock(limit: StockQuantityLimit): number {
  if (limit.unlimited) return 999999;
  const available = Number.isFinite(limit.available) ? Math.max(0, limit.available) : 0;
  const multiplier = Math.max(limit.multiplier ?? 1, 1);
  const factor = lotFactor(limit.sellByLot, limit.unitsPerLot);
  const value = available / multiplier / factor;
  if (limit.sellByLot || limit.allowsDecimals === false) {
    return Math.floor(value + QUANTITY_EPSILON);
  }
  return Number(value.toFixed(4));
}

export function clampQuantityToStock(value: number, limit: StockQuantityLimit): number {
  if (!Number.isFinite(value)) return 0;
  const max = maxQuantityForStock(limit);
  const clamped = Math.max(0, Math.min(value, max));
  if (limit.sellByLot || limit.allowsDecimals === false) {
    return Math.floor(clamped + QUANTITY_EPSILON);
  }
  return Number(clamped.toFixed(4));
}
