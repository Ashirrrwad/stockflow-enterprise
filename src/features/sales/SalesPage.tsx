import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IndianRupee, PackageCheck, RotateCcw, Truck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ordersService } from '../../services/api/ordersService';
import { customersService } from '../../services/api/customersService';
import { Customer, SalesOrder } from '../../types';
import { computeSalesRevenue } from '../../utils/calculations';
import { formatDate, formatINR, formatNumber } from '../../utils/formatters';
import { KpiCard } from '../../components/ui/KpiCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

export const SalesPage: React.FC = () => {
  const { activeOrg, storeVersion } = useApp();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      ordersService.list(activeOrg.id),
      customersService.listCustomers(activeOrg.id),
    ]).then(([ords, custs]) => {
      if (!active) return;
      setOrders(ords);
      setCustomers(custs);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const custMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const totalRevenue = useMemo(() => computeSalesRevenue(orders), [orders]);
  const readyToFulfill = orders.filter((o) => o.status === 'Confirmed' || o.status === 'Packed');
  const inTransit = orders.filter((o) => o.status === 'Shipped');
  const returns = orders.filter((o) => o.status === 'Returned');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Sales & Fulfillment Pipeline
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Order pipeline velocity, dispatch tracking, and RMA return management
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/orders')}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 whitespace-nowrap self-start"
        >
          Manage All Orders
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Gross Order Revenue"
          value={formatINR(totalRevenue, true)}
          contextText={`${orders.length} orders`}
          icon={IndianRupee}
        />
        <KpiCard
          label="Awaiting Dispatch"
          value={formatNumber(readyToFulfill.length)}
          contextText="Confirmed or packed"
          icon={PackageCheck}
          accent={readyToFulfill.length > 0 ? 'warning' : 'default'}
        />
        <KpiCard
          label="Active Shipments"
          value={formatNumber(inTransit.length)}
          contextText="With logistics partners"
          icon={Truck}
        />
        <KpiCard
          label="Sales Returns"
          value={formatNumber(returns.length)}
          contextText="Restocked to inventory"
          icon={RotateCcw}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Fulfillment Queue</h2>
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Process in Orders
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {readyToFulfill.map((o) => (
              <div key={o.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-mono font-semibold text-slate-900">{o.orderNumber}</div>
                  <div className="text-slate-600">{custMap.get(o.customerId)?.name}</div>
                </div>
                <div className="text-right">
                  <StatusBadge status={o.status} />
                  <div className="font-mono text-slate-500 mt-1">
                    ETA {formatDate(o.expectedDeliveryDate)}
                  </div>
                </div>
              </div>
            ))}
            {readyToFulfill.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                All confirmed orders have been dispatched.
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Active Shipments & Tracking</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {orders
              .filter((o) => o.carrier || o.trackingNumber)
              .slice(0, 5)
              .map((o) => (
                <div key={o.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-mono font-semibold text-slate-900">{o.orderNumber}</div>
                    <div className="text-slate-600">
                      {o.carrier || 'Carrier'} · AWB{' '}
                      <span className="font-mono">{o.trackingNumber || 'Pending'}</span>
                    </div>
                  </div>
                  <StatusBadge status={o.status} />
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
