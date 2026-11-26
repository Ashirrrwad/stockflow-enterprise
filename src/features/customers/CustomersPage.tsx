import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { customersService } from '../../services/api/customersService';
import { Customer } from '../../types';
import { formatINR } from '../../utils/formatters';
import { FilterBar } from '../../components/ui/FilterBar';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { SelectInput, TextInput } from '../../components/ui/FormFields';

export const CustomersPage: React.FC = () => {
  const { activeOrg, actor, canWrite, notifyToast, storeVersion } = useApp();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    code: '',
    gstin: '',
    segment: 'Enterprise' as Customer['segment'],
    contactPerson: '',
    email: '',
    phone: '',
    city: '',
    creditLimit: '2500000',
  });

  useEffect(() => {
    let active = true;
    customersService.listCustomers(activeOrg.id).then((list) => {
      if (active) setCustomers(list);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
    );
  }, [customers, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim()) return;
    await customersService.createCustomer(
      {
        orgId: activeOrg.id,
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        gstin: form.gstin.trim().toUpperCase() || '27AAACC0000A1Z2',
        segment: form.segment,
        contactPerson: form.contactPerson.trim() || 'Procurement Desk',
        email: form.email.trim() || 'accounts@customer.in',
        phone: form.phone.trim() || '+91 98000 22222',
        city: form.city.trim() || 'Pune',
        creditLimit: Math.max(100000, Number(form.creditLimit) || 2500000),
        outstandingBalance: 0,
        status: 'Active',
      },
      actor.name,
      actor.role
    );
    notifyToast(`Added customer ${form.name}`);
    setCreateOpen(false);
  };

  const columns: ColumnDef<Customer>[] = [
    {
      key: 'name',
      header: 'Customer Account',
      sortValue: (c) => c.name,
      render: (c) => (
        <div>
          <div className="font-medium text-slate-900">{c.name}</div>
          <div className="text-xs font-mono text-slate-500">
            {c.code} · GSTIN {c.gstin}
          </div>
        </div>
      ),
    },
    {
      key: 'segment',
      header: 'Segment',
      render: (c) => (
        <div>
          <div className="text-slate-800">{c.segment}</div>
          <div className="text-xs text-slate-500">{c.city}</div>
        </div>
      ),
    },
    {
      key: 'creditLimit',
      header: 'Credit Limit (₹)',
      align: 'right',
      render: (c) => <span className="font-mono tabular-nums">{formatINR(c.creditLimit)}</span>,
    },
    {
      key: 'outstanding',
      header: 'Outstanding (₹)',
      align: 'right',
      sortValue: (c) => c.outstandingBalance,
      render: (c) => (
        <span
          className={`font-mono tabular-nums font-semibold ${
            c.outstandingBalance > 0 ? 'text-amber-700' : 'text-emerald-700'
          }`}
        >
          {formatINR(c.outstandingBalance)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <StatusBadge status={c.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Customers</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            B2B customer directory, credit exposure limits, and GST compliance profiles
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" />
            Add Customer
          </button>
        )}
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search customer name, code, or city..."
      />

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(c) => c.id}
        onRowClick={setSelected}
      />

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.name || 'Customer Account'}
        subtitle={selected ? `${selected.code} · GSTIN ${selected.gstin}` : undefined}
      >
        {selected && (
          <div className="grid grid-cols-2 gap-y-2.5 text-xs">
            <div className="text-slate-500">Segment</div>
            <div className="text-slate-900">{selected.segment}</div>
            <div className="text-slate-500">Contact Person</div>
            <div className="text-slate-900 font-medium">{selected.contactPerson}</div>
            <div className="text-slate-500">Email</div>
            <div className="text-slate-900">{selected.email}</div>
            <div className="text-slate-500">Phone</div>
            <div className="font-mono text-slate-900">{selected.phone}</div>
            <div className="text-slate-500">Credit Limit</div>
            <div className="font-mono text-slate-900">{formatINR(selected.creditLimit)}</div>
            <div className="text-slate-500">Outstanding Balance</div>
            <div className="font-mono font-semibold text-amber-700">
              {formatINR(selected.outstandingBalance)}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Enterprise Customer"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <TextInput
              id="cust-name"
              label="Company Name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <TextInput
              id="cust-code"
              label="Account Code"
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="CUST-ABC-05"
            />
            <TextInput
              id="cust-gst"
              label="GSTIN"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
            />
            <SelectInput
              id="cust-seg"
              label="Segment"
              value={form.segment}
              onChange={(e) =>
                setForm({ ...form, segment: e.target.value as Customer['segment'] })
              }
              options={[
                { value: 'Enterprise', label: 'Enterprise' },
                { value: 'Distributor', label: 'Distributor' },
                { value: 'Retail Chain', label: 'Retail Chain' },
                { value: 'Government', label: 'Government' },
              ]}
            />
            <TextInput
              id="cust-contact"
              label="Contact Person"
              value={form.contactPerson}
              onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
            />
            <TextInput
              id="cust-city"
              label="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
            <TextInput
              id="cust-email"
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <TextInput
              id="cust-limit"
              label="Credit Limit (₹)"
              type="number"
              value={form.creditLimit}
              onChange={(e) => setForm({ ...form, creditLimit: e.target.value })}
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
              Create Customer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
