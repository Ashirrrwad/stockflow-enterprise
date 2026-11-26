import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeInventoryValuation,
  computeInvoiceBalance,
  computeInvoiceStatusAfterPayment,
  computeLowStockCount,
  computeOrderTotals,
  computeProfitMarginPercent,
  computeStockStatus,
  computeWarehouseUtilization,
} from './calculations';
import { InventoryItem, Product, Warehouse } from '../types';

test('computeStockStatus determines Out of Stock, Low Stock, In Stock, and Overstocked', () => {
  assert.equal(computeStockStatus(0, 20), 'Out of Stock');
  assert.equal(computeStockStatus(-5, 20), 'Out of Stock');
  assert.equal(computeStockStatus(15, 20), 'Low Stock');
  assert.equal(computeStockStatus(20, 20), 'Low Stock');
  assert.equal(computeStockStatus(50, 20), 'In Stock');
  assert.equal(computeStockStatus(120, 20), 'Overstocked');
});

test('computeInventoryValuation calculates total cost value across warehouses or filtered warehouse', () => {
  const products: Product[] = [
    {
      id: 'p1',
      orgId: 'org1',
      name: 'Valve',
      sku: 'VLV-1',
      barcode: '123',
      category: 'Valves',
      unitOfMeasurement: 'PCS',
      purchasePrice: 1000,
      sellingPrice: 1500,
      taxRatePercent: 18,
      hsnCode: '8481',
      batchTracking: false,
      expiryTracking: false,
      reorderLevel: 10,
      status: 'Active',
      description: '',
      updatedAt: '2026-11-01',
    },
  ];
  const inventory: InventoryItem[] = [
    {
      id: 'i1',
      orgId: 'org1',
      productId: 'p1',
      warehouseId: 'w1',
      availableQty: 10,
      reservedQty: 2,
      reorderLevel: 5,
      binLocation: 'A1',
      lastUpdated: '2026-11-01',
    },
    {
      id: 'i2',
      orgId: 'org1',
      productId: 'p1',
      warehouseId: 'w2',
      availableQty: 5,
      reservedQty: 0,
      reorderLevel: 5,
      binLocation: 'B1',
      lastUpdated: '2026-11-01',
    },
  ];

  assert.equal(computeInventoryValuation(inventory, products), 15000);
  assert.equal(computeInventoryValuation(inventory, products, 'w1'), 10000);
  assert.equal(computeLowStockCount(inventory), 1);
});

test('computeWarehouseUtilization computes used units and percentage', () => {
  const wh: Warehouse = {
    id: 'w1',
    orgId: 'org1',
    name: 'Pune Hub',
    code: 'WH-PUN',
    city: 'Pune',
    state: 'Maharashtra',
    address: 'MIDC',
    managerName: 'Rajesh',
    managerPhone: '9999999999',
    totalCapacityUnits: 1000,
    zones: ['A'],
    onTimeDispatchRate: 98,
    pickAccuracyRate: 99,
    status: 'Operational',
  };
  const inv: InventoryItem[] = [
    {
      id: 'i1',
      orgId: 'org1',
      productId: 'p1',
      warehouseId: 'w1',
      availableQty: 250,
      reservedQty: 50,
      reorderLevel: 20,
      binLocation: 'A1',
      lastUpdated: '2026-11-01',
    },
  ];
  const res = computeWarehouseUtilization(wh, inv);
  assert.equal(res.usedUnits, 300);
  assert.equal(res.utilizationPercent, 30);
});

test('computeOrderTotals calculates GST tax and grand total accurately', () => {
  const totals = computeOrderTotals([
    { quantity: 2, unitPrice: 5000, taxPercent: 18 },
    { quantity: 1, unitPrice: 2000, taxPercent: 12 },
  ]);
  assert.equal(totals.subtotal, 12000);
  assert.equal(totals.taxAmount, 2040);
  assert.equal(totals.totalAmount, 14040);
});

test('computeInvoiceBalance and status transitions handle partial and full payments', () => {
  assert.equal(
    computeInvoiceBalance({
      id: 'inv1',
      orgId: 'org1',
      invoiceNumber: 'INV-1',
      orderId: 'ord1',
      customerId: 'c1',
      issueDate: '2026-11-01',
      dueDate: '2026-11-30',
      subtotal: 10000,
      taxAmount: 1800,
      totalAmount: 11800,
      paidAmount: 5000,
      status: 'Partially Paid',
    }),
    6800
  );
  assert.equal(computeInvoiceStatusAfterPayment(11800, 11800, '2026-11-10', '2026-11-26'), 'Paid');
  assert.equal(computeInvoiceStatusAfterPayment(11800, 3000, '2026-11-10', '2026-11-26'), 'Partially Paid');
  assert.equal(computeInvoiceStatusAfterPayment(11800, 0, '2026-11-10', '2026-11-26'), 'Overdue');
  assert.equal(computeProfitMarginPercent(800, 1000), 20);
});
