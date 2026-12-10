import { StatusVariant } from '@shared/models/status-variant';
import { PurchaseStatus } from '@features/procurement/purchases/models/enums/purchase-status.enum';

export function purchaseStatusVariant(status: PurchaseStatus): StatusVariant {
  const variants: Record<PurchaseStatus, StatusVariant> = {
    [PurchaseStatus.DRAFT]: 'label',
    [PurchaseStatus.MANUFACTURING]: 'info',
    [PurchaseStatus.SENT]: 'info',
    [PurchaseStatus.RECEIVING]: 'warning',
    [PurchaseStatus.CONFIRMED]: 'success',
    [PurchaseStatus.PAID]: 'success',
    [PurchaseStatus.PARTIALLY_PAID]: 'warning',
    [PurchaseStatus.OVERDUE]: 'danger',
    [PurchaseStatus.CANCELLED]: 'danger',
    [PurchaseStatus.PARTIAL_RETURN]: 'warning',
    [PurchaseStatus.FULLY_RETURNED]: 'label',
  };
  return variants[status] ?? 'label';
}
