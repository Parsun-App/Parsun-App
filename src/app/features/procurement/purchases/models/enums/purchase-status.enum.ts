export enum PurchaseStatus {
  DRAFT = 'DRAFT',
  MANUFACTURING = 'MANUFACTURING',
  SENT = 'SENT',
  RECEIVING = 'RECEIVING',
  CONFIRMED = 'CONFIRMED',
  PAID = 'PAID',
  PARTIALLY_PAID = 'PARTIALLY_PAID',
  OVERDUE = 'OVERDUE',
  CANCELLED = 'CANCELLED',
  PARTIAL_RETURN = 'PARTIAL_RETURN',
  FULLY_RETURNED = 'FULLY_RETURNED',
}

export const PURCHASE_STATUS_LABELS: Record<PurchaseStatus, string> = {
  [PurchaseStatus.DRAFT]: 'Borrador',
  [PurchaseStatus.MANUFACTURING]: 'En fabricación',
  [PurchaseStatus.SENT]: 'Enviado por proveedor',
  [PurchaseStatus.RECEIVING]: 'Recibiendo',
  [PurchaseStatus.CONFIRMED]: 'Confirmado',
  [PurchaseStatus.PAID]: 'Pagado',
  [PurchaseStatus.PARTIALLY_PAID]: 'Pago parcial',
  [PurchaseStatus.OVERDUE]: 'Vencido',
  [PurchaseStatus.CANCELLED]: 'Cancelado',
  [PurchaseStatus.PARTIAL_RETURN]: 'Devolución parcial',
  [PurchaseStatus.FULLY_RETURNED]: 'Devuelto total',
};

export const PURCHASE_STATUS_ORDER: readonly PurchaseStatus[] = [
  PurchaseStatus.DRAFT,
  PurchaseStatus.MANUFACTURING,
  PurchaseStatus.SENT,
  PurchaseStatus.RECEIVING,
  PurchaseStatus.CONFIRMED,
  PurchaseStatus.PAID,
  PurchaseStatus.PARTIALLY_PAID,
  PurchaseStatus.OVERDUE,
  PurchaseStatus.CANCELLED,
  PurchaseStatus.PARTIAL_RETURN,
  PurchaseStatus.FULLY_RETURNED,
];

export function getPurchaseStatusLabel(status: PurchaseStatus): string {
  return PURCHASE_STATUS_LABELS[status] ?? status;
}

export const PURCHASE_DEFAULT_FILTER_STATUSES: readonly PurchaseStatus[] = [
  PurchaseStatus.DRAFT,
  PurchaseStatus.MANUFACTURING,
  PurchaseStatus.SENT,
  PurchaseStatus.RECEIVING,
];

const EDITABLE_STATUSES: readonly PurchaseStatus[] = [PurchaseStatus.DRAFT];

const FABRICATE_STATUSES: readonly PurchaseStatus[] = [PurchaseStatus.DRAFT];

const SEND_STATUSES: readonly PurchaseStatus[] = [PurchaseStatus.MANUFACTURING];

const RECEIVE_STATUSES: readonly PurchaseStatus[] = [PurchaseStatus.SENT];

const CONFIRM_STATUSES: readonly PurchaseStatus[] = [PurchaseStatus.RECEIVING];

const CANCEL_STATUSES: readonly PurchaseStatus[] = [
  PurchaseStatus.DRAFT,
  PurchaseStatus.MANUFACTURING,
  PurchaseStatus.SENT,
  PurchaseStatus.RECEIVING,
  PurchaseStatus.CONFIRMED,
  PurchaseStatus.PARTIALLY_PAID,
];

const RETURN_STATUSES: readonly PurchaseStatus[] = [
  PurchaseStatus.DRAFT,
  PurchaseStatus.MANUFACTURING,
  PurchaseStatus.SENT,
  PurchaseStatus.RECEIVING,
  PurchaseStatus.CONFIRMED,
  PurchaseStatus.PAID,
  PurchaseStatus.PARTIALLY_PAID,
  PurchaseStatus.OVERDUE,
  PurchaseStatus.PARTIAL_RETURN,
];

export function isPurchaseEditable(status: PurchaseStatus): boolean {
  return EDITABLE_STATUSES.includes(status);
}

export function isPurchaseFabricable(status: PurchaseStatus): boolean {
  return FABRICATE_STATUSES.includes(status);
}

export function isPurchaseSendable(status: PurchaseStatus): boolean {
  return SEND_STATUSES.includes(status);
}

export function isPurchaseReceivable(status: PurchaseStatus): boolean {
  return RECEIVE_STATUSES.includes(status);
}

export function isPurchaseConfirmable(status: PurchaseStatus): boolean {
  return CONFIRM_STATUSES.includes(status);
}

export function isPurchaseCancellable(status: PurchaseStatus): boolean {
  return CANCEL_STATUSES.includes(status);
}

export function isPurchaseReturnable(status: PurchaseStatus): boolean {
  return RETURN_STATUSES.includes(status);
}

export function purchaseEntersStock(status: PurchaseStatus): boolean {
  return (
    status === PurchaseStatus.CONFIRMED ||
    status === PurchaseStatus.PAID ||
    status === PurchaseStatus.PARTIALLY_PAID ||
    status === PurchaseStatus.OVERDUE
  );
}
