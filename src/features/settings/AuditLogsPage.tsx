import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { reportsService } from '../../services/api/reportsService';
import { AuditLogEntry } from '../../types';
import { ROLE_LABELS } from '../../utils/permissions';
import { formatDateTime } from '../../utils/formatters';
import { FilterBar } from '../../components/ui/FilterBar';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';

export const AuditLogsPage: React.FC = () => {
  const { activeOrg, storeVersion } = useApp();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');

  useEffect(() => {
    let active = true;
    reportsService.listAuditLogs(activeOrg.id).then((list) => {
      if (active) setLogs(list);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const modules = useMemo(() => Array.from(new Set(logs.map((l) => l.module))).sort(), [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (moduleFilter !== 'ALL' && l.module !== moduleFilter) return false;
      if (q) {
        return (
          l.actorName.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q) ||
          l.entityRef.toLowerCase().includes(q) ||
          l.details.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, moduleFilter, search]);

  const columns: ColumnDef<AuditLogEntry>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (a) => (
        <span className="font-mono text-xs text-slate-500 whitespace-nowrap">
          {formatDateTime(a.timestamp)}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (a) => (
        <div>
          <div className="font-medium text-slate-900">{a.actorName}</div>
          <div className="text-[11px] text-slate-500">{ROLE_LABELS[a.actorRole]}</div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (a) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">{a.action}</div>
          <div className="text-[11px] text-slate-500">
            {a.module} · {a.entityRef}
          </div>
        </div>
      ),
    },
    {
      key: 'details',
      header: 'Event Details',
      render: (a) => <span className="text-xs text-slate-700">{a.details}</span>,
    },
    {
      key: 'ip',
      header: 'Source IP',
      align: 'right',
      render: (a) => <span className="font-mono text-xs text-slate-500">{a.ipAddress}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Audit Logs</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Immutable tenant activity trail recording every stock, procurement, sales, and permission change
        </p>
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search actor, action, entity reference, or details..."
        filters={[
          {
            id: 'aud-mod',
            label: 'Module',
            value: moduleFilter,
            onChange: setModuleFilter,
            options: [
              { value: 'ALL', label: 'All Modules' },
              ...modules.map((m) => ({ value: m, label: m })),
            ],
          },
        ]}
      />

      <DataTable data={filtered} columns={columns} keyExtractor={(a) => a.id} pageSize={10} />
    </div>
  );
};
