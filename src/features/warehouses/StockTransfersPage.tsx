import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { warehousesService } from '../../services/api/warehousesService';
import { productsService } from '../../services/api/productsService';
import { Product, StockTransfer, TransferStatus, Warehouse } from '../../types';
import { formatDate } from '../../utils/formatters';
import { FilterBar } from '../../components/ui/FilterBar';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { SelectInput, TextareaInput, TextInput } from '../../components/ui/FormFields';

export const StockTransfersPage: React.FC = () => {
  const { activeOrg, actor, canWrite, notifyToast, storeVersion } = useApp();

  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const [sourceId, setSourceId] = useState('');
  const [destId, setDestId] = useState('');
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState('10');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      warehousesService.listTransfers(activeOrg.id),
      warehousesService.list(activeOrg.id),
      productsService.list(activeOrg.id),
    ]).then(([trfs, whs, prods]) => {
      if (!active) return;
      setTransfers(trfs);
      setWarehouses(whs);
      setProducts(prods);
      if (whs.length >= 2) {
        setSourceId(whs[0].id);
        setDestId(whs[1].id);
      }
      if (prods.length > 0) setProductId(prods[0].id);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const whMap = useMemo(() => new Map(warehouses.map((w) => [w.id, w])), [warehouses]);
  const prodMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transfers.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (q) {
        const prodName = prodMap.get(t.productId)?.name.toLowerCase() || '';
        return t.transferNumber.toLowerCase().includes(q) || prodName.includes(q);
      }
      return true;
    });
  }, [transfers, statusFilter, search, prodMap]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceId || !destId || sourceId === destId) {
      setFormError('Source and destination warehouses must be different.');
      return;
    }
    const quantity = Number(qty);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setFormError('Quantity must be greater than 0.');
      return;
    }

    await warehousesService.createTransfer(
      {
        orgId: activeOrg.id,
        sourceWarehouseId: sourceId,
        destinationWarehouseId: destId,
        productId,
        quantity: Math.trunc(quantity),
        status: 'In Transit',
        requestedBy: actor.name,
        dispatchedDate: new Date().toISOString().slice(0, 10),
        expectedDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
        notes: notes.trim() || 'Inter-hub stock rebalance',
      },
      actor.name,
      actor.role
    );
    notifyToast('Stock transfer dispatched');
    setCreateOpen(false);
    setNotes('');
  };

  const handleAdvanceStatus = async (trf: StockTransfer, nextStatus: TransferStatus) => {
    await warehousesService.updateTransferStatus(
      activeOrg.id,
      trf.id,
      nextStatus,
      actor.name,
      actor.role
    );
    notifyToast(`Transfer ${trf.transferNumber} marked ${nextStatus}`);
  };

  const columns: ColumnDef<StockTransfer>[] = [
    {
      key: 'transferNumber',
      header: 'Transfer #',
      sortValue: (t) => t.transferNumber,
      render: (t) => <span className="font-mono font-medium text-slate-900">{t.transferNumber}</span>,
    },
    {
      key: 'route',
      header: 'Route',
      render: (t) => (
        <div className="flex items-center gap-1.5 text-xs">
          <span className="font-medium text-slate-800">{whMap.get(t.sourceWarehouseId)?.code}</span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-medium text-slate-800">
            {whMap.get(t.destinationWarehouseId)?.code}
          </span>
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Product',
      render: (t) => (
        <div>
          <div className="font-medium text-slate-900">{prodMap.get(t.productId)?.name}</div>
          <div className="text-xs text-slate-500 font-mono">{prodMap.get(t.productId)?.sku}</div>
        </div>
      ),
    },
    {
      key: 'quantity',
      header: 'Qty',
      align: 'right',
      sortValue: (t) => t.quantity,
      render: (t) => <span className="font-mono tabular-nums font-semibold">{t.quantity}</span>,
    },
    {
      key: 'expectedDate',
      header: 'Expected ETA',
      render: (t) => <span className="text-xs font-mono">{formatDate(t.expectedDate)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (t) =>
        canWrite ? (
          <div className="inline-flex items-center gap-2 justify-end">
            {t.status === 'Draft' && (
              <button
                type="button"
                onClick={() => handleAdvanceStatus(t, 'In Transit')}
                className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
              >
                Dispatch
              </button>
            )}
            {t.status === 'In Transit' && (
              <button
                type="button"
                onClick={() => handleAdvanceStatus(t, 'Completed')}
                className="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
              >
                Mark Received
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
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Stock Transfers</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Coordinate inter-warehouse inventory rebalancing with automated stock ledger entries
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" />
            New Transfer
          </button>
        )}
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search transfer # or product..."
        filters={[
          {
            id: 'trf-status',
            label: 'Status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'ALL', label: 'All Statuses' },
              { value: 'Draft', label: 'Draft' },
              { value: 'In Transit', label: 'In Transit' },
              { value: 'Completed', label: 'Completed' },
            ],
          },
        ]}
      />

      <DataTable data={filtered} columns={columns} keyExtractor={(t) => t.id} />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule Inter-Warehouse Transfer"
        subtitle="Move inventory between hubs within your organization"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <SelectInput
              id="trf-src"
              label="Source Warehouse"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
              options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
            />
            <SelectInput
              id="trf-dst"
              label="Destination Warehouse"
              value={destId}
              onChange={(e) => setDestId(e.target.value)}
              options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
            />
          </div>
          <SelectInput
            id="trf-prod"
            label="Product"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            options={products.map((p) => ({ value: p.id, label: `${p.sku} — ${p.name}` }))}
          />
          <TextInput
            id="trf-qty"
            label="Transfer Quantity"
            type="number"
            required
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
          <TextareaInput
            id="trf-notes"
            label="Transfer Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Reason or carrier vehicle reference..."
          />
          {formError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
              {formError}
            </p>
          )}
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
              Dispatch Transfer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
