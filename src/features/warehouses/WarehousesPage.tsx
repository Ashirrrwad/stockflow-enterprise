import React, { useEffect, useMemo, useState } from 'react';
import { Building2, MapPin, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { warehousesService } from '../../services/api/warehousesService';
import { inventoryService } from '../../services/api/inventoryService';
import { productsService } from '../../services/api/productsService';
import { InventoryItem, Product, StockTransfer, Warehouse } from '../../types';
import { computeInventoryValuation, computeWarehouseUtilization } from '../../utils/calculations';
import { formatINR, formatNumber } from '../../utils/formatters';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { SelectInput, TextInput } from '../../components/ui/FormFields';

export const WarehousesPage: React.FC = () => {
  const { activeOrg, actor, canWrite, notifyToast, storeVersion } = useApp();

  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [selectedWh, setSelectedWh] = useState<Warehouse | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    code: '',
    city: '',
    state: '',
    address: '',
    managerName: '',
    managerPhone: '',
    totalCapacityUnits: '3000',
  });
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      warehousesService.list(activeOrg.id),
      inventoryService.list(activeOrg.id),
      productsService.list(activeOrg.id),
      warehousesService.listTransfers(activeOrg.id),
    ]).then(([whs, inv, prods, trfs]) => {
      if (!active) return;
      setWarehouses(whs);
      setInventory(inv);
      setProducts(prods);
      setTransfers(trfs);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const handleCreateWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 3 || form.code.trim().length < 3 || !form.city.trim()) {
      setFormError('Warehouse name, code, and city are required.');
      return;
    }

    await warehousesService.create(
      {
        orgId: activeOrg.id,
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        city: form.city.trim(),
        state: form.state.trim() || 'Maharashtra',
        address: form.address.trim() || `${form.city.trim()} Industrial Zone`,
        managerName: form.managerName.trim() || actor.name,
        managerPhone: form.managerPhone.trim() || '+91 98000 00000',
        totalCapacityUnits: Math.max(500, Number(form.totalCapacityUnits) || 3000),
        zones: ['Zone A - Bulk Racking', 'Zone B - Picking', 'Dispatch Bay'],
        onTimeDispatchRate: 97.0,
        pickAccuracyRate: 99.0,
        status: 'Operational',
      },
      actor.name,
      actor.role
    );

    notifyToast(`Warehouse ${form.name} created`);
    setCreateOpen(false);
    setForm({
      name: '',
      code: '',
      city: '',
      state: '',
      address: '',
      managerName: '',
      managerPhone: '',
      totalCapacityUnits: '3000',
    });
  };

  const selectedWhStock = useMemo(() => {
    if (!selectedWh) return [];
    return inventory.filter((i) => i.warehouseId === selectedWh.id);
  }, [selectedWh, inventory]);

  const selectedWhTransfers = useMemo(() => {
    if (!selectedWh) return [];
    return transfers.filter(
      (t) => t.sourceWarehouseId === selectedWh.id || t.destinationWarehouseId === selectedWh.id
    );
  }, [selectedWh, transfers]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Warehouse Network
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Facility capacity, stock valuation, SLA performance, and inter-hub transfer history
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
            Add Warehouse
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {warehouses.map((wh) => {
          const { usedUnits, utilizationPercent } = computeWarehouseUtilization(wh, inventory);
          const whItems = inventory.filter((i) => i.warehouseId === wh.id);
          const stockVal = computeInventoryValuation(whItems, products);

          return (
            <div
              key={wh.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-slate-500">{wh.code}</div>
                    <h2 className="text-base font-semibold text-slate-900 mt-0.5">{wh.name}</h2>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {wh.city}, {wh.state}
                      </span>
                    </div>
                  </div>
                  <StatusBadge status={wh.status} />
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-slate-500">Stock Valuation</div>
                    <div className="font-mono font-semibold text-sm text-slate-900 mt-0.5 tabular-nums">
                      {formatINR(stockVal, true)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">On-Time Dispatch</div>
                    <div className="font-mono font-semibold text-sm text-slate-900 mt-0.5 tabular-nums">
                      {wh.onTimeDispatchRate}%
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-600">Capacity Utilization</span>
                    <span className="font-mono tabular-nums font-medium text-slate-900">
                      {formatNumber(usedUnits)} / {formatNumber(wh.totalCapacityUnits)} ({utilizationPercent}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-xs overflow-hidden">
                    <div
                      className={`h-full rounded-xs ${
                        utilizationPercent > 85 ? 'bg-amber-600' : 'bg-blue-600'
                      }`}
                      style={{ width: `${Math.max(4, utilizationPercent)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">Manager: {wh.managerName}</span>
                <button
                  type="button"
                  onClick={() => setSelectedWh(wh)}
                  aria-label={`Inspect ${wh.name}`}
                  className="font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                >
                  View details
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Warehouse Details Modal */}
      <Modal
        open={!!selectedWh}
        onClose={() => setSelectedWh(null)}
        title={selectedWh?.name || 'Warehouse Details'}
        subtitle={selectedWh ? `${selectedWh.code} · ${selectedWh.address}` : undefined}
        maxWidthClass="max-w-3xl"
      >
        {selectedWh && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs">
              <div>
                <div className="text-slate-500">Manager</div>
                <div className="font-medium text-slate-900 mt-0.5">{selectedWh.managerName}</div>
              </div>
              <div>
                <div className="text-slate-500">Contact</div>
                <div className="font-mono text-slate-900 mt-0.5">{selectedWh.managerPhone}</div>
              </div>
              <div>
                <div className="text-slate-500">Pick Accuracy</div>
                <div className="font-mono font-semibold text-emerald-700 mt-0.5">
                  {selectedWh.pickAccuracyRate}%
                </div>
              </div>
              <div>
                <div className="text-slate-500">On-Time SLA</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">
                  {selectedWh.onTimeDispatchRate}%
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 mb-2">Storage Zones</h3>
              <div className="text-xs text-slate-600">{selectedWh.zones.join(' · ')}</div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 mb-2">
                Current Stock ({selectedWhStock.length} SKUs)
              </h3>
              <div className="border border-slate-200 rounded-md overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="px-3 py-2 font-semibold">Product</th>
                      <th className="px-3 py-2 font-semibold">Bin</th>
                      <th className="px-3 py-2 font-semibold text-right">Available</th>
                      <th className="px-3 py-2 font-semibold text-right">Reserved</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedWhStock.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {productMap.get(item.productId)?.name || item.productId}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-600">{item.binLocation}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900">
                          {item.availableQty}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                          {item.reservedQty}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 mb-2">
                Transfer History ({selectedWhTransfers.length})
              </h3>
              {selectedWhTransfers.length > 0 ? (
                <div className="border border-slate-200 rounded-md divide-y divide-slate-100 text-xs">
                  {selectedWhTransfers.map((trf) => (
                    <div key={trf.id} className="px-3 py-2 flex items-center justify-between gap-3">
                      <div>
                        <span className="font-mono font-medium text-slate-900">
                          {trf.transferNumber}
                        </span>{' '}
                        · {productMap.get(trf.productId)?.name} ({trf.quantity} units)
                      </div>
                      <StatusBadge status={trf.status} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No inter-warehouse transfers recorded.</p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add Warehouse Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Warehouse Facility"
        subtitle={`Register a new storage hub under ${activeOrg.name}`}
      >
        <form onSubmit={handleCreateWarehouse} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <TextInput
              id="wh-name"
              label="Warehouse Name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Nagpur Central Logistics Hub"
            />
            <TextInput
              id="wh-code"
              label="Facility Code"
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="e.g., WH-NGP-04"
            />
            <TextInput
              id="wh-city"
              label="City"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
            <SelectInput
              id="wh-state"
              label="State"
              value={form.state || 'Maharashtra'}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              options={[
                { value: 'Maharashtra', label: 'Maharashtra' },
                { value: 'Karnataka', label: 'Karnataka' },
                { value: 'Tamil Nadu', label: 'Tamil Nadu' },
                { value: 'Telangana', label: 'Telangana' },
                { value: 'Gujarat', label: 'Gujarat' },
                { value: 'Haryana', label: 'Haryana' },
              ]}
            />
            <TextInput
              id="wh-manager"
              label="Facility Manager"
              value={form.managerName}
              onChange={(e) => setForm({ ...form, managerName: e.target.value })}
            />
            <TextInput
              id="wh-cap"
              label="Capacity (Units)"
              type="number"
              value={form.totalCapacityUnits}
              onChange={(e) => setForm({ ...form, totalCapacityUnits: e.target.value })}
            />
          </div>
          <TextInput
            id="wh-address"
            label="Street Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
          {formError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
              {formError}
            </p>
          )}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              <Building2 className="w-4 h-4" />
              Save Warehouse
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
