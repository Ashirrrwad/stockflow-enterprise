import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, IndianRupee } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { customersService } from '../../services/api/customersService';
import { Customer, Invoice, PaymentRecord } from '../../types';
import { computeInvoiceBalance } from '../../utils/calculations';
import { formatDate, formatINR } from '../../utils/formatters';
import { KpiCard } from '../../components/ui/KpiCard';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';

export const PaymentsPage: React.FC = () => {
  const { activeOrg, storeVersion } = useApp();

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      customersService.listPayments(activeOrg.id),
      customersService.listInvoices(activeOrg.id),
      customersService.listCustomers(activeOrg.id),
    ]).then(([pays, invs, custs]) => {
      if (!active) return;
      setPayments(pays);
      setInvoices(invs);
      setCustomers(custs);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const custMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const invMap = useMemo(() => new Map(invoices.map((i) => [i.id, i])), [invoices]);

  const totalCollected = payments.reduce((sum, p) => sum + p.amount, 0);
  const totalInvoiced = invoices.reduce((sum, i) => sum + i.totalAmount, 0);
  const outstanding = invoices.reduce((sum, i) => sum + computeInvoiceBalance(i), 0);

  const columns: ColumnDef<PaymentRecord>[] = [
    {
      key: 'paymentNumber',
      header: 'Payment #',
      render: (p) => <span className="font-mono font-medium text-slate-900">{p.paymentNumber}</span>,
    },
    {
      key: 'invoice',
      header: 'Invoice Ref',
      render: (p) => (
        <span className="font-mono text-slate-700">{invMap.get(p.invoiceId)?.invoiceNumber}</span>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (p) => <span>{custMap.get(p.customerId)?.name}</span>,
    },
    {
      key: 'method',
      header: 'Channel & UTR',
      render: (p) => (
        <div className="text-xs">
          <div className="text-slate-800">{p.method}</div>
          <div className="font-mono text-slate-500">{p.referenceNumber}</div>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount (₹)',
      align: 'right',
      sortValue: (p) => p.amount,
      render: (p) => (
        <span className="font-mono tabular-nums font-semibold text-emerald-700">
          {formatINR(p.amount)}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (p) => <span className="font-mono text-xs">{formatDate(p.paymentDate)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <StatusBadge status={p.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
          Payments & Revenue Summary
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Settled customer remittances, collection rate, and outstanding credit balances in INR (₹)
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Total Billed Volume"
          value={formatINR(totalInvoiced, true)}
          contextText={`${invoices.length} tax invoices`}
          icon={IndianRupee}
        />
        <KpiCard
          label="Collected Payments"
          value={formatINR(totalCollected, true)}
          contextText={`${payments.length} settled transactions`}
          icon={CheckCircle2}
        />
        <KpiCard
          label="Outstanding Receivables"
          value={formatINR(outstanding, true)}
          contextText="Pending customer settlement"
          icon={CreditCard}
          accent={outstanding > 0 ? 'warning' : 'default'}
        />
      </div>

      <DataTable data={payments} columns={columns} keyExtractor={(p) => p.id} />
    </div>
  );
};
