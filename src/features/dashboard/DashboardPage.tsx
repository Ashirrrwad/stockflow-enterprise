import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  ClipboardList,
  IndianRupee,
  Package,
  ShoppingCart,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { productsService } from '../../services/api/productsService';
import { inventoryService } from '../../services/api/inventoryService';
import { warehousesService } from '../../services/api/warehousesService';
import { ordersService } from '../../services/api/ordersService';
import { suppliersService } from '../../services/api/suppliersService';
import { customersService } from '../../services/api/customersService';
import { reportsService } from '../../services/api/reportsService';
import {
  Customer,
  InventoryItem,
  InventoryMovement,
  MonthlyMetricPoint,
  Product,
  PurchaseOrder,
  SalesOrder,
  Warehouse,
} from '../../types';
import {
  computeInventoryValuation,
  computeLowStockCount,
  computePendingPurchaseOrderCount,
  computeSalesRevenue,
  computeStockStatus,
  computeWarehouseUtilization,
} from '../../utils/calculations';
import { formatDateTime, formatINR, formatNumber } from '../../utils/formatters';
import { KpiCard } from '../../components/ui/KpiCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { RevenueChart } from '../../components/charts/RevenueChart';
import { PurchaseVsSalesChart } from '../../components/charts/PurchaseVsSalesChart';
import { WarehouseDistChart, WarehouseDistRow } from '../../components/charts/WarehouseDistChart';
import { TopProductsChart, TopProductRow } from '../../components/charts/TopProductsChart';

