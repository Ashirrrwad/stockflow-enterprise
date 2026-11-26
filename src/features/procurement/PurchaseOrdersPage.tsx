import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, PackageCheck, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { suppliersService } from '../../services/api/suppliersService';
import { productsService } from '../../services/api/productsService';
import { warehousesService } from '../../services/api/warehousesService';
import { Product, PurchaseOrder, Supplier, Warehouse } from '../../types';
import { formatDate, formatINR } from '../../utils/formatters';
import { FilterBar } from '../../components/ui/FilterBar';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { SelectInput, TextareaInput, TextInput } from '../../components/ui/FormFields';

export const PurchaseOrdersPage: React.FC = () => {
  const { activeOrg, actor, canWrite, notifyToast, storeVersion } = useApp();

  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [supId, setSupId] = useState('');
  const [whId, setWhId] = useState('');
  const [prodId, setProdId] = useState('');
  const [qty, setQty] = useState('25');
  const [expectedDate, setExpectedDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState('');

  const [receivePo, setReceivePo] = useState<PurchaseOrder | null>(null);
  const [receiveQty, setReceiveQty] = useState('');
  const [supplierInv, setSupplierInv] = useState('');
  const [receiveError, setReceiveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      suppliersService.listPurchaseOrders(activeOrg.id),
      suppliersService.listSuppliers(activeOrg.id),
      productsService.list(activeOrg.id),
      warehousesService.list(activeOrg.id),
    ]).then(([poList, supList, prodList, whList]) => {
      if (!active) return;
      setPos(poList);
      setSuppliers(supList);
      setProducts(prodList);
      setWarehouses(whList);
      if (supList.length > 0) setSupId(supList[0].id);
      if (whList.length > 0) setWhId(whList[0].id);
      if (prodList.length > 0) setProdId(prodList[0].id);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const supMap = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);
  const whMap = useMemo(() => new Map(warehouses.map((w) => [w.id, w])), [warehouses]);
  const prodMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pos.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (q) {
        const sName = supMap.get(p.supplierId)?.name.toLowerCase() || '';
        return p.poNumber.toLowerCase().includes(q) || sName.includes(q);
      }
      return true;
    });
  }, [pos, statusFilter, search, supMap]);

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    await suppliersService.createPurchaseOrder(
      {
        orgId: activeOrg.id,
        supplierId: supId,
        warehouseId: whId,
        expectedDate,
        productId: prodId,
        quantity: Math.max(1, Number(qty) || 1),
        notes: notes.trim() || 'Standard replenishment PO',
      },
      actor.name,
      actor.role
    );
    notifyToast('Purchase Order created and queued for approval');
    setCreateOpen(false);
    setNotes('');
  };

  const handleApprove = async (po: PurchaseOrder) => {
    await suppliersService.approvePurchaseOrder(activeOrg.id, po.id, actor.name, actor.role);
    notifyToast(`Approved ${po.poNumber}`);
  };

  const openReceiveModal = (po: PurchaseOrder) => {
    const first = po.lines[0];
    const remaining = first ? Math.max(0, first.orderedQty - first.receivedQty) : 0;
    setReceivePo(po);
    setReceiveQty(String(remaining));
    setSupplierInv(po.supplierInvoiceRef || `INV-${po.poNumber.slice(-4)}`);
    setReceiveError(null);
  };

  const handleReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivePo) return;
    const first = receivePo.lines[0];
    const remaining = first ? first.orderedQty - first.receivedQty : 0;
    const q = Number(receiveQty);
    if (!Number.isFinite(q) || q <= 0 || q > remaining) {
      setReceiveError(`Enter a valid quantity between 1 and ${remaining}.`);
      return;
    }
    if (supplierInv.trim().length < 3) {
      setReceiveError('Supplier invoice reference is required.');
      return;
    }
    await suppliersService.receiveGoods(
      activeOrg.id,
      receivePo.id,
      Math.trunc(q),
      supplierInv.trim(),
      actor.name,
      actor.role
    );
    notifyToast(`Posted GRN for ${receivePo.poNumber} (+${Math.trunc(q)} units)`);
    setReceivePo(null);
  };

  const columns: ColumnDef<PurchaseOrder>[] = [
    {
      key: 'poNumber',
      header: 'PO #',
      sortValue: (p) => p.poNumber,
      render: (p) => (
        <div>
          <div className="font-mono font-medium text-slate-900">{p.poNumber}</div>
          <div className="text-xs text-slate-500 font-mono">{formatDate(p.orderDate)}</div>
        </div>
      ),
    },
    {
      key: 'supplier',
      header: 'Supplier',
      render: (p) => (
        <div>
          <div className="font-medium text-slate-900">{supMap.get(p.supplierId)?.name}</div>
          <div className="text-xs text-slate-500">To: {whMap.get(p.warehouseId)?.name}</div>
        </div>
      ),
    },
    {
      key: 'delivery',
      header: 'Delivery Progress',
      render: (p) => {
        const ordered = p.lines.reduce((s, l) => s + l.orderedQty, 0);
        const received = p.lines.reduce((s, l) => s + l.receivedQty, 0);
        return (
          <div className="text-xs">
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {received} / {ordered} units
            </span>
            <div className="text-slate-500 truncate max-w-[180px]">
              {p.lines.map((l) => prodMap.get(l.productId)?.sku).join(', ')}
            </div>
          </div>
        );
      },
    },
    {
      key: 'totalAmount',
      header: 'Total (₹)',
      align: 'right',
      sortValue: (p) => p.totalAmount,
      render: (p) => (
        <span className="font-mono tabular-nums font-semibold text-slate-900">
          {formatINR(p.totalAmount)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <StatusBadge status={p.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) =>
        canWrite ? (
          <div className="inline-flex items-center gap-2 justify-end">
            {p.status === 'Pending Approval' && (
              <button
                type="button"
                onClick={() => handleApprove(p)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100 whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Approve
              </button>
            )}
            {(p.status === 'Approved' || p.status === 'Partially Received') && (
              <button
                type="button"
                onClick={() => openReceiveModal(p)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 whitespace-nowrap"
              >
                <PackageCheck className="w-3.5 h-3.5" />
                Receive GRN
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
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Purchase Orders</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            PO approval workflow, partial delivery tracking, and automated warehouse GRN receiving
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" />
            Create Purchase Order
          </button>
        )}
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search PO # or supplier..."
        filters={[
          {
            id: 'po-status',
            label: 'Status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'ALL', label: 'All Statuses' },
              { value: 'Pending Approval', label: 'Pending Approval' },
              { value: 'Approved', label: 'Approved' },
              { value: 'Partially Received', label: 'Partially Received' },
              { value: 'Received', label: 'Received' },
            ],
          },
        ]}
      />

      <DataTable data={filtered} columns={columns} keyExtractor={(p) => p.id} />

      {/* Create PO Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Purchase Order"
      >
        <form onSubmit={handleCreatePo} className="space-y-4">
          <SelectInput
            id="po-sup"
            label="Supplier"
            value={supId}
            onChange={(e) => setSupId(e.target.value)}
            options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
          />
          <SelectInput
            id="po-wh"
            label="Destination Warehouse"
            value={whId}
            onChange={(e) => setWhId(e.target.value)}
            options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
          />
          <SelectInput
            id="po-prod"
            label="Product"
            value={prodId}
            onChange={(e) => setProdId(e.target.value)}
            options={products.map((p) => ({
              value: p.id,
              label: `${p.sku} — ${p.name} (${formatINR(p.purchasePrice)})`,
            }))}
          />
          <div className="grid grid-cols-2 gap-3.5">
            <TextInput
              id="po-qty"
              label="Order Quantity"
              type="number"
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
            <TextInput
              id="po-eta"
              label="Expected Delivery"
              type="date"
              required
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
            />
          </div>
          <TextareaInput
            id="po-notes"
            label="Delivery Instructions"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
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
              Submit Purchase Order
            </button>
          </div>
        </form>
      </Modal>

      {/* Partial / Full Receive GRN Modal */}
      <Modal
        open={!!receivePo}
        onClose={() => setReceivePo(null)}
        title={`Receive Goods (GRN) — ${receivePo?.poNumber || ''}`}
        subtitle="Supports partial or full lot receiving directly into warehouse stock"
      >
        {receivePo && (
          <form onSubmit={handleReceiveSubmit} className="space-y-4">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs space-y-1">
              <div className="font-medium text-slate-900">
                {prodMap.get(receivePo.lines[0]?.productId)?.name}
              </div>
              <div className="text-slate-600 font-mono">
                Ordered: {receivePo.lines[0]?.orderedQty} · Already Received:{' '}
                {receivePo.lines[0]?.receivedQty}
              </div>
            </div>
            <TextInput
              id="grn-qty"
              label="Quantity Received in This Lot"
              type="number"
              required
              value={receiveQty}
              onChange={(e) => setReceiveQty(e.target.value)}
            />
            <TextInput
              id="grn-inv"
              label="Supplier Invoice Reference"
              required
              value={supplierInv}
              onChange={(e) => setSupplierInv(e.target.value)}
            />
            {receiveError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
                {receiveError}
              </p>
            )}
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setReceivePo(null)}
                className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
              >
                Post GRN & Update Stock
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
