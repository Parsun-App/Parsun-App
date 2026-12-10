export interface GlobalDebtSummary {
  totalDebt: number;
  totalCustomersWithDebt: number;
  totalInvoicesWithDebt: number;
  totalPendingValidationAmount: number;
  totalCustomerBalance: number;
  overdueDebt: number;
  overdueInvoicesCount: number;
  overdueCustomersCount: number;
  currentDebt: number;
  currentInvoicesCount: number;
  currentCustomersCount: number;
  calculatedAt: string;
}
