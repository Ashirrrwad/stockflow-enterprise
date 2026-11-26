import React, { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { productsService } from '../../services/api/productsService';
import { inventoryService } from '../../services/api/inventoryService';
import { warehousesService } from '../../services/api/warehousesService';
import { ordersService } from '../../services/api/ordersService';
import { suppliersService } from '../../services/api/suppliersService';
import { customersService } from '../../services/api/customersService';
import {
  Customer,
  InventoryItem,
  InventoryMovement,
  Product,
  PurchaseOrder,
  SalesOrder,
  Supplier,
  Warehouse,
} from '../../types';
import { computeWarehouseUtilization } from '../../utils/calculations';
import { downloadCsv } from '../../utils/csv';
import { formatDate, formatDateTime, formatINR, formatNumber } from '../../utils/formatters';
import { StatusBadge } from '../../components/ui/StatusBadge';

type ReportTab =
  | 'sales'
  | 'valuation'
  | 'purchases'
  | 'warehouse_perf'
  | 'movements'
  | 'product_perf'
  | 'customer_bal';

export const ReportsPage: React.FC = () => {
  const { activeOrg, notifyToast, storeVersion } = useApp();

  const [tab, setTab] = useState<ReportTab>('sales');
  const [dateFrom, setDateFrom] = useState('2026-10-01');
  const [dateTo, setDateTo] = useState('2026-11-30');

  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      productsService.list(activeOrg.id),
      inventoryService.list(activeOrg.id),
      inventoryService.listMovements(activeOrg.id),
      warehousesService.list(activeOrg.id),
      ordersService.list(activeOrg.id),
      suppliersService.listPurchaseOrders(activeOrg.id),
      suppliersService.listSuppliers(activeOrg.id),
      customersService.listCustomers(activeOrg.id),
    ]).then(([prods, inv, movs, whs, ords, poList, sups, custs]) => {
      if (!active) return;
      setProducts(prods);
      setInventory(inv);
      setMovements(movs);
      setWarehouses(whs);
      setOrders(ords);
      setPos(poList);
      setSuppliers(sups);
      setCustomers(custs);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const prodMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const whMap = useMemo(() => new Map(warehouses.map((w) => [w.id, w])), [warehouses]);
  const custMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const supMap = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);

  const filteredOrders = useMemo(
    () => orders.filter((o) => o.orderDate >= dateFrom && o.orderDate <= dateTo),
    [orders, dateFrom, dateTo]
  );

  const filteredPos = useMemo(
    () => pos.filter((p) => p.orderDate >= dateFrom && p.orderDate <= dateTo),
    [pos, dateFrom, dateTo]
  );

  const valuationRows = useMemo(() => {
    return inventory.map((item) => {
      const prod = prodMap.get(item.productId);
      const wh = whMap.get(item.warehouseId);
      const costValue = item.availableQty * (prod?.purchasePrice || 0);
      const retailValue = item.availableQty * (prod?.sellingPrice || 0);
      return {
        id: item.id,
        sku: prod?.sku || item.productId,
        name: prod?.name || 'Product',
        warehouse: wh?.name || item.warehouseId,
        qty: item.availableQty,
        costValue,
        retailValue,
      };
    });
  }, [inventory, prodMap, whMap]);

  const productPerfRows = useMemo(() => {
    const map = new Map<string, { qty: number; revenue: number; orders: number }>();
    for (const o of filteredOrders) {
      if (o.status === 'Cancelled' || o.status === 'Returned') continue;
      for (const l of o.lines) {
        const cur = map.get(l.productId) || { qty: 0, revenue: 0, orders: 0 };
        cur.qty += l.quantity;
        cur.revenue += l.quantity * l.unitPrice;
        cur.orders += 1;
        map.set(l.productId, cur);
      }
    }
    return products.map((p) => {
      const s = map.get(p.id) || { qty: 0, revenue: 0, orders: 0 };
      return {
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        unitsSold: s.qty,
        revenue: s.revenue,
        ordersCount: s.orders,
      };
    });
  }, [products, filteredOrders]);

  const handleExportCsv = () => {
    if (tab === 'sales') {
      downloadCsv(
        `${activeOrg.code}_sales_report.csv`,
        ['Order #', 'Date', 'Customer', 'Status', 'Subtotal (INR)', 'Tax (INR)', 'Total (INR)'],
        filteredOrders.map((o) => [
          o.orderNumber,
          o.orderDate,
          custMap.get(o.customerId)?.name || '',
          o.status,
          o.subtotal,
          o.taxAmount,
          o.totalAmount,
        ])
      );
    } else if (tab === 'valuation') {
      downloadCsv(
        `${activeOrg.code}_inventory_valuation.csv`,
        ['SKU', 'Product', 'Warehouse', 'Available Qty', 'Cost Value (INR)', 'Retail Value (INR)'],
        valuationRows.map((r) => [r.sku, r.name, r.warehouse, r.qty, r.costValue, r.retailValue])
      );
    } else if (tab === 'purchases') {
      downloadCsv(
        `${activeOrg.code}_purchase_report.csv`,
        ['PO #', 'Order Date', 'Supplier', 'Warehouse', 'Status', 'Total (INR)'],
        filteredPos.map((p) => [
          p.poNumber,
          p.orderDate,
          supMap.get(p.supplierId)?.name || '',
          whMap.get(p.warehouseId)?.name || '',
          p.status,
          p.totalAmount,
        ])
      );
    } else if (tab === 'warehouse_perf') {
      downloadCsv(
        `${activeOrg.code}_warehouse_performance.csv`,
        ['Code', 'Warehouse', 'City', 'Used Units', 'Capacity', 'Utilization %', 'On-Time SLA %', 'Pick Accuracy %'],
        warehouses.map((w) => {
          const u = computeWarehouseUtilization(w, inventory);
          return [
            w.code,
            w.name,
            w.city,
            u.usedUnits,
            w.totalCapacityUnits,
            u.utilizationPercent,
            w.onTimeDispatchRate,
            w.pickAccuracyRate,
          ];
        })
      );
    } else if (tab === 'movements') {
      downloadCsv(
        `${activeOrg.code}_stock_movements.csv`,
        ['Ref', 'SKU', 'Warehouse', 'Type', 'Delta', 'Balance After', 'Actor', 'Timestamp'],
        movements.map((m) => [
          m.referenceCode,
          prodMap.get(m.productId)?.sku || m.productId,
          whMap.get(m.warehouseId)?.code || m.warehouseId,
          m.type,
          m.quantityDelta,
          m.balanceAfter,
          m.performedBy,
          m.timestamp,
        ])
      );
    } else if (tab === 'product_perf') {
      downloadCsv(
        `${activeOrg.code}_product_performance.csv`,
        ['SKU', 'Product', 'Category', 'Units Sold', 'Orders', 'Revenue (INR)'],
        productPerfRows.map((p) => [
          p.sku,
          p.name,
          p.category,
          p.unitsSold,
          p.ordersCount,
          p.revenue,
        ])
      );
    } else if (tab === 'customer_bal') {
      downloadCsv(
        `${activeOrg.code}_customer_outstanding.csv`,
        ['Code', 'Customer', 'Segment', 'Credit Limit (INR)', 'Outstanding (INR)', 'Status'],
        customers.map((c) => [
          c.code,
          c.name,
          c.segment,
          c.creditLimit,
          c.outstandingBalance,
          c.status,
        ])
      );
    }
    notifyToast('Exported CSV report');
  };

  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: 'sales', label: 'Sales Reports' },
    { id: 'valuation', label: 'Inventory Valuation' },
    { id: 'purchases', label: 'Purchase Reports' },
    { id: 'warehouse_perf', label: 'Warehouse Performance' },
    { id: 'movements', label: 'Stock Movements' },
    { id: 'product_perf', label: 'Product Performance' },
    { id: 'customer_bal', label: 'Customer Balances' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Reports & Enterprise Analytics
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Auditable financial, inventory, procurement, and fulfillment reports with CSV export
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs">
            <label htmlFor="rep-from" className="text-slate-500">From:</label>
            <input
              id="rep-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="font-mono text-slate-800 focus:outline-none"
            />
            <label htmlFor="rep-to" className="text-slate-500 ml-1">To:</label>
            <input
              id="rep-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="font-mono text-slate-800 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Report Tab Switcher */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Report Table Body */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          {tab === 'sales' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">Order #</th>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">Customer</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Subtotal</th>
                  <th className="px-4 py-2.5 font-semibold text-right">GST</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Grand Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900">{o.orderNumber}</td>
                    <td className="px-4 py-2.5 font-mono">{formatDate(o.orderDate)}</td>
                    <td className="px-4 py-2.5">{custMap.get(o.customerId)?.name}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={o.status} /></td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatINR(o.subtotal)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatINR(o.taxAmount)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">{formatINR(o.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'valuation' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">SKU</th>
                  <th className="px-4 py-2.5 font-semibold">Product</th>
                  <th className="px-4 py-2.5 font-semibold">Warehouse</th>
                  <th className="px-4 py-2.5 font-semibold text-right">On-Hand Qty</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Cost Valuation (₹)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Retail Valuation (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {valuationRows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-mono text-slate-900">{r.sku}</td>
                    <td className="px-4 py-2.5 font-medium">{r.name}</td>
                    <td className="px-4 py-2.5">{r.warehouse}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatNumber(r.qty)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">{formatINR(r.costValue)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700">{formatINR(r.retailValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'purchases' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">PO #</th>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">Supplier</th>
                  <th className="px-4 py-2.5 font-semibold">Warehouse</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Total Spend (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPos.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900">{p.poNumber}</td>
                    <td className="px-4 py-2.5 font-mono">{formatDate(p.orderDate)}</td>
                    <td className="px-4 py-2.5">{supMap.get(p.supplierId)?.name}</td>
                    <td className="px-4 py-2.5">{whMap.get(p.warehouseId)?.name}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={p.status} /></td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">{formatINR(p.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'warehouse_perf' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">Code</th>
                  <th className="px-4 py-2.5 font-semibold">Warehouse</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Occupied Units</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Utilization</th>
                  <th className="px-4 py-2.5 font-semibold text-right">On-Time SLA</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Pick Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {warehouses.map((w) => {
                  const u = computeWarehouseUtilization(w, inventory);
                  return (
                    <tr key={w.id}>
                      <td className="px-4 py-2.5 font-mono font-medium text-slate-900">{w.code}</td>
                      <td className="px-4 py-2.5">{w.name} ({w.city})</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {formatNumber(u.usedUnits)} / {formatNumber(w.totalCapacityUnits)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{u.utilizationPercent}%</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        {w.onTimeDispatchRate}%
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{w.pickAccuracyRate}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {tab === 'movements' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">Reference</th>
                  <th className="px-4 py-2.5 font-semibold">SKU</th>
                  <th className="px-4 py-2.5 font-semibold">Warehouse</th>
                  <th className="px-4 py-2.5 font-semibold">Type</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Delta</th>
                  <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 font-mono font-medium">{m.referenceCode}</td>
                    <td className="px-4 py-2.5 font-mono">{prodMap.get(m.productId)?.sku}</td>
                    <td className="px-4 py-2.5">{whMap.get(m.warehouseId)?.code}</td>
                    <td className="px-4 py-2.5">{m.type}</td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono tabular-nums font-semibold ${
                        m.quantityDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-500">{formatDateTime(m.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'product_perf' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">SKU</th>
                  <th className="px-4 py-2.5 font-semibold">Product</th>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Units Sold</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Orders</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Revenue (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {productPerfRows.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-mono text-slate-900">{p.sku}</td>
                    <td className="px-4 py-2.5 font-medium">{p.name}</td>
                    <td className="px-4 py-2.5">{p.category}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatNumber(p.unitsSold)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.ordersCount}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">{formatINR(p.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'customer_bal' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">Code</th>
                  <th className="px-4 py-2.5 font-semibold">Customer</th>
                  <th className="px-4 py-2.5 font-semibold">Segment</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Credit Limit</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Outstanding Balance</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2.5 font-mono">{c.code}</td>
                    <td className="px-4 py-2.5 font-medium">{c.name}</td>
                    <td className="px-4 py-2.5">{c.segment}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatINR(c.creditLimit)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-amber-700">
                      {formatINR(c.outstandingBalance)}
                    </td>
                    <td className="px-4 py-2.5"><StatusBadge status={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
