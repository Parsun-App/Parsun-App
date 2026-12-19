export interface GlobalPayableSummary {
  totalDebt: number;
  totalSuppliersWithDebt: number;
  totalPurchasesWithDebt: number;
  overdueDebt: number;
  currentDebt: number;
  calculatedAt: string;
}
