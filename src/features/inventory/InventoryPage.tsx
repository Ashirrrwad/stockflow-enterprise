import React, { useEffect, useMemo, useState } from 'react';
import { History, SlidersHorizontal } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { inventoryService } from '../../services/api/inventoryService';
import { productsService } from '../../services/api/productsService';
import { warehousesService } from '../../services/api/warehousesService';
import { InventoryItem, InventoryMovement, MovementType, Product, Warehouse } from '../../types';
import { computeStockStatus } from '../../utils/calculations';
import { formatDate, formatDateTime, formatINR, formatNumber } from '../../utils/formatters';
import { FilterBar } from '../../components/ui/FilterBar';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { SelectInput, TextareaInput, TextInput } from '../../components/ui/FormFields';

interface EnrichedInventoryRow extends InventoryItem {
  productName: string;
  sku: string;
  category: string;
  warehouseName: string;
  stockStatus: string;
  unitCost: number;
}

export const InventoryPage: React.FC = () => {
  const { activeOrg, actor, canWrite, notifyToast, storeVersion } = useApp();

  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [detailRow, setDetailRow] = useState<EnrichedInventoryRow | null>(null);
  const [adjustRow, setAdjustRow] = useState<EnrichedInventoryRow | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [deltaQty, setDeltaQty] = useState('');
  const [movementType, setMovementType] = useState<MovementType>('Stock Adjustment');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      inventoryService.list(activeOrg.id),
      productsService.list(activeOrg.id),
      warehousesService.list(activeOrg.id),
      inventoryService.listMovements(activeOrg.id),
    ]).then(([inv, prods, whs, movs]) => {
      if (!active) return;
      setInventory(inv);
      setProducts(prods);
      setWarehouses(whs);
      setMovements(movs);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const warehouseMap = useMemo(() => new Map(warehouses.map((w) => [w.id, w])), [warehouses]);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))).sort(),
    [products]
  );

  const enrichedRows: EnrichedInventoryRow[] = useMemo(() => {
    return inventory.map((item) => {
      const prod = productMap.get(item.productId);
      const wh = warehouseMap.get(item.warehouseId);
      return {
        ...item,
        productName: prod?.name || 'Unknown Product',
        sku: prod?.sku || item.productId,
        category: prod?.category || 'General',
        warehouseName: wh?.name || item.warehouseId,
        stockStatus: computeStockStatus(item.availableQty, item.reorderLevel),
        unitCost: prod?.purchasePrice || 0,
      };
    });
  }, [inventory, productMap, warehouseMap]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedRows.filter((row) => {
      if (warehouseFilter !== 'ALL' && row.warehouseId !== warehouseFilter) return false;
      if (categoryFilter !== 'ALL' && row.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && row.stockStatus !== statusFilter) return false;
      if (q) {
        return (
          row.productName.toLowerCase().includes(q) ||
          row.sku.toLowerCase().includes(q) ||
          row.warehouseName.toLowerCase().includes(q) ||
          row.binLocation.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [enrichedRows, search, warehouseFilter, categoryFilter, statusFilter]);

  const openAdjustModal = (row: EnrichedInventoryRow) => {
    setAdjustRow(row);
    setDeltaQty('');
    setMovementType('Stock Adjustment');
    setReason('');
    setFormError(null);
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustRow) return;
    const parsedDelta = Number(deltaQty);
    if (!Number.isFinite(parsedDelta) || parsedDelta === 0) {
      setFormError('Enter a non-zero integer quantity adjustment (e.g., 25 or -5).');
      return;
    }
    if (adjustRow.availableQty + parsedDelta < 0) {
      setFormError(`Cannot reduce available stock below 0 (current: ${adjustRow.availableQty}).`);
      return;
    }
    if (reason.trim().length < 4) {
      setFormError('Provide a clear audit reason (minimum 4 characters).');
      return;
    }

    await inventoryService.adjustStock({
      orgId: activeOrg.id,
      inventoryId: adjustRow.id,
      quantityDelta: Math.trunc(parsedDelta),
      type: movementType,
      reason: reason.trim(),
      performedBy: actor.name,
      actorRole: actor.role,
    });

    notifyToast(
      `Adjusted ${adjustRow.sku} by ${parsedDelta > 0 ? `+${parsedDelta}` : parsedDelta} units`
    );
    setAdjustRow(null);
  };

  const columns: ColumnDef<EnrichedInventoryRow>[] = [
    {
      key: 'productName',
      header: 'Product',
      sortValue: (r) => r.productName,
      render: (r) => (
        <div className="min-w-[165px] max-w-[190px]">
          <div className="font-medium text-slate-900 truncate">{r.productName}</div>
          <div className="text-[11px] text-slate-500 font-mono whitespace-nowrap">
            {r.sku} · {r.binLocation}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortValue: (r) => r.category,
      render: (r) => <span className="text-xs text-slate-700 whitespace-nowrap">{r.category}</span>,
    },
    {
      key: 'warehouseName',
      header: 'Warehouse',
      sortValue: (r) => r.warehouseName,
      render: (r) => <span className="text-xs text-slate-700 whitespace-nowrap">{r.warehouseName}</span>,
    },
    {
      key: 'availableQty',
      header: 'Avail',
      align: 'right',
      sortValue: (r) => r.availableQty,
      render: (r) => (
        <span className="font-mono tabular-nums font-semibold text-slate-900">
          {formatNumber(r.availableQty)}
        </span>
      ),
    },
    {
      key: 'reservedQty',
      header: 'Resv',
      align: 'right',
      sortValue: (r) => r.reservedQty,
      render: (r) => (
        <span className="font-mono tabular-nums text-slate-600">{formatNumber(r.reservedQty)}</span>
      ),
    },
    {
      key: 'reorderLevel',
      header: 'Reorder',
      align: 'right',
      sortValue: (r) => r.reorderLevel,
      render: (r) => (
        <span className="font-mono tabular-nums text-slate-600">{formatNumber(r.reorderLevel)}</span>
      ),
    },
    {
      key: 'stockStatus',
      header: 'Status',
      sortValue: (r) => r.stockStatus,
      render: (r) => <StatusBadge status={r.stockStatus} />,
    },
    {
      key: 'lastUpdated',
      header: 'Updated',
      sortValue: (r) => r.lastUpdated,
      render: (r) => (
        <span
          title={formatDateTime(r.lastUpdated)}
          className="text-[11px] font-mono tabular-nums text-slate-500 whitespace-nowrap"
        >
          {formatDate(r.lastUpdated)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1.5 justify-end whitespace-nowrap">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDetailRow(r);
            }}
            aria-label={`View details for ${r.sku} at ${r.warehouseName}`}
            className="px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap"
          >
            Details
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openAdjustModal(r);
              }}
              aria-label={`Adjust stock for ${r.sku} at ${r.warehouseName}`}
              className="px-2 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 whitespace-nowrap"
            >
              Adjust
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Inventory Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time bin-level stock visibility, cycle count adjustments, and movement audit log
          </p>
        </div>

        <button
          type="button"
          onClick={() => setHistoryOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap self-start"
        >
          <History className="w-4 h-4" />
          Movement History ({movements.length})
        </button>
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search product name, SKU, or bin..."
        filters={[
          {
            id: 'inv-wh-filter',
            label: 'Warehouse',
            value: warehouseFilter,
            onChange: setWarehouseFilter,
            options: [
              { value: 'ALL', label: 'All Warehouses' },
              ...warehouses.map((w) => ({ value: w.id, label: w.name })),
            ],
          },
          {
            id: 'inv-cat-filter',
            label: 'Category',
            value: categoryFilter,
            onChange: setCategoryFilter,
            options: [
              { value: 'ALL', label: 'All Categories' },
              ...categories.map((c) => ({ value: c, label: c })),
            ],
          },
          {
            id: 'inv-status-filter',
            label: 'Status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'ALL', label: 'All Statuses' },
              { value: 'In Stock', label: 'In Stock' },
              { value: 'Low Stock', label: 'Low Stock' },
              { value: 'Out of Stock', label: 'Out of Stock' },
              { value: 'Overstocked', label: 'Overstocked' },
            ],
          },
        ]}
      />

      <DataTable
        data={filteredRows}
        columns={columns}
        keyExtractor={(r) => r.id}
        loading={loading}
        pageSize={8}
        compact
        onRowClick={setDetailRow}
      />

      {/* Inventory Item Detail Modal */}
      <Modal
        open={!!detailRow}
        onClose={() => setDetailRow(null)}
        title={detailRow?.productName || 'Stock Item Details'}
        subtitle={detailRow ? `${detailRow.sku} · ${detailRow.warehouseName}` : undefined}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDetailRow(null)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Close
            </button>
            {canWrite && detailRow && (
              <button
                type="button"
                onClick={() => {
                  const target = detailRow;
                  setDetailRow(null);
                  openAdjustModal(target);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Adjust Stock
              </button>
            )}
          </>
        }
      >
        {detailRow && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-md">
              <div>
                <div className="text-xs text-slate-500">Available Quantity</div>
                <div className="text-lg font-mono font-semibold tabular-nums text-slate-900">
                  {formatNumber(detailRow.availableQty)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Stock Valuation</div>
                <div className="text-lg font-mono font-semibold tabular-nums text-slate-900">
                  {formatINR(detailRow.availableQty * detailRow.unitCost)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Reserved for Orders</div>
                <div className="font-mono tabular-nums font-medium text-slate-800">
                  {formatNumber(detailRow.reservedQty)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Reorder Threshold</div>
                <div className="font-mono tabular-nums font-medium text-slate-800">
                  {formatNumber(detailRow.reorderLevel)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-y-2.5 text-xs">
              <div className="text-slate-500">Bin Location</div>
              <div className="font-mono font-medium text-slate-900">{detailRow.binLocation}</div>
              <div className="text-slate-500">Batch Number</div>
              <div className="font-mono text-slate-900">{detailRow.batchNumber || 'Not tracked'}</div>
              <div className="text-slate-500">Expiry Date</div>
              <div className="font-mono text-slate-900">{detailRow.expiryDate || 'N/A'}</div>
              <div className="text-slate-500">Status</div>
              <div>
                <StatusBadge status={detailRow.stockStatus} />
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Stock Adjustment Modal */}
      <Modal
        open={!!adjustRow}
        onClose={() => setAdjustRow(null)}
        title="Adjust Stock Level"
        subtitle={
          adjustRow ? `${adjustRow.productName} (${adjustRow.sku}) · ${adjustRow.warehouseName}` : ''
        }
      >
        {adjustRow && (
          <form onSubmit={handleAdjustSubmit} className="space-y-4">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between text-xs">
              <span className="text-slate-600">Current Available Quantity</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                {adjustRow.availableQty} units
              </span>
            </div>

            <SelectInput
              id="adj-type"
              label="Movement Type"
              value={movementType}
              onChange={(e) => setMovementType(e.target.value as MovementType)}
              options={[
                { value: 'Stock Adjustment', label: 'Stock Adjustment (Cycle Count)' },
                { value: 'Goods Receipt', label: 'Manual Goods Receipt (+)' },
                { value: 'Sales Return', label: 'Customer Return Restock (+)' },
              ]}
            />

            <TextInput
              id="adj-delta"
              label="Quantity Delta (positive to add, negative to deduct)"
              type="number"
              required
              value={deltaQty}
              onChange={(e) => setDeltaQty(e.target.value)}
              placeholder="e.g. 25 or -5"
            />

            <TextareaInput
              id="adj-reason"
              label="Adjustment Reason"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Cycle count reconciliation, damaged write-off, or manual receipt..."
            />

            {formError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setAdjustRow(null)}
                className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
              >
                Save Adjustment
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Movement History Modal */}
      <Modal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Inventory Movement Ledger"
        subtitle={`Complete audit log of stock movements for ${activeOrg.name}`}
        maxWidthClass="max-w-4xl"
      >
        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="px-3.5 py-2.5 font-semibold">Ref</th>
                <th className="px-3.5 py-2.5 font-semibold">SKU</th>
                <th className="px-3.5 py-2.5 font-semibold">Warehouse</th>
                <th className="px-3.5 py-2.5 font-semibold">Type & Reason</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Delta</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">After</th>
                <th className="px-3.5 py-2.5 font-semibold">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((mov) => {
                const prod = productMap.get(mov.productId);
                const wh = warehouseMap.get(mov.warehouseId);
                return (
                  <tr key={mov.id}>
                    <td className="px-3.5 py-2.5 font-mono text-slate-900">{mov.referenceCode}</td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-700">{prod?.sku || mov.productId}</td>
                    <td className="px-3.5 py-2.5 text-slate-600">{wh?.code || mov.warehouseId}</td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-medium text-slate-800">{mov.type}</div>
                      <div className="text-slate-500">{mov.reason}</div>
                    </td>
                    <td
                      className={`px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold ${
                        mov.quantityDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {mov.quantityDelta >= 0 ? `+${mov.quantityDelta}` : mov.quantityDelta}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {mov.balanceAfter}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      <div>{mov.performedBy}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {formatDateTime(mov.timestamp)}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
};
