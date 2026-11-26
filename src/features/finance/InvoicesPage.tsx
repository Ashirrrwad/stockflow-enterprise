import React, { useEffect, useMemo, useState } from 'react';
import { CreditCard } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { customersService } from '../../services/api/customersService';
import { ordersService } from '../../services/api/ordersService';
import { Customer, Invoice, PaymentRecord, SalesOrder } from '../../types';
import { computeInvoiceBalance } from '../../utils/calculations';
import { formatDate, formatINR } from '../../utils/formatters';
import { FilterBar } from '../../components/ui/FilterBar';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { SelectInput, TextInput } from '../../components/ui/FormFields';

export const InvoicesPage: React.FC = () => {
  const { activeOrg, actor, canWrite, notifyToast, storeVersion } = useApp();

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<SalesOrder[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedInv, setSelectedInv] = useState<Invoice | null>(null);
  const [payInv, setPayInv] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentRecord['method']>('NEFT/RTGS');
  const [payRef, setPayRef] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      customersService.listInvoices(activeOrg.id),
      customersService.listCustomers(activeOrg.id),
      ordersService.list(activeOrg.id),
    ]).then(([invs, custs, ords]) => {
      if (!active) return;
      setInvoices(invs);
      setCustomers(custs);
      setOrders(ords);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const custMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const orderMap = useMemo(() => new Map(orders.map((o) => [o.id, o])), [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (q) {
        const custName = custMap.get(inv.customerId)?.name.toLowerCase() || '';
        return inv.invoiceNumber.toLowerCase().includes(q) || custName.includes(q);
      }
      return true;
    });
  }, [invoices, statusFilter, search, custMap]);

  const totalOutstanding = useMemo(
    () => invoices.reduce((sum, inv) => sum + computeInvoiceBalance(inv), 0),
    [invoices]
  );

  const openPaymentModal = (inv: Invoice) => {
    setPayInv(inv);
    setPayAmount(String(computeInvoiceBalance(inv)));
    setPayMethod('NEFT/RTGS');
    setPayRef(`UTR-${Date.now().toString().slice(-8)}`);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInv) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;

    await customersService.recordPayment({
      orgId: activeOrg.id,
      invoiceId: payInv.id,
      amount: amt,
      method: payMethod,
      referenceNumber: payRef.trim() || 'UTR-MANUAL',
      actorName: actor.name,
      actorRole: actor.role,
    });
    notifyToast(`Recorded payment of ${formatINR(amt)} for ${payInv.invoiceNumber}`);
    setPayInv(null);
  };

  const columns: ColumnDef<Invoice>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      sortValue: (i) => i.invoiceNumber,
      render: (i) => (
        <div>
          <div className="font-mono font-medium text-slate-900">{i.invoiceNumber}</div>
          <div className="text-xs font-mono text-slate-500">
            Order: {orderMap.get(i.orderId)?.orderNumber || i.orderId}
          </div>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (i) => <span className="font-medium text-slate-800">{custMap.get(i.customerId)?.name}</span>,
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      sortValue: (i) => i.dueDate,
      render: (i) => <span className="font-mono text-xs">{formatDate(i.dueDate)}</span>,
    },
    {
      key: 'totalAmount',
      header: 'Total (₹)',
      align: 'right',
      sortValue: (i) => i.totalAmount,
      render: (i) => <span className="font-mono tabular-nums">{formatINR(i.totalAmount)}</span>,
    },
    {
      key: 'balance',
      header: 'Balance Due (₹)',
      align: 'right',
      render: (i) => {
        const bal = computeInvoiceBalance(i);
        return (
          <span
            className={`font-mono tabular-nums font-semibold ${
              bal > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {formatINR(bal)}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (i) => <StatusBadge status={i.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (i) => {
        const bal = computeInvoiceBalance(i);
        return (
          <div
            className="inline-flex items-center gap-2 justify-end"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedInv(i)}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50"
            >
              Details
            </button>
            {canWrite && bal > 0 && (
              <button
                type="button"
                onClick={() => openPaymentModal(i)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 whitespace-nowrap"
              >
                <CreditCard className="w-3 h-3" />
                Record Payment
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Invoices</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            GST-compliant tax invoices, receivables aging, and direct payment settlement
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-md px-3.5 py-2 text-xs">
          <span className="text-slate-500 mr-2">Total Outstanding Receivables:</span>
          <span className="font-mono font-semibold tabular-nums text-amber-700">
            {formatINR(totalOutstanding)}
          </span>
        </div>
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search invoice # or customer..."
        filters={[
          {
            id: 'inv-status',
            label: 'Status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'ALL', label: 'All Statuses' },
              { value: 'Paid', label: 'Paid' },
              { value: 'Partially Paid', label: 'Partially Paid' },
              { value: 'Unpaid', label: 'Unpaid' },
              { value: 'Overdue', label: 'Overdue' },
            ],
          },
        ]}
      />

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(i) => i.id}
        onRowClick={setSelectedInv}
      />

      {/* Invoice Detail Modal */}
      <Modal
        open={!!selectedInv}
        onClose={() => setSelectedInv(null)}
        title={selectedInv?.invoiceNumber || 'Invoice Details'}
        subtitle={selectedInv ? custMap.get(selectedInv.customerId)?.name : undefined}
      >
        {selectedInv && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <StatusBadge status={selectedInv.status} />
              <span className="font-mono text-slate-500">
                Issued {formatDate(selectedInv.issueDate)} · Due {formatDate(selectedInv.dueDate)}
              </span>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-600">Taxable Subtotal</span>
                <span className="font-mono tabular-nums">{formatINR(selectedInv.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">GST Tax</span>
                <span className="font-mono tabular-nums">{formatINR(selectedInv.taxAmount)}</span>
              </div>
              <div className="flex justify-between font-semibold text-slate-900 pt-1.5 border-t border-slate-200">
                <span>Invoice Total</span>
                <span className="font-mono tabular-nums">{formatINR(selectedInv.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Amount Paid</span>
                <span className="font-mono tabular-nums">{formatINR(selectedInv.paidAmount)}</span>
              </div>
              <div className="flex justify-between font-semibold text-amber-700">
                <span>Balance Due</span>
                <span className="font-mono tabular-nums">
                  {formatINR(computeInvoiceBalance(selectedInv))}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={!!payInv}
        onClose={() => setPayInv(null)}
        title={`Record Payment — ${payInv?.invoiceNumber || ''}`}
      >
        {payInv && (
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md flex justify-between text-xs">
              <span className="text-slate-600">Remaining Balance</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {formatINR(computeInvoiceBalance(payInv))}
              </span>
            </div>
            <TextInput
              id="pay-amt"
              label="Payment Amount (₹)"
              type="number"
              required
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />
            <SelectInput
              id="pay-method"
              label="Payment Channel"
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentRecord['method'])}
              options={[
                { value: 'NEFT/RTGS', label: 'NEFT / RTGS' },
                { value: 'UPI Corporate', label: 'UPI Corporate' },
                { value: 'Cheque', label: 'Cheque' },
                { value: 'Wire Transfer', label: 'Wire Transfer' },
              ]}
            />
            <TextInput
              id="pay-ref"
              label="UTR / Bank Reference Number"
              required
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
            />
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPayInv(null)}
                className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
              >
                Settle Payment
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
