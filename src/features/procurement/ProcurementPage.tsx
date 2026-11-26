import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { suppliersService } from '../../services/api/suppliersService';
import { productsService } from '../../services/api/productsService';
import { warehousesService } from '../../services/api/warehousesService';
import {
  GoodsReceivedNote,
  Product,
  PurchaseOrder,
  PurchaseRequest,
  Supplier,
  Warehouse,
} from '../../types';
import { formatDate, formatINR } from '../../utils/formatters';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { SelectInput, TextareaInput, TextInput } from '../../components/ui/FormFields';

export const ProcurementPage: React.FC = () => {
  const { activeOrg, actor, canWrite, notifyToast, storeVersion } = useApp();

  const [tab, setTab] = useState<'requests' | 'grns' | 'invoices'>('requests');
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [grns, setGrns] = useState<GoodsReceivedNote[]>([]);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);

  const [prOpen, setPrOpen] = useState(false);
  const [prDept, setPrDept] = useState('Warehouse Operations');
  const [prWhId, setPrWhId] = useState('');
  const [prProdId, setPrProdId] = useState('');
  const [prQty, setPrQty] = useState('25');
  const [prUrgency, setPrUrgency] = useState<PurchaseRequest['urgency']>('Standard');
  const [prNotes, setPrNotes] = useState('');

  const [convertPr, setConvertPr] = useState<PurchaseRequest | null>(null);
  const [convertSupplierId, setConvertSupplierId] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      suppliersService.listPurchaseRequests(activeOrg.id),
      suppliersService.listGrns(activeOrg.id),
      suppliersService.listPurchaseOrders(activeOrg.id),
      suppliersService.listSuppliers(activeOrg.id),
      productsService.list(activeOrg.id),
      warehousesService.list(activeOrg.id),
    ]).then(([reqs, grnList, poList, supList, prodList, whList]) => {
      if (!active) return;
      setRequests(reqs);
      setGrns(grnList);
      setPos(poList);
      setSuppliers(supList);
      setProducts(prodList);
      setWarehouses(whList);
      if (whList.length > 0) setPrWhId(whList[0].id);
      if (prodList.length > 0) setPrProdId(prodList[0].id);
      if (supList.length > 0) setConvertSupplierId(supList[0].id);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const prodMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const whMap = useMemo(() => new Map(warehouses.map((w) => [w.id, w])), [warehouses]);
  const poMap = useMemo(() => new Map(pos.map((p) => [p.id, p])), [pos]);
  const supMap = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);

  const handleCreatePr = async (e: React.FormEvent) => {
    e.preventDefault();
    const product = prodMap.get(prProdId);
    const qtyNum = Math.max(1, Number(prQty) || 1);
    await suppliersService.createPurchaseRequest(
      {
        orgId: activeOrg.id,
        department: prDept,
        warehouseId: prWhId,
        requestedBy: actor.name,
        productId: prProdId,
        quantity: qtyNum,
        estimatedTotal: (product?.purchasePrice || 0) * qtyNum,
        urgency: prUrgency,
        status: 'Pending Review',
        notes: prNotes.trim() || 'Replenishment requisition',
      },
      actor.name,
      actor.role
    );
    notifyToast('Purchase request submitted');
    setPrOpen(false);
    setPrNotes('');
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertPr || !convertSupplierId) return;
    await suppliersService.convertRequestToPo(
      activeOrg.id,
      convertPr.id,
      convertSupplierId,
      actor.name,
      actor.role
    );
    notifyToast(`Converted ${convertPr.requestNumber} to Purchase Order`);
    setConvertPr(null);
  };

  const prColumns: ColumnDef<PurchaseRequest>[] = [
    {
      key: 'requestNumber',
      header: 'PR #',
      render: (r) => <span className="font-mono font-medium text-slate-900">{r.requestNumber}</span>,
    },
    {
      key: 'product',
      header: 'Requested Item',
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">{prodMap.get(r.productId)?.name}</div>
          <div className="text-xs text-slate-500">
            {r.department} · {whMap.get(r.warehouseId)?.code}
          </div>
        </div>
      ),
    },
    {
      key: 'quantity',
      header: 'Qty',
      align: 'right',
      render: (r) => <span className="font-mono tabular-nums font-semibold">{r.quantity}</span>,
    },
    {
      key: 'estimatedTotal',
      header: 'Est. Value',
      align: 'right',
      render: (r) => <span className="font-mono tabular-nums">{formatINR(r.estimatedTotal)}</span>,
    },
    {
      key: 'urgency',
      header: 'Urgency',
      render: (r) => <StatusBadge status={r.urgency} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) =>
        canWrite && (r.status === 'Pending Review' || r.status === 'Approved') ? (
          <button
            type="button"
            onClick={() => setConvertPr(r)}
            className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 whitespace-nowrap"
          >
            Convert to PO
          </button>
        ) : null,
    },
  ];

  const grnColumns: ColumnDef<GoodsReceivedNote>[] = [
    {
      key: 'grnNumber',
      header: 'GRN #',
      render: (g) => <span className="font-mono font-medium text-slate-900">{g.grnNumber}</span>,
    },
    {
      key: 'poId',
      header: 'Purchase Order',
      render: (g) => <span className="font-mono text-slate-700">{poMap.get(g.poId)?.poNumber}</span>,
    },
    {
      key: 'warehouse',
      header: 'Warehouse',
      render: (g) => <span>{whMap.get(g.warehouseId)?.name}</span>,
    },
    {
      key: 'qty',
      header: 'Qty Received',
      align: 'right',
      render: (g) => <span className="font-mono tabular-nums font-semibold">{g.quantityReceived}</span>,
    },
    {
      key: 'invoice',
      header: 'Supplier Invoice Ref',
      render: (g) => <span className="font-mono text-xs">{g.supplierInvoiceNumber}</span>,
    },
    {
      key: 'inspection',
      header: 'QC Inspection',
      render: (g) => <StatusBadge status={g.inspectionStatus} />,
    },
    {
      key: 'date',
      header: 'Received Date',
      render: (g) => <span className="font-mono text-xs">{formatDate(g.receivedDate)}</span>,
    },
  ];

  const supplierInvoices = useMemo(() => {
    return pos.filter((p) => p.supplierInvoiceRef);
  }, [pos]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Procurement Operations
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Purchase requisitions, goods received notes (GRNs), and supplier invoice matching
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => setPrOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" />
            New Purchase Request
          </button>
        )}
      </div>

      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
        {[
          { id: 'requests', label: `Purchase Requests (${requests.length})` },
          { id: 'grns', label: `Goods Received Notes (${grns.length})` },
          { id: 'invoices', label: `Supplier Invoices (${supplierInvoices.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'requests' && (
        <DataTable data={requests} columns={prColumns} keyExtractor={(r) => r.id} />
      )}
      {tab === 'grns' && (
        <DataTable data={grns} columns={grnColumns} keyExtractor={(g) => g.id} />
      )}
      {tab === 'invoices' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <th className="px-4 py-2.5 font-semibold">Supplier Invoice #</th>
                <th className="px-4 py-2.5 font-semibold">PO Reference</th>
                <th className="px-4 py-2.5 font-semibold">Supplier</th>
                <th className="px-4 py-2.5 font-semibold text-right">Amount (₹)</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {supplierInvoices.map((po) => (
                <tr key={po.id}>
                  <td className="px-4 py-3 font-mono font-medium text-slate-900">
                    {po.supplierInvoiceRef}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-700">{po.poNumber}</td>
                  <td className="px-4 py-3 text-slate-700">{supMap.get(po.supplierId)?.name}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                    {formatINR(po.totalAmount)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={po.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* New Purchase Request Modal */}
      <Modal
        open={prOpen}
        onClose={() => setPrOpen(false)}
        title="Submit Purchase Request"
        subtitle="Internal requisition for procurement approval"
      >
        <form onSubmit={handleCreatePr} className="space-y-4">
          <TextInput
            id="pr-dept"
            label="Department"
            required
            value={prDept}
            onChange={(e) => setPrDept(e.target.value)}
          />
          <SelectInput
            id="pr-wh"
            label="Receiving Warehouse"
            value={prWhId}
            onChange={(e) => setPrWhId(e.target.value)}
            options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
          />
          <SelectInput
            id="pr-prod"
            label="Product"
            value={prProdId}
            onChange={(e) => setPrProdId(e.target.value)}
            options={products.map((p) => ({ value: p.id, label: `${p.sku} — ${p.name}` }))}
          />
          <div className="grid grid-cols-2 gap-3.5">
            <TextInput
              id="pr-qty"
              label="Requested Qty"
              type="number"
              required
              value={prQty}
              onChange={(e) => setPrQty(e.target.value)}
            />
            <SelectInput
              id="pr-urg"
              label="Urgency"
              value={prUrgency}
              onChange={(e) => setPrUrgency(e.target.value as PurchaseRequest['urgency'])}
              options={[
                { value: 'Standard', label: 'Standard' },
                { value: 'High', label: 'High' },
                { value: 'Critical', label: 'Critical' },
              ]}
            />
          </div>
          <TextareaInput
            id="pr-notes"
            label="Justification"
            value={prNotes}
            onChange={(e) => setPrNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setPrOpen(false)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              Submit Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Convert PR to PO Modal */}
      <Modal
        open={!!convertPr}
        onClose={() => setConvertPr(null)}
        title={`Convert ${convertPr?.requestNumber || ''} to Purchase Order`}
      >
        <form onSubmit={handleConvert} className="space-y-4">
          <SelectInput
            id="conv-sup"
            label="Select Approved Supplier"
            value={convertSupplierId}
            onChange={(e) => setConvertSupplierId(e.target.value)}
            options={suppliers.map((s) => ({ value: s.id, label: `${s.name} (${s.paymentTerms})` }))}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setConvertPr(null)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              Generate Purchase Order
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
