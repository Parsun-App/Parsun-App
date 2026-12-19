export interface GlobalDebtSummary {
  totalDebt: number;
  totalCustomersWithDebt: number;
  totalInvoicesWithDebt: number;
  overdueDebt: number;
  currentDebt: number;
  calculatedAt: string;
}
