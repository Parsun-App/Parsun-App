export enum PurchaseReturnType {
  AUTOMATIC = 'AUTOMATIC',
  MANUAL = 'MANUAL',
}

export const PURCHASE_RETURN_TYPE_LABELS: Record<PurchaseReturnType, string> = {
  [PurchaseReturnType.AUTOMATIC]: 'Automática',
  [PurchaseReturnType.MANUAL]: 'Manual',
};

export function getPurchaseReturnTypeLabel(type: PurchaseReturnType): string {
  return PURCHASE_RETURN_TYPE_LABELS[type] ?? type;
}
