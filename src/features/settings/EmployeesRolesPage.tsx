import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { reportsService } from '../../services/api/reportsService';
import { warehousesService } from '../../services/api/warehousesService';
import { Employee, UserRole, Warehouse } from '../../types';
import { ROLE_LABELS, ROLE_PERMISSIONS } from '../../utils/permissions';
import { formatDateTime } from '../../utils/formatters';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { SelectInput, TextInput } from '../../components/ui/FormFields';

export const EmployeesRolesPage: React.FC = () => {
  const { activeOrg, actor, canWrite, notifyToast, storeVersion } = useApp();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [inviteOpen, setInviteOpen] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('Warehouse Operations');
  const [role, setRole] = useState<UserRole>(UserRole.WAREHOUSE_MANAGER);
  const [whId, setWhId] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      reportsService.listEmployees(activeOrg.id),
      warehousesService.list(activeOrg.id),
    ]).then(([emps, whs]) => {
      if (!active) return;
      setEmployees(emps);
      setWarehouses(whs);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    await reportsService.addEmployee(
      {
        orgId: activeOrg.id,
        name: name.trim(),
        email: email.trim(),
        department,
        role,
        assignedWarehouseId: whId || undefined,
        status: 'Invited',
      },
      actor.name,
      actor.role
    );
    notifyToast(`Invited ${name} as ${ROLE_LABELS[role]}`);
    setInviteOpen(false);
    setName('');
    setEmail('');
  };

  const handleRoleChange = async (emp: Employee, nextRole: UserRole) => {
    await reportsService.updateEmployeeRole(
      activeOrg.id,
      emp.id,
      nextRole,
      actor.name,
      actor.role
    );
    notifyToast(`Updated ${emp.name} role to ${ROLE_LABELS[nextRole]}`);
  };

  const columns: ColumnDef<Employee>[] = [
    {
      key: 'name',
      header: 'Employee',
      render: (e) => (
        <div>
          <div className="font-medium text-slate-900">{e.name}</div>
          <div className="text-xs text-slate-500">{e.email}</div>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      render: (e) => <span className="text-slate-700">{e.department}</span>,
    },
    {
      key: 'role',
      header: 'Assigned Role',
      render: (e) =>
        canWrite ? (
          <select
            aria-label={`Role for ${e.name}`}
            value={e.role}
            onChange={(ev) => handleRoleChange(e, ev.target.value as UserRole)}
            className="px-2 py-1 text-xs bg-white border border-slate-200 rounded text-slate-800"
          >
            {Object.values(UserRole).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        ) : (
          <span className="text-xs font-medium">{ROLE_LABELS[e.role]}</span>
        ),
    },
    {
      key: 'permissions',
      header: 'Module Access',
      render: (e) => (
        <span className="text-xs font-mono text-slate-500">
          {ROLE_PERMISSIONS[e.role].length} modules
        </span>
      ),
    },
    {
      key: 'lastActive',
      header: 'Last Active',
      render: (e) => (
        <span className="text-xs font-mono text-slate-500">{formatDateTime(e.lastActive)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (e) => <StatusBadge status={e.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Employees & Roles
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Organization team directory and RBAC permission boundaries (enforced by NestJS guards)
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" />
            Invite Employee
          </button>
        )}
      </div>

      <DataTable data={employees} columns={columns} keyExtractor={(e) => e.id} />

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Team Member">
        <form onSubmit={handleInvite} className="space-y-4">
          <TextInput
            id="emp-name"
            label="Full Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <TextInput
            id="emp-email"
            label="Corporate Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <TextInput
            id="emp-dept"
            label="Department"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          />
          <SelectInput
            id="emp-role"
            label="RBAC Role"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            options={Object.values(UserRole).map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
          />
          <SelectInput
            id="emp-wh"
            label="Primary Warehouse Scope (Optional)"
            value={whId}
            onChange={(e) => setWhId(e.target.value)}
            options={[
              { value: '', label: 'All Warehouses' },
              ...warehouses.map((w) => ({ value: w.id, label: w.name })),
            ]}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              Send Invitation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
