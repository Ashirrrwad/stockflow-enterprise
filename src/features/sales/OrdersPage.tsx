import React, { useEffect, useMemo, useState } from 'react';
import { Plus, RotateCcw, Truck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ordersService } from '../../services/api/ordersService';
import { customersService } from '../../services/api/customersService';
import { productsService } from '../../services/api/productsService';
import { warehousesService } from '../../services/api/warehousesService';
import { Customer, Product, SalesOrder, SalesOrderStatus, Warehouse } from '../../types';
import { computeOrderTotals } from '../../utils/calculations';
import { formatDate, formatINR } from '../../utils/formatters';
import { FilterBar } from '../../components/ui/FilterBar';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { SelectInput, TextareaInput, TextInput } from '../../components/ui/FormFields';

export const OrdersPage: React.FC = () => {
  const { activeOrg, actor, canWrite, notifyToast, storeVersion } = useApp();

  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [detailOrder, setDetailOrder] = useState<SalesOrder | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [customerId, setCustomerId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState('10');
  const [expectedDate, setExpectedDate] = useState(
    new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  );

  const [shipOrder, setShipOrder] = useState<SalesOrder | null>(null);
  const [carrier, setCarrier] = useState('Blue Dart Surface Express');
  const [trackingNumber, setTrackingNumber] = useState('');

  const [returnOrder, setReturnOrder] = useState<SalesOrder | null>(null);
  const [returnReason, setReturnReason] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      ordersService.list(activeOrg.id),
      customersService.listCustomers(activeOrg.id),
      productsService.list(activeOrg.id),
      warehousesService.list(activeOrg.id),
    ]).then(([ords, custs, prods, whs]) => {
      if (!active) return;
      setOrders(ords);
      setCustomers(custs);
      setProducts(prods);
      setWarehouses(whs);
      if (custs.length > 0) setCustomerId(custs[0].id);
      if (whs.length > 0) setWarehouseId(whs[0].id);
      if (prods.length > 0) setProductId(prods[0].id);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const custMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const whMap = useMemo(() => new Map(warehouses.map((w) => [w.id, w])), [warehouses]);
  const prodMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (q) {
        const custName = custMap.get(o.customerId)?.name.toLowerCase() || '';
        return o.orderNumber.toLowerCase().includes(q) || custName.includes(q);
      }
      return true;
    });
  }, [orders, statusFilter, search, custMap]);

  const previewTotals = useMemo(() => {
    const prod = prodMap.get(productId);
    const q = Math.max(1, Number(qty) || 1);
    if (!prod) return { subtotal: 0, taxAmount: 0, totalAmount: 0 };
    return computeOrderTotals([
      { quantity: q, unitPrice: prod.sellingPrice, taxPercent: prod.taxRatePercent },
    ]);
  }, [prodMap, productId, qty]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const prod = prodMap.get(productId);
    if (!prod || !customerId || !warehouseId) return;
    const q = Math.max(1, Number(qty) || 1);

    const created = await ordersService.create(
      {
        orgId: activeOrg.id,
        customerId,
        warehouseId,
        expectedDeliveryDate: expectedDate,
        lines: [
          {
            productId: prod.id,
            quantity: q,
            unitPrice: prod.sellingPrice,
            taxPercent: prod.taxRatePercent,
          },
        ],
      },
      actor.name,
      actor.role
    );
    notifyToast(`Created ${created.orderNumber} & generated invoice`);
    setCreateOpen(false);
  };

  const handleStatusChange = async (order: SalesOrder, status: SalesOrderStatus) => {
    await ordersService.updateStatus(activeOrg.id, order.id, status, {}, actor.name, actor.role);
    notifyToast(`${order.orderNumber} marked ${status}`);
  };

  const handleShipSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shipOrder) return;
    await ordersService.updateStatus(
      activeOrg.id,
      shipOrder.id,
      'Shipped',
      {
        carrier: carrier.trim(),
        trackingNumber: trackingNumber.trim() || `AWB-${Date.now().toString().slice(-8)}`,
      },
      actor.name,
      actor.role
    );
    notifyToast(`Dispatched ${shipOrder.orderNumber} and deducted warehouse stock`);
    setShipOrder(null);
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnOrder) return;
    await ordersService.updateStatus(
      activeOrg.id,
      returnOrder.id,
      'Returned',
      { returnReason: returnReason.trim() || 'Customer RMA return' },
      actor.name,
      actor.role
    );
    notifyToast(`Processed return for ${returnOrder.orderNumber} and restocked items`);
    setReturnOrder(null);
    setReturnReason('');
  };

  const columns: ColumnDef<SalesOrder>[] = [
    {
      key: 'orderNumber',
      header: 'Order #',
      sortValue: (o) => o.orderNumber,
      render: (o) => (
        <div>
          <div className="font-mono font-medium text-slate-900">{o.orderNumber}</div>
          <div className="text-xs text-slate-500 font-mono">{formatDate(o.orderDate)}</div>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (o) => (
        <div>
          <div className="font-medium text-slate-900">{custMap.get(o.customerId)?.name}</div>
          <div className="text-xs text-slate-500">From: {whMap.get(o.warehouseId)?.name}</div>
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Line Items',
      render: (o) => (
        <span className="text-xs text-slate-700 font-mono tabular-nums">
          {o.lines.length} SKU(s) · {o.lines.reduce((s, l) => s + l.quantity, 0)} units
        </span>
      ),
    },
    {
      key: 'totalAmount',
      header: 'Grand Total (₹)',
      align: 'right',
      sortValue: (o) => o.totalAmount,
      render: (o) => (
        <span className="font-mono tabular-nums font-semibold text-slate-900">
          {formatINR(o.totalAmount)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (o) => <StatusBadge status={o.status} />,
    },
    {
      key: 'actions',
      header: 'Fulfillment',
      align: 'right',
      render: (o) =>
        canWrite ? (
          <div
            className="inline-flex items-center gap-1.5 justify-end"
            onClick={(e) => e.stopPropagation()}
          >
            {o.status === 'Confirmed' && (
              <button
                type="button"
                onClick={() => handleStatusChange(o, 'Packed')}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50"
              >
                Pack
              </button>
            )}
            {(o.status === 'Confirmed' || o.status === 'Packed') && (
              <button
                type="button"
                onClick={() => {
                  setShipOrder(o);
                  setTrackingNumber(`AWB-${Math.floor(10000000 + Math.random() * 90000000)}`);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
              >
                <Truck className="w-3 h-3" />
                Ship
              </button>
            )}
            {o.status === 'Shipped' && (
              <button
                type="button"
                onClick={() => handleStatusChange(o, 'Delivered')}
                className="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
              >
                Mark Delivered
              </button>
            )}
            {(o.status === 'Shipped' || o.status === 'Delivered') && (
              <button
                type="button"
                onClick={() => setReturnOrder(o)}
                aria-label={`Process return for ${o.orderNumber}`}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded hover:bg-red-100"
              >
                <RotateCcw className="w-3 h-3" />
                Return
              </button>
            )}
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Sales Orders</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create customer orders with GST calculation, shipment dispatch, and RMA returns
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" />
            Create Order
          </button>
        )}
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search order # or customer..."
        filters={[
          {
            id: 'ord-status',
            label: 'Status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'ALL', label: 'All Statuses' },
              { value: 'Confirmed', label: 'Confirmed' },
              { value: 'Packed', label: 'Packed' },
              { value: 'Shipped', label: 'Shipped' },
              { value: 'Delivered', label: 'Delivered' },
              { value: 'Returned', label: 'Returned' },
            ],
          },
        ]}
      />

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(o) => o.id}
        onRowClick={setDetailOrder}
      />

      {/* Order Detail Modal */}
      <Modal
        open={!!detailOrder}
        onClose={() => setDetailOrder(null)}
        title={detailOrder?.orderNumber || 'Order Details'}
        subtitle={
          detailOrder
            ? `${custMap.get(detailOrder.customerId)?.name} · Warehouse: ${whMap.get(detailOrder.warehouseId)?.name}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {detailOrder && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <StatusBadge status={detailOrder.status} />
              <div className="text-xs font-mono text-slate-500">
                Expected Delivery: {formatDate(detailOrder.expectedDeliveryDate)}
              </div>
            </div>

            <div className="border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="px-3 py-2 font-semibold">Product</th>
                    <th className="px-3 py-2 font-semibold text-right">Qty</th>
                    <th className="px-3 py-2 font-semibold text-right">Unit Price</th>
                    <th className="px-3 py-2 font-semibold text-right">GST</th>
                    <th className="px-3 py-2 font-semibold text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detailOrder.lines.map((line, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {prodMap.get(line.productId)?.name}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {line.quantity}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {formatINR(line.unitPrice)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {line.taxPercent}%
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums font-medium">
                        {formatINR(line.quantity * line.unitPrice * (1 + line.taxPercent / 100))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal</span>
                <span className="font-mono tabular-nums">{formatINR(detailOrder.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">GST Tax</span>
                <span className="font-mono tabular-nums">{formatINR(detailOrder.taxAmount)}</span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-slate-200 font-semibold text-sm text-slate-900">
                <span>Total Amount</span>
                <span className="font-mono tabular-nums">{formatINR(detailOrder.totalAmount)}</span>
              </div>
            </div>

            {detailOrder.carrier && (
              <div className="text-xs text-slate-600">
                Shipment: <strong>{detailOrder.carrier}</strong> · Tracking{' '}
                <span className="font-mono">{detailOrder.trackingNumber}</span>
              </div>
            )}
            {detailOrder.returnReason && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2.5">
                Return Reason: {detailOrder.returnReason}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Create Sales Order Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Sales Order"
        subtitle="Automatically generates customer invoice and updates receivables"
      >
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <SelectInput
            id="so-cust"
            label="Customer"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            options={customers.map((c) => ({ value: c.id, label: c.name }))}
          />
          <SelectInput
            id="so-wh"
            label="Fulfillment Warehouse"
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
          />
          <SelectInput
            id="so-prod"
            label="Product"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            options={products.map((p) => ({
              value: p.id,
              label: `${p.sku} — ${p.name} (${formatINR(p.sellingPrice)})`,
            }))}
          />
          <div className="grid grid-cols-2 gap-3.5">
            <TextInput
              id="so-qty"
              label="Quantity"
              type="number"
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
            <TextInput
              id="so-eta"
              label="Expected Delivery"
              type="date"
              required
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
            />
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-mono tabular-nums">{formatINR(previewTotals.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">GST</span>
              <span className="font-mono tabular-nums">{formatINR(previewTotals.taxAmount)}</span>
            </div>
            <div className="flex justify-between font-semibold text-slate-900 pt-1 border-t border-slate-200">
              <span>Order Total</span>
              <span className="font-mono tabular-nums">{formatINR(previewTotals.totalAmount)}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              Confirm Order
            </button>
          </div>
        </form>
      </Modal>

      {/* Ship Order Modal */}
      <Modal
        open={!!shipOrder}
        onClose={() => setShipOrder(null)}
        title={`Dispatch Shipment — ${shipOrder?.orderNumber || ''}`}
      >
        <form onSubmit={handleShipSubmit} className="space-y-4">
          <TextInput
            id="ship-carrier"
            label="Logistics Carrier"
            required
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
          />
          <TextInput
            id="ship-awb"
            label="Tracking / AWB Number"
            required
            value={trackingNumber}
            onChange={(e) => setTrackingNumber(e.target.value)}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShipOrder(null)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              Confirm Dispatch
            </button>
          </div>
        </form>
      </Modal>

      {/* Return Modal */}
      <Modal
        open={!!returnOrder}
        onClose={() => setReturnOrder(null)}
        title={`Process Return — ${returnOrder?.orderNumber || ''}`}
        subtitle="Restocks returned line items into fulfillment warehouse"
      >
        <form onSubmit={handleReturnSubmit} className="space-y-4">
          <TextareaInput
            id="ret-reason"
            label="Return / RMA Reason"
            required
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
            placeholder="Specification mismatch, transit damage, or excess order..."
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setReturnOrder(null)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700"
            >
              Confirm Return & Restock
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
