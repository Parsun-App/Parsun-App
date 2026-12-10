export interface CustomerDebtList {
  customerId: string;
  customerName: string;
  customerRif: string;
  totalDebt: number;
  pendingPaymentsAmount: number;
  pendingInvoicesCount: number;
  oldestInvoiceDate: string | null;
  creditLimit: number;
  availableCredit: number;
  customerBalance: number;
}
