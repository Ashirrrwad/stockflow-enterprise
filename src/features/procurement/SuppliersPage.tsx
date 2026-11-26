import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { suppliersService } from '../../services/api/suppliersService';
import { Supplier } from '../../types';
import { FilterBar } from '../../components/ui/FilterBar';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { SelectInput, TextInput } from '../../components/ui/FormFields';

export const SuppliersPage: React.FC = () => {
  const { activeOrg, actor, canWrite, notifyToast, storeVersion } = useApp();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Supplier | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    code: '',
    gstin: '',
    contactPerson: '',
    email: '',
    phone: '',
    city: '',
    paymentTerms: 'Net 30' as Supplier['paymentTerms'],
    leadTimeDays: '7',
  });

  useEffect(() => {
    let active = true;
    suppliersService.listSuppliers(activeOrg.id).then((list) => {
      if (active) setSuppliers(list);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q)
    );
  }, [suppliers, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim()) return;
    await suppliersService.createSupplier(
      {
        orgId: activeOrg.id,
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        gstin: form.gstin.trim().toUpperCase() || '27AAACS0000A1Z5',
        contactPerson: form.contactPerson.trim() || 'Accounts Desk',
        email: form.email.trim() || 'sales@supplier.in',
        phone: form.phone.trim() || '+91 98000 11111',
        city: form.city.trim() || 'Pune',
        paymentTerms: form.paymentTerms,
        leadTimeDays: Math.max(1, Number(form.leadTimeDays) || 7),
        rating: 4.5,
        active: true,
      },
      actor.name,
      actor.role
    );
    notifyToast(`Added supplier ${form.name}`);
    setCreateOpen(false);
  };

  const columns: ColumnDef<Supplier>[] = [
    {
      key: 'name',
      header: 'Supplier',
      sortValue: (s) => s.name,
      render: (s) => (
        <div>
          <div className="font-medium text-slate-900">{s.name}</div>
          <div className="text-xs font-mono text-slate-500">
            {s.code} · GSTIN {s.gstin}
          </div>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Primary Contact',
      render: (s) => (
        <div className="text-xs">
          <div className="text-slate-800">{s.contactPerson}</div>
          <div className="text-slate-500">{s.email}</div>
        </div>
      ),
    },
    {
      key: 'city',
      header: 'City',
      render: (s) => <span>{s.city}</span>,
    },
    {
      key: 'terms',
      header: 'Terms & Lead Time',
      render: (s) => (
        <span className="text-xs font-mono tabular-nums text-slate-700">
          {s.paymentTerms} · {s.leadTimeDays}d
        </span>
      ),
    },
    {
      key: 'rating',
      header: 'SLA Rating',
      align: 'right',
      render: (s) => <span className="font-mono tabular-nums font-semibold">{s.rating}/5.0</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => <StatusBadge status={s.active ? 'Active' : 'Suspended'} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Suppliers</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Approved vendor registry, GSTIN verification, lead times, and payment terms
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" />
            Add Supplier
          </button>
        )}
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search supplier name, code, or city..."
      />

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(s) => s.id}
        onRowClick={setSelected}
      />

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.name || 'Supplier Profile'}
        subtitle={selected ? `${selected.code} · GSTIN ${selected.gstin}` : undefined}
      >
        {selected && (
          <div className="grid grid-cols-2 gap-y-2.5 text-xs">
            <div className="text-slate-500">Contact Person</div>
            <div className="text-slate-900 font-medium">{selected.contactPerson}</div>
            <div className="text-slate-500">Email</div>
            <div className="text-slate-900">{selected.email}</div>
            <div className="text-slate-500">Phone</div>
            <div className="font-mono text-slate-900">{selected.phone}</div>
            <div className="text-slate-500">Location</div>
            <div className="text-slate-900">{selected.city}</div>
            <div className="text-slate-500">Payment Terms</div>
            <div className="font-mono text-slate-900">{selected.paymentTerms}</div>
            <div className="text-slate-500">Average Lead Time</div>
            <div className="font-mono text-slate-900">{selected.leadTimeDays} days</div>
          </div>
        )}
      </Modal>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register New Supplier"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <TextInput
              id="sup-name"
              label="Supplier Legal Name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <TextInput
              id="sup-code"
              label="Vendor Code"
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="SUP-XYZ-09"
            />
            <TextInput
              id="sup-gst"
              label="GSTIN"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
            />
            <TextInput
              id="sup-city"
              label="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
            <TextInput
              id="sup-contact"
              label="Contact Person"
              value={form.contactPerson}
              onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
            />
            <TextInput
              id="sup-email"
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <SelectInput
              id="sup-terms"
              label="Payment Terms"
              value={form.paymentTerms}
              onChange={(e) =>
                setForm({ ...form, paymentTerms: e.target.value as Supplier['paymentTerms'] })
              }
              options={[
                { value: 'Advance', label: 'Advance' },
                { value: 'Net 15', label: 'Net 15' },
                { value: 'Net 30', label: 'Net 30' },
                { value: 'Net 45', label: 'Net 45' },
              ]}
            />
            <TextInput
              id="sup-lead"
              label="Lead Time (Days)"
              type="number"
              value={form.leadTimeDays}
              onChange={(e) => setForm({ ...form, leadTimeDays: e.target.value })}
            />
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
              Add Supplier
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
