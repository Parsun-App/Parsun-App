export interface CustomerDebtSummary {
  customerId: string;
  customerName: string;
  customerAlias: string;
  customerRif: string;
  customerPhone: string | null;
  customerEmail: string | null;
  totalDebt: number;
  pendingPaymentsAmount: number;
  availableDebt: number;
  creditLimit: number;
  availableCredit: number;
  customerBalance: number;
  invoicesWithDebt: number;
  pendingPaymentsCount: number;
  pendingInvoicesCount: number;
  pendingInvoicesAmount: number;
  validatedInvoicesCount: number;
  debtBreakdown: Record<string, number>;
}
