import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { productsService } from '../../services/api/productsService';
import { Product } from '../../types';
import { computeProfitMarginPercent } from '../../utils/calculations';
import { formatDate, formatINR } from '../../utils/formatters';
import { FilterBar } from '../../components/ui/FilterBar';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import {
  CheckboxField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/ui/FormFields';

interface ProductFormState {
  id?: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  unitOfMeasurement: string;
  purchasePrice: string;
  sellingPrice: string;
  taxRatePercent: string;
  hsnCode: string;
  imageUrl: string;
  reorderLevel: string;
  batchTracking: boolean;
  expiryTracking: boolean;
  status: Product['status'];
  description: string;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  sku: '',
  barcode: '',
  category: 'Industrial Valves',
  unitOfMeasurement: 'PCS',
  purchasePrice: '',
  sellingPrice: '',
  taxRatePercent: '18',
  hsnCode: '',
  imageUrl: '',
  reorderLevel: '20',
  batchTracking: false,
  expiryTracking: false,
  status: 'Active',
  description: '',
};

export const ProductsPage: React.FC = () => {
  const { activeOrg, actor, canWrite, notifyToast, storeVersion } = useApp();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formState, setFormState] = useState<ProductFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    productsService.list(activeOrg.id).then((list) => {
      if (!active) return;
      setProducts(list);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [activeOrg.id, storeVersion]);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))).sort(),
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, search, categoryFilter, statusFilter]);

  const openCreate = () => {
    setFormState({
      ...EMPTY_FORM,
      category: categories[0] || 'Industrial Valves',
    });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (prod: Product) => {
    setFormState({
      id: prod.id,
      name: prod.name,
      sku: prod.sku,
      barcode: prod.barcode,
      category: prod.category,
      unitOfMeasurement: prod.unitOfMeasurement,
      purchasePrice: String(prod.purchasePrice),
      sellingPrice: String(prod.sellingPrice),
      taxRatePercent: String(prod.taxRatePercent),
      hsnCode: prod.hsnCode,
      imageUrl: prod.imageUrl || '',
      reorderLevel: String(prod.reorderLevel),
      batchTracking: prod.batchTracking,
      expiryTracking: prod.expiryTracking,
      status: prod.status,
      description: prod.description,
    });
    setErrors({});
    setFormOpen(true);
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (formState.name.trim().length < 2) next.name = 'Product name is required.';
    if (formState.sku.trim().length < 3) next.sku = 'Unique SKU is required.';
    if (formState.barcode.trim().length < 4) next.barcode = 'Barcode / EAN is required.';
    if (!formState.purchasePrice || Number(formState.purchasePrice) <= 0) {
      next.purchasePrice = 'Purchase price must be greater than 0.';
    }
    if (!formState.sellingPrice || Number(formState.sellingPrice) <= 0) {
      next.sellingPrice = 'Selling price must be greater than 0.';
    }
    if (Number(formState.taxRatePercent) < 0 || Number(formState.taxRatePercent) > 28) {
      next.taxRatePercent = 'GST tax rate must be between 0 and 28%.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    await productsService.save(
      {
        id: formState.id,
        orgId: activeOrg.id,
        name: formState.name.trim(),
        sku: formState.sku.trim().toUpperCase(),
        barcode: formState.barcode.trim(),
        category: formState.category.trim(),
        unitOfMeasurement: formState.unitOfMeasurement.trim().toUpperCase(),
        purchasePrice: Number(formState.purchasePrice),
        sellingPrice: Number(formState.sellingPrice),
        taxRatePercent: Number(formState.taxRatePercent),
        hsnCode: formState.hsnCode.trim() || '84810000',
        imageUrl: formState.imageUrl.trim() || undefined,
        batchTracking: formState.batchTracking,
        expiryTracking: formState.expiryTracking,
        reorderLevel: Math.max(0, Number(formState.reorderLevel) || 10),
        status: formState.status,
        description: formState.description.trim(),
      },
      actor.name,
      actor.role
    );

    notifyToast(formState.id ? 'Product updated successfully' : 'New product added to catalog');
    setFormOpen(false);
  };

  const columns: ColumnDef<Product>[] = [
    {
      key: 'name',
      header: 'Product',
      sortValue: (p) => p.name,
      render: (p) => (
        <div className="flex items-center gap-3">
          <ProductThumb src={p.imageUrl} alt={p.name} size="sm" />
          <div className="min-w-0">
            <div className="font-medium text-slate-900 truncate max-w-[240px]">{p.name}</div>
            <div className="text-xs text-slate-500 font-mono">
              {p.sku} · {p.barcode}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortValue: (p) => p.category,
      render: (p) => (
        <div>
          <div className="text-slate-800">{p.category}</div>
          <div className="text-xs text-slate-500">UoM: {p.unitOfMeasurement}</div>
        </div>
      ),
    },
    {
      key: 'purchasePrice',
      header: 'Purchase (₹)',
      align: 'right',
      sortValue: (p) => p.purchasePrice,
      render: (p) => (
        <span className="font-mono tabular-nums text-slate-700">{formatINR(p.purchasePrice)}</span>
      ),
    },
    {
      key: 'sellingPrice',
      header: 'Selling (₹)',
      align: 'right',
      sortValue: (p) => p.sellingPrice,
      render: (p) => (
        <div className="text-right">
          <div className="font-mono tabular-nums font-medium text-slate-900">
            {formatINR(p.sellingPrice)}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-emerald-700">
            {computeProfitMarginPercent(p.purchasePrice, p.sellingPrice)}% margin
          </div>
        </div>
      ),
    },
    {
      key: 'tax',
      header: 'GST',
      align: 'right',
      render: (p) => <span className="font-mono tabular-nums text-slate-600">{p.taxRatePercent}%</span>,
    },
    {
      key: 'tracking',
      header: 'Compliance Tracking',
      render: (p) => (
        <span className="text-xs text-slate-600">
          {[p.batchTracking ? 'Batch' : null, p.expiryTracking ? 'Expiry' : null]
            .filter(Boolean)
            .join(' · ') || 'Standard'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (p) => p.status,
      render: (p) => <StatusBadge status={p.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) => (
        <div className="inline-flex items-center gap-2 justify-end">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDetailProduct(p);
            }}
            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50"
          >
            View
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openEdit(p);
              }}
              aria-label={`Edit ${p.name}`}
              className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
            >
              Edit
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
            Product Catalog
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Master SKU directory, GST tax configuration, batch/expiry compliance, and pricing margins
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        )}
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search product name, SKU, or barcode..."
        filters={[
          {
            id: 'prod-cat-filter',
            label: 'Category',
            value: categoryFilter,
            onChange: setCategoryFilter,
            options: [
              { value: 'ALL', label: 'All Categories' },
              ...categories.map((c) => ({ value: c, label: c })),
            ],
          },
          {
            id: 'prod-status-filter',
            label: 'Status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'ALL', label: 'All Statuses' },
              { value: 'Active', label: 'Active' },
              { value: 'Draft', label: 'Draft' },
              { value: 'Discontinued', label: 'Discontinued' },
            ],
          },
        ]}
      />

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(p) => p.id}
        loading={loading}
        pageSize={8}
        onRowClick={setDetailProduct}
        emptyTitle="No products in catalog"
        emptyDescription="Create your first SKU to track stock levels across warehouses."
        emptyAction={
          canWrite ? (
            <button
              type="button"
              onClick={openCreate}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              Add Product
            </button>
          ) : undefined
        }
      />

      {/* Product Detail Modal */}
      <Modal
        open={!!detailProduct}
        onClose={() => setDetailProduct(null)}
        title={detailProduct?.name || 'Product Details'}
        subtitle={detailProduct ? `SKU ${detailProduct.sku} · HSN ${detailProduct.hsnCode}` : undefined}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDetailProduct(null)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Close
            </button>
            {canWrite && detailProduct && (
              <button
                type="button"
                onClick={() => {
                  const target = detailProduct;
                  setDetailProduct(null);
                  openEdit(target);
                }}
                className="px-3.5 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
              >
                Edit Product
              </button>
            )}
          </>
        }
      >
        {detailProduct && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-4">
              <ProductThumb src={detailProduct.imageUrl} alt={detailProduct.name} size="lg" />
              <div className="space-y-1">
                <StatusBadge status={detailProduct.status} />
                <p className="text-xs text-slate-600 leading-relaxed">{detailProduct.description}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs">
              <div>
                <div className="text-slate-500">Purchase Price</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">
                  {formatINR(detailProduct.purchasePrice)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Selling Price</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">
                  {formatINR(detailProduct.sellingPrice)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">GST Tax Rate</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">
                  {detailProduct.taxRatePercent}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-y-2 text-xs">
              <div className="text-slate-500">Barcode / EAN</div>
              <div className="font-mono text-slate-900">{detailProduct.barcode}</div>
              <div className="text-slate-500">Category</div>
              <div className="text-slate-900">{detailProduct.category}</div>
              <div className="text-slate-500">Unit of Measurement</div>
              <div className="font-mono text-slate-900">{detailProduct.unitOfMeasurement}</div>
              <div className="text-slate-500">Batch Tracking</div>
              <div className="text-slate-900">{detailProduct.batchTracking ? 'Enabled' : 'Disabled'}</div>
              <div className="text-slate-500">Expiry Tracking</div>
              <div className="text-slate-900">{detailProduct.expiryTracking ? 'Enabled' : 'Disabled'}</div>
              <div className="text-slate-500">Last Updated</div>
              <div className="font-mono text-slate-900">{formatDate(detailProduct.updatedAt)}</div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Product Form Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={formState.id ? 'Edit Product' : 'Add New Product'}
        subtitle="Configure SKU identifiers, INR pricing, GST, and warehouse tracking flags"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextInput
              id="prod-name"
              label="Product Name"
              required
              value={formState.name}
              onChange={(e) => setFormState({ ...formState, name: e.target.value })}
              error={errors.name}
              placeholder="e.g., Pneumatic Actuator 63mm"
            />
            <TextInput
              id="prod-sku"
              label="SKU"
              required
              value={formState.sku}
              onChange={(e) => setFormState({ ...formState, sku: e.target.value })}
              error={errors.sku}
              placeholder="e.g., BPC-ACT-063"
            />
            <TextInput
              id="prod-barcode"
              label="Barcode / EAN-13"
              required
              value={formState.barcode}
              onChange={(e) => setFormState({ ...formState, barcode: e.target.value })}
              error={errors.barcode}
              placeholder="e.g., 8904125500634"
            />
            <TextInput
              id="prod-category"
              label="Category"
              required
              value={formState.category}
              onChange={(e) => setFormState({ ...formState, category: e.target.value })}
            />
            <TextInput
              id="prod-uom"
              label="Unit of Measurement"
              required
              value={formState.unitOfMeasurement}
              onChange={(e) => setFormState({ ...formState, unitOfMeasurement: e.target.value })}
              placeholder="PCS, SET, BOX-10"
            />
            <TextInput
              id="prod-hsn"
              label="HSN Code"
              value={formState.hsnCode}
              onChange={(e) => setFormState({ ...formState, hsnCode: e.target.value })}
              placeholder="e.g., 84818030"
            />
            <TextInput
              id="prod-purchase"
              label="Purchase Price (₹)"
              type="number"
              required
              value={formState.purchasePrice}
              onChange={(e) => setFormState({ ...formState, purchasePrice: e.target.value })}
              error={errors.purchasePrice}
            />
            <TextInput
              id="prod-selling"
              label="Selling Price (₹)"
              type="number"
              required
              value={formState.sellingPrice}
              onChange={(e) => setFormState({ ...formState, sellingPrice: e.target.value })}
              error={errors.sellingPrice}
            />
            <TextInput
              id="prod-tax"
              label="GST Tax Rate (%)"
              type="number"
              required
              value={formState.taxRatePercent}
              onChange={(e) => setFormState({ ...formState, taxRatePercent: e.target.value })}
              error={errors.taxRatePercent}
            />
            <TextInput
              id="prod-reorder"
              label="Default Reorder Level"
              type="number"
              value={formState.reorderLevel}
              onChange={(e) => setFormState({ ...formState, reorderLevel: e.target.value })}
            />
            <SelectInput
              id="prod-status"
              label="Catalog Status"
              value={formState.status}
              onChange={(e) =>
                setFormState({ ...formState, status: e.target.value as Product['status'] })
              }
              options={[
                { value: 'Active', label: 'Active' },
                { value: 'Draft', label: 'Draft' },
                { value: 'Discontinued', label: 'Discontinued' },
              ]}
            />
            <SelectInput
              id="prod-img"
              label="Product Image Preset"
              value={formState.imageUrl}
              onChange={(e) => setFormState({ ...formState, imageUrl: e.target.value })}
              options={[
                { value: '', label: 'Default Placeholder Icon' },
                {
                  value: '/src/assets/images/prod_industrial_valve_1795711393254.jpg',
                  label: 'Industrial Stainless Valve',
                },
                {
                  value: '/src/assets/images/prod_servo_drive_1795711395095.jpg',
                  label: 'AC Servo Motor & Drive',
                },
                {
                  value: '/src/assets/images/prod_barcode_scanner_1795711394201.jpg',
                  label: 'Warehouse Barcode Terminal',
                },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CheckboxField
              id="prod-batch-track"
              label="Enable Batch Tracking"
              description="Require lot/batch numbers during GRN and dispatch"
              checked={formState.batchTracking}
              onChange={(checked) => setFormState({ ...formState, batchTracking: checked })}
            />
            <CheckboxField
              id="prod-expiry-track"
              label="Enable Expiry Tracking"
              description="Enforce FEFO picking and shelf-life alerts"
              checked={formState.expiryTracking}
              onChange={(checked) => setFormState({ ...formState, expiryTracking: checked })}
            />
          </div>

          <TextareaInput
            id="prod-desc"
            label="Technical Specifications & Notes"
            value={formState.description}
            onChange={(e) => setFormState({ ...formState, description: e.target.value })}
            placeholder="Material grade, pressure ratings, compliance notes..."
          />

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              {formState.id ? 'Update Product' : 'Create Product'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
