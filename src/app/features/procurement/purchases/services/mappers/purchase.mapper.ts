import { PurchaseList } from '@features/procurement/purchases/models/interfaces/purchase-list.interface';
import { PurchaseDetails } from '@features/procurement/purchases/models/interfaces/purchase-details.interface';

export interface PurchaseFormItem {
  productId: string;
  productName: string;
  productCode: string;
  quantity: number;
  unitCost: number;
  subtotal: number;
}

export interface PurchaseFormModel {
  id?: string;
  supplierId: string;
  notes: string;
  items: PurchaseFormItem[];
}

export class PurchaseMapper {
  static toList(details: PurchaseDetails): PurchaseList {
    return {
      id: details.id,
      purchaseNumber: details.purchaseNumber,
      supplierId: details.supplierId,
      supplierName: details.supplierName,
      status: details.status,
      paymentType: details.paymentType ?? null,
      issueDate: details.issueDate,
      dueDate: details.dueDate,
      subtotal: details.subtotal,
      lineCount: details.lines.length,
      createdAt: details.createdAt,
    };
  }

  static toFormModel(details: PurchaseDetails): PurchaseFormModel {
    return {
      id: details.id,
      supplierId: details.supplierId,
      notes: details.notes ?? '',
      items: details.lines.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        productCode: item.productCode,
        quantity: item.quantity,
        unitCost: item.unitCost,
        subtotal: item.subtotal,
      })),
    };
  }
}
