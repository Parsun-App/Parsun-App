export enum InvoiceStatus {
  DRAFT = 'DRAFT',
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  PARTIALLY_PAID = 'PARTIALLY_PAID',
  PAID = 'PAID',
  CANCELLED = 'CANCELLED',
  FULLY_RETURNED = 'FULLY_RETURNED',
}

export const DEFAULT_INVOICE_LIST_STATUSES: readonly InvoiceStatus[] = [
  InvoiceStatus.DRAFT,
  InvoiceStatus.PENDING_PAYMENT,
  InvoiceStatus.PARTIALLY_PAID,
];

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  [InvoiceStatus.DRAFT]: 'Borrador',
  [InvoiceStatus.PENDING_PAYMENT]: 'Pendiente de Pago',
  [InvoiceStatus.PARTIALLY_PAID]: 'Parcialmente Pagada',
  [InvoiceStatus.PAID]: 'Pagada',
  [InvoiceStatus.CANCELLED]: 'Cancelada',
  [InvoiceStatus.FULLY_RETURNED]: 'Totalmente Devuelta',
};

export function getInvoiceStatusLabel(status: InvoiceStatus): string {
  return INVOICE_STATUS_LABELS[status] ?? status;
}

export function canAddInvoiceNote(status: InvoiceStatus | string): boolean {
  return (
    status !== InvoiceStatus.PAID &&
    status !== InvoiceStatus.CANCELLED &&
    status !== InvoiceStatus.FULLY_RETURNED
  );
}

export function canAddInvoiceReturn(status: InvoiceStatus | string): boolean {
  return status === InvoiceStatus.PENDING_PAYMENT || status === InvoiceStatus.PARTIALLY_PAID;
}

export function invoiceActionAllowed(label: string, status: InvoiceStatus | string): boolean {
  if (label === 'Agregar nota') return canAddInvoiceNote(status);
  if (label === 'Devolución') return canAddInvoiceReturn(status);
  return true;
}
