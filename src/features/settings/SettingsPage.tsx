import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { authService } from '../../services/api/authService';
import { API_CONFIG } from '../../services/api/client';
import { TextInput } from '../../components/ui/FormFields';

export const SettingsPage: React.FC = () => {
  const { activeOrg, actor, canWrite, notifyToast } = useApp();

  const [name, setName] = useState(activeOrg.name);
  const [gstin, setGstin] = useState(activeOrg.gstin);
  const [industry, setIndustry] = useState(activeOrg.industry);
  const [headquarters, setHeadquarters] = useState(activeOrg.headquarters);
  const [contactEmail, setContactEmail] = useState(activeOrg.contactEmail);
  const [contactPhone, setContactPhone] = useState(activeOrg.contactPhone);

  useEffect(() => {
    setName(activeOrg.name);
    setGstin(activeOrg.gstin);
    setIndustry(activeOrg.industry);
    setHeadquarters(activeOrg.headquarters);
    setContactEmail(activeOrg.contactEmail);
    setContactPhone(activeOrg.contactPhone);
  }, [activeOrg]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await authService.updateOrganization(
      activeOrg.id,
      { name, gstin, industry, headquarters, contactEmail, contactPhone },
      actor
    );
    notifyToast('Organization profile saved');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
          Organization Settings
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Tenant configuration, GST legal identity, and NestJS REST API integration settings
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
      >
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">Tenant Legal Profile</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Organization Code: <span className="font-mono">{activeOrg.code}</span> · Plan:{' '}
            {activeOrg.plan} · Base Currency: {activeOrg.currency} (₹)
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TextInput
            id="org-name"
            label="Legal Entity Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!canWrite}
          />
          <TextInput
            id="org-gstin"
            label="GSTIN"
            required
            value={gstin}
            onChange={(e) => setGstin(e.target.value)}
            disabled={!canWrite}
          />
          <TextInput
            id="org-ind"
            label="Industry Sector"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            disabled={!canWrite}
          />
          <TextInput
            id="org-hq"
            label="Headquarters"
            value={headquarters}
            onChange={(e) => setHeadquarters(e.target.value)}
            disabled={!canWrite}
          />
          <TextInput
            id="org-email"
            label="Operations Contact Email"
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            disabled={!canWrite}
          />
          <TextInput
            id="org-phone"
            label="Operations Phone"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            disabled={!canWrite}
          />
        </div>

        {canWrite && (
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              <Save className="w-4 h-4" />
              Save Settings
            </button>
          </div>
        )}
      </form>

      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          NestJS Backend API Integration Layer
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          All data services route through the centralized API client configured via{' '}
          <code className="px-1.5 py-0.5 bg-slate-100 rounded font-mono">VITE_API_BASE_URL</code>.
          When deploying alongside the NestJS + Prisma + PostgreSQL backend, set{' '}
          <code className="px-1.5 py-0.5 bg-slate-100 rounded font-mono">VITE_USE_MOCK=false</code>.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs">
          <div>
            <div className="text-slate-500">Configured API Base URL</div>
            <div className="font-mono font-medium text-slate-900 mt-0.5">{API_CONFIG.baseUrl}</div>
          </div>
          <div>
            <div className="text-slate-500">Active Service Adapter</div>
            <div className="font-mono font-medium text-slate-900 mt-0.5">
              {API_CONFIG.useMock ? 'Mock Enterprise Store (Local)' : 'Live NestJS REST API'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
