import {
  InventoryItem,
  Invoice,
  InvoiceStatus,
  Product,
  PurchaseOrder,
  SalesOrder,
  StockStatus,
  Warehouse,
} from '../types';

export function computeStockStatus(availableQty: number, reorderLevel: number): StockStatus {
  if (availableQty <= 0) return 'Out of Stock';
  if (availableQty <= reorderLevel) return 'Low Stock';
  if (reorderLevel > 0 && availableQty >= reorderLevel * 6) return 'Overstocked';
  return 'In Stock';
}

export function computeInventoryValuation(
  inventory: InventoryItem[],
  products: Product[],
  warehouseFilter?: string
): number {
  const productMap = new Map(products.map((p) => [p.id, p]));
  return inventory.reduce((total, item) => {
    if (warehouseFilter && warehouseFilter !== 'ALL' && item.warehouseId !== warehouseFilter) {
      return total;
    }
    const product = productMap.get(item.productId);
    if (!product) return total;
    return total + item.availableQty * product.purchasePrice;
  }, 0);
}

export function computeLowStockCount(
  inventory: InventoryItem[],
  warehouseFilter?: string
): number {
  return inventory.filter((item) => {
    if (warehouseFilter && warehouseFilter !== 'ALL' && item.warehouseId !== warehouseFilter) {
      return false;
    }
    const status = computeStockStatus(item.availableQty, item.reorderLevel);
    return status === 'Low Stock' || status === 'Out of Stock';
  }).length;
}

export function computeWarehouseUtilization(
  warehouse: Warehouse,
  inventory: InventoryItem[]
): { usedUnits: number; utilizationPercent: number } {
  const usedUnits = inventory
    .filter((item) => item.warehouseId === warehouse.id)
    .reduce((sum, item) => sum + item.availableQty + item.reservedQty, 0);
  const utilizationPercent =
    warehouse.totalCapacityUnits > 0
      ? Math.min(100, Math.round((usedUnits / warehouse.totalCapacityUnits) * 100))
      : 0;
  return { usedUnits, utilizationPercent };
}

export function computeOrderTotals(
  lines: Array<{ quantity: number; unitPrice: number; taxPercent: number }>
): { subtotal: number; taxAmount: number; totalAmount: number } {
  let subtotal = 0;
  let taxAmount = 0;
  for (const line of lines) {
    const lineSub = line.quantity * line.unitPrice;
    const lineTax = (lineSub * line.taxPercent) / 100;
    subtotal += lineSub;
    taxAmount += lineTax;
  }
  return {
    subtotal: Math.round(subtotal * 100) / 100,
    taxAmount: Math.round(taxAmount * 100) / 100,
    totalAmount: Math.round((subtotal + taxAmount) * 100) / 100,
  };
}

export function computeInvoiceBalance(invoice: Invoice): number {
  return Math.max(0, Math.round((invoice.totalAmount - invoice.paidAmount) * 100) / 100);
}

export function computeInvoiceStatusAfterPayment(
  totalAmount: number,
  newPaidAmount: number,
  dueDateIso: string,
  referenceDateIso = new Date().toISOString()
): InvoiceStatus {
  if (newPaidAmount >= totalAmount) return 'Paid';
  if (newPaidAmount > 0) return 'Partially Paid';
  return new Date(dueDateIso) < new Date(referenceDateIso) ? 'Overdue' : 'Unpaid';
}

export function computePendingPurchaseOrderCount(purchaseOrders: PurchaseOrder[], warehouseFilter?: string): number {
  return purchaseOrders.filter((po) => {
    if (warehouseFilter && warehouseFilter !== 'ALL' && po.warehouseId !== warehouseFilter) {
      return false;
    }
    return po.status === 'Pending Approval' || po.status === 'Approved' || po.status === 'Partially Received';
  }).length;
}

export function computeSalesRevenue(orders: SalesOrder[], warehouseFilter?: string): number {
  return orders
    .filter((o) => {
      if (warehouseFilter && warehouseFilter !== 'ALL' && o.warehouseId !== warehouseFilter) {
        return false;
      }
      return o.status !== 'Cancelled' && o.status !== 'Returned';
    })
    .reduce((sum, o) => sum + o.totalAmount, 0);
}

export function computeProfitMarginPercent(purchasePrice: number, sellingPrice: number): number {
  if (sellingPrice <= 0) return 0;
  return Math.round(((sellingPrice - purchasePrice) / sellingPrice) * 1000) / 10;
}