export const DashboardPage: React.FC = () => {
  const { activeOrg, storeVersion } = useApp();
  const navigate = useNavigate();

  const [warehouseFilter, setWarehouseFilter] = useState<string>('ALL');
  const [dateRange, setDateRange] = useState<'30D' | '90D' | '6M'>('6M');

  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [monthlySeries, setMonthlySeries] = useState<MonthlyMetricPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setWarehouseFilter('ALL');

    Promise.all([
      productsService.list(activeOrg.id),
      inventoryService.list(activeOrg.id),
      inventoryService.listMovements(activeOrg.id),
      warehousesService.list(activeOrg.id),
      ordersService.list(activeOrg.id),
      suppliersService.listPurchaseOrders(activeOrg.id),
      customersService.listCustomers(activeOrg.id),
      reportsService.getMonthlySeries(activeOrg.id),
    ]).then(([prods, inv, movs, whs, ords, pos, custs, series]) => {
      if (!active) return;
      setProducts(prods);
      setInventory(inv);
      setMovements(movs);
      setWarehouses(whs);
      setOrders(ords);
      setPurchaseOrders(pos);
      setCustomers(custs);
      setMonthlySeries(series);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const warehouseMap = useMemo(() => new Map(warehouses.map((w) => [w.id, w])), [warehouses]);
  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) =>
      warehouseFilter === 'ALL' ? true : o.warehouseId === warehouseFilter
    );
  }, [orders, warehouseFilter]);

  const filteredSeries = useMemo(() => {
    const scale =
      warehouseFilter === 'ALL' ? 1 : 1 / Math.max(1, warehouses.length);
    const sliceCount = dateRange === '30D' ? 2 : dateRange === '90D' ? 3 : 6;
    return monthlySeries.slice(-sliceCount).map((m) => ({
      ...m,
      salesRevenue: Math.round(m.salesRevenue * scale),
      purchaseSpend: Math.round(m.purchaseSpend * scale),
      orderCount: Math.max(1, Math.round(m.orderCount * scale)),
    }));
  }, [monthlySeries, dateRange, warehouseFilter, warehouses.length]);

  const inventoryValue = useMemo(
    () => computeInventoryValuation(inventory, products, warehouseFilter),
    [inventory, products, warehouseFilter]
  );

  const lowStockCount = useMemo(
    () => computeLowStockCount(inventory, warehouseFilter),
    [inventory, warehouseFilter]
  );

  const pendingPoCount = useMemo(
    () => computePendingPurchaseOrderCount(purchaseOrders, warehouseFilter),
    [purchaseOrders, warehouseFilter]
  );

  const monthlyRevenue = useMemo(() => {
    const liveRevenue = computeSalesRevenue(filteredOrders, warehouseFilter);
    return liveRevenue;
  }, [filteredOrders, warehouseFilter]);

  const warehouseDistRows: WarehouseDistRow[] = useMemo(() => {
    return warehouses
      .filter((wh) => warehouseFilter === 'ALL' || wh.id === warehouseFilter)
      .map((wh) => {
        const items = inventory.filter((i) => i.warehouseId === wh.id);
        const stockValue = computeInventoryValuation(items, products);
        const units = items.reduce((sum, i) => sum + i.availableQty, 0);
        const { utilizationPercent } = computeWarehouseUtilization(wh, inventory);
        return {
          warehouseId: wh.id,
          warehouseName: wh.name,
          city: wh.city,
          stockValue,
          units,
          capacityPercent: utilizationPercent,
        };
      });
  }, [warehouses, inventory, products, warehouseFilter]);

  const topProducts: TopProductRow[] = useMemo(() => {
    const map = new Map<string, { unitsSold: number; revenue: number }>();
    for (const order of filteredOrders) {
      if (order.status === 'Cancelled' || order.status === 'Returned') continue;
      for (const line of order.lines) {
        const current = map.get(line.productId) || { unitsSold: 0, revenue: 0 };
        current.unitsSold += line.quantity;
        current.revenue += line.quantity * line.unitPrice;
        map.set(line.productId, current);
      }
    }
    return Array.from(map.entries())
      .map(([productId, stats]) => {
        const prod = productMap.get(productId);
        return {
          productId,
          name: prod?.name || 'Unknown SKU',
          sku: prod?.sku || '',
          unitsSold: stats.unitsSold,
          revenue: stats.revenue,
        };
      })
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [filteredOrders, productMap]);

  const lowStockRows = useMemo(() => {
    return inventory
      .filter((item) => {
        if (warehouseFilter !== 'ALL' && item.warehouseId !== warehouseFilter) return false;
        const st = computeStockStatus(item.availableQty, item.reorderLevel);
        return st === 'Low Stock' || st === 'Out of Stock';
      })
      .slice(0, 6);
  }, [inventory, warehouseFilter]);

  const recentMovements = useMemo(() => {
    return movements
      .filter((m) => (warehouseFilter === 'ALL' ? true : m.warehouseId === warehouseFilter))
      .slice(0, 6);
  }, [movements, warehouseFilter]);

  return (
    <div className="space-y-6">
      {/* Page Header & Global Dashboard Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Operations Overview
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {activeOrg.name} · GSTIN {activeOrg.gstin} · {activeOrg.headquarters}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-md px-2.5 py-1.5">
            <label htmlFor="dash-wh-filter" className="text-xs font-medium text-slate-500">
              Warehouse:
            </label>
            <select
              id="dash-wh-filter"
              value={warehouseFilter}
              onChange={(e) => setWarehouseFilter(e.target.value)}
              className="text-xs sm:text-sm font-medium text-slate-800 bg-transparent focus:outline-none"
            >
              <option value="ALL">All Warehouses ({warehouses.length})</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div
            className="inline-flex items-center bg-white border border-slate-200 rounded-md p-0.5"
            role="group"
            aria-label="Date range filter"
          >
            {(['30D', '90D', '6M'] as const).map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => setDateRange(range)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  dateRange === range
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {range === '30D' ? '30 Days' : range === '90D' ? '90 Days' : '6 Months'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4">
        <KpiCard
          label="Total Products"
          value={loading ? '—' : formatNumber(products.length)}
          contextText="Active SKUs"
          icon={Package}
          onClick={() => navigate('/products')}
        />
        <KpiCard
          label="Total Inventory Value"
          value={loading ? '—' : formatINR(inventoryValue, true)}
          contextText={warehouseFilter === 'ALL' ? 'Across network' : 'Selected hub'}
          icon={Boxes}
          onClick={() => navigate('/inventory')}
        />
        <KpiCard
          label="Total Orders"
          value={loading ? '—' : formatNumber(filteredOrders.length)}
          trendLabel="+12.4%"
          trendDirection="up"
          contextText="vs prior cycle"
          icon={ShoppingCart}
          onClick={() => navigate('/orders')}
        />
        <KpiCard
          label="Monthly Revenue"
          value={loading ? '—' : formatINR(monthlyRevenue, true)}
          trendLabel="+8.2%"
          trendDirection="up"
          contextText="INR (excl. returns)"
          icon={IndianRupee}
          onClick={() => navigate('/sales')}
        />
        <KpiCard
          label="Pending Purchase Orders"
          value={loading ? '—' : formatNumber(pendingPoCount)}
          contextText="Awaiting approval / GRN"
          icon={ClipboardList}
          accent={pendingPoCount > 0 ? 'warning' : 'default'}
          onClick={() => navigate('/purchase-orders')}
        />
        <KpiCard
          label="Low Stock Products"
          value={loading ? '—' : formatNumber(lowStockCount)}
          contextText="At or below reorder"
          icon={AlertTriangle}
          accent={lowStockCount > 0 ? 'danger' : 'default'}
          onClick={() => navigate('/inventory')}
        />
      </section>

      {/* Primary Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Monthly Sales Revenue</h2>
              <p className="text-xs text-slate-500">Billed order revenue trajectory in INR (₹)</p>
            </div>
          </div>
          <RevenueChart data={filteredSeries} />
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Purchase vs Sales Comparison</h2>
              <p className="text-xs text-slate-500">Procurement spend against sales realizations</p>
            </div>
          </div>
          <PurchaseVsSalesChart data={filteredSeries} />
        </div>
      </section>

      {/* Secondary Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Inventory Distribution by Warehouse
              </h2>
              <p className="text-xs text-slate-500">Current valuation and capacity utilization</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/warehouses')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Manage warehouses
            </button>
          </div>
          <WarehouseDistChart rows={warehouseDistRows} />
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Top-Selling Products</h2>
              <p className="text-xs text-slate-500">Ranked by gross order value</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/reports')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Full report
            </button>
          </div>
          <TopProductsChart rows={topProducts} />
        </div>
      </section>

      {/* Tables Row: Recent Orders & Low Stock Products */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent Orders</h2>
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              All orders
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">Order #</th>
                  <th className="px-4 py-2.5 font-semibold">Customer</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.slice(0, 5).map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900">
                      {order.orderNumber}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 truncate max-w-[180px]">
                      {customerMap.get(order.customerId)?.name || 'Customer'}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatINR(order.totalAmount)}
                    </td>
                  </tr>
                ))}
                {filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                      No orders found for this selection.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Low-Stock Products</h2>
            <button
              type="button"
              onClick={() => navigate('/inventory')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Adjust stock
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">SKU & Product</th>
                  <th className="px-4 py-2.5 font-semibold">Warehouse</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Avail / Reorder</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lowStockRows.map((item) => {
                  const prod = productMap.get(item.productId);
                  const wh = warehouseMap.get(item.warehouseId);
                  const status = computeStockStatus(item.availableQty, item.reorderLevel);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900 truncate max-w-[180px]">
                          {prod?.name || item.productId}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">{prod?.sku}</div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{wh?.code || item.warehouseId}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                        {item.availableQty} / {item.reorderLevel}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={status} />
                      </td>
                    </tr>
                  );
                })}
                {lowStockRows.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                      All SKUs are healthy and above reorder thresholds.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Recent Inventory Movements */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Inventory Movements</h2>
            <p className="text-xs text-slate-500">Latest receipts, dispatches, transfers, and adjustments</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/inventory')}
            className="text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            Full movement ledger
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="px-4 py-2.5 font-semibold">Reference</th>
                <th className="px-4 py-2.5 font-semibold">Product</th>
                <th className="px-4 py-2.5 font-semibold">Warehouse</th>
                <th className="px-4 py-2.5 font-semibold">Type</th>
                <th className="px-4 py-2.5 font-semibold text-right">Delta</th>
                <th className="px-4 py-2.5 font-semibold text-right">Balance</th>
                <th className="px-4 py-2.5 font-semibold">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentMovements.map((mov) => {
                const prod = productMap.get(mov.productId);
                const wh = warehouseMap.get(mov.warehouseId);
                return (
                  <tr key={mov.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900">
                      {mov.referenceCode}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800">{prod?.name || mov.productId}</td>
                    <td className="px-4 py-2.5 text-slate-600">{wh?.name || mov.warehouseId}</td>
                    <td className="px-4 py-2.5 text-slate-700">{mov.type}</td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono tabular-nums font-semibold ${
                        mov.quantityDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {mov.quantityDelta >= 0 ? `+${mov.quantityDelta}` : mov.quantityDelta}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {mov.balanceAfter}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 font-mono tabular-nums whitespace-nowrap">
                      {formatDateTime(mov.timestamp)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
