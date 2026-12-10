export interface GlobalPayableSummary {
  totalDebt: number;
  totalSuppliersWithDebt: number;
  totalPurchasesWithDebt: number;
  totalPendingValidationAmount: number;
  totalSupplierBalance: number;
  overdueDebt: number;
  overduePurchasesCount: number;
  overdueSuppliersCount: number;
  currentDebt: number;
  currentPurchasesCount: number;
  currentSuppliersCount: number;
  calculatedAt: string;
}
