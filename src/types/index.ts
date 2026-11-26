export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ORG_ADMIN = 'ORG_ADMIN',
  WAREHOUSE_MANAGER = 'WAREHOUSE_MANAGER',
  PROCUREMENT_OFFICER = 'PROCUREMENT_OFFICER',
  SALES_MANAGER = 'SALES_MANAGER',
  FINANCE_CONTROLLER = 'FINANCE_CONTROLLER',
  VIEWER = 'VIEWER',
}

export type PermissionModule =
  | 'overview'
  | 'inventory'
  | 'products'
  | 'warehouses'
  | 'stock_transfers'
  | 'procurement'
  | 'purchase_orders'
  | 'suppliers'
  | 'sales'
  | 'orders'
  | 'customers'
  | 'invoices'
  | 'payments'
  | 'reports'
  | 'notifications'
  | 'employees'
  | 'audit_logs'
  | 'settings';

export interface Organization {
  id: string;
  name: string;
  code: string;
  gstin: string;
  industry: string;
  headquarters: string;
  currency: 'INR';
  fiscalYearStart: string;
  contactEmail: string;
  contactPhone: string;
  plan: 'Enterprise' | 'Growth';
}

export interface Product {
  id: string;
  orgId: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  unitOfMeasurement: string;
  purchasePrice: number;
  sellingPrice: number;
  taxRatePercent: number;
  hsnCode: string;
  imageUrl?: string;
  batchTracking: boolean;
  expiryTracking: boolean;
  reorderLevel: number;
  status: 'Active' | 'Discontinued' | 'Draft';
  description: string;
  updatedAt: string;
}

export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock' | 'Overstocked';

export interface InventoryItem {
  id: string;
  orgId: string;
  productId: string;
  warehouseId: string;
  availableQty: number;
  reservedQty: number;
  reorderLevel: number;
  binLocation: string;
  batchNumber?: string;
  expiryDate?: string;
  lastUpdated: string;
}

export type MovementType =
  | 'Goods Receipt'
  | 'Sales Dispatch'
  | 'Stock Adjustment'
  | 'Transfer Out'
  | 'Transfer In'
  | 'Sales Return';

export interface InventoryMovement {
  id: string;
  orgId: string;
  productId: string;
  warehouseId: string;
  type: MovementType;
  quantityDelta: number;
  balanceAfter: number;
  referenceCode: string;
  reason: string;
  performedBy: string;
  timestamp: string;
}

export interface Warehouse {
  id: string;
  orgId: string;
  name: string;
  code: string;
  city: string;
  state: string;
  address: string;
  managerName: string;
  managerPhone: string;
  totalCapacityUnits: number;
  zones: string[];
  onTimeDispatchRate: number;
  pickAccuracyRate: number;
  status: 'Operational' | 'Maintenance' | 'Near Capacity';
}

export type TransferStatus = 'Draft' | 'In Transit' | 'Completed' | 'Cancelled';

export interface StockTransfer {
  id: string;
  orgId: string;
  transferNumber: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  productId: string;
  quantity: number;
  status: TransferStatus;
  requestedBy: string;
  dispatchedDate: string;
  expectedDate: string;
  notes: string;
}

export interface Supplier {
  id: string;
  orgId: string;
  name: string;
  code: string;
  gstin: string;
  contactPerson: string;
  email: string;
  phone: string;
  city: string;
  paymentTerms: 'Net 15' | 'Net 30' | 'Net 45' | 'Advance';
  leadTimeDays: number;
  rating: number;
  active: boolean;
}

export type PurchaseRequestStatus = 'Pending Review' | 'Approved' | 'Converted to PO' | 'Rejected';

export interface PurchaseRequest {
  id: string;
  orgId: string;
  requestNumber: string;
  department: string;
  warehouseId: string;
  requestedBy: string;
  productId: string;
  quantity: number;
  estimatedTotal: number;
  urgency: 'Standard' | 'High' | 'Critical';
  status: PurchaseRequestStatus;
  createdAt: string;
  notes: string;
}

export type PurchaseOrderStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Partially Received'
  | 'Received'
  | 'Cancelled';

export interface PurchaseOrderLine {
  productId: string;
  orderedQty: number;
  receivedQty: number;
  unitCost: number;
  taxPercent: number;
}

export interface PurchaseOrder {
  id: string;
  orgId: string;
  poNumber: string;
  supplierId: string;
  warehouseId: string;
  status: PurchaseOrderStatus;
  orderDate: string;
  expectedDate: string;
  lines: PurchaseOrderLine[];
  totalAmount: number;
  approvedBy?: string;
  supplierInvoiceRef?: string;
  notes: string;
}

export interface GoodsReceivedNote {
  id: string;
  orgId: string;
  grnNumber: string;
  poId: string;
  warehouseId: string;
  receivedDate: string;
  receivedBy: string;
  itemsCount: number;
  quantityReceived: number;
  inspectionStatus: 'Passed' | 'Partial Hold' | 'Rejected';
  supplierInvoiceNumber: string;
}

export interface Customer {
  id: string;
  orgId: string;
  name: string;
  code: string;
  gstin: string;
  segment: 'Enterprise' | 'Distributor' | 'Retail Chain' | 'Government';
  contactPerson: string;
  email: string;
  phone: string;
  city: string;
  creditLimit: number;
  outstandingBalance: number;
  status: 'Active' | 'Credit Hold';
}

export type SalesOrderStatus =
  | 'Draft'
  | 'Confirmed'
  | 'Packed'
  | 'Shipped'
  | 'Delivered'
  | 'Returned'
  | 'Cancelled';

export interface SalesOrderLine {
  productId: string;
  quantity: number;
  unitPrice: number;
  taxPercent: number;
}

export interface SalesOrder {
  id: string;
  orgId: string;
  orderNumber: string;
  customerId: string;
  warehouseId: string;
  status: SalesOrderStatus;
  orderDate: string;
  expectedDeliveryDate: string;
  lines: SalesOrderLine[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  carrier?: string;
  trackingNumber?: string;
  returnReason?: string;
}

export type InvoiceStatus = 'Paid' | 'Partially Paid' | 'Unpaid' | 'Overdue';

export interface Invoice {
  id: string;
  orgId: string;
  invoiceNumber: string;
  orderId: string;
  customerId: string;
  issueDate: string;
  dueDate: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  status: InvoiceStatus;
}

export interface PaymentRecord {
  id: string;
  orgId: string;
  paymentNumber: string;
  invoiceId: string;
  customerId: string;
  amount: number;
  method: 'NEFT/RTGS' | 'UPI Corporate' | 'Cheque' | 'Wire Transfer';
  referenceNumber: string;
  paymentDate: string;
  status: 'Settled' | 'Pending Clearance';
}

export interface Employee {
  id: string;
  orgId: string;
  name: string;
  email: string;
  department: string;
  role: UserRole;
  assignedWarehouseId?: string;
  status: 'Active' | 'Invited' | 'Suspended';
  lastActive: string;
}

export interface AppNotification {
  id: string;
  orgId: string;
  title: string;
  message: string;
  category: 'Stock Alert' | 'Procurement' | 'Orders' | 'Finance' | 'System';
  severity: 'info' | 'warning' | 'critical';
  read: boolean;
  timestamp: string;
  linkTo: string;
}

export interface AuditLogEntry {
  id: string;
  orgId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  module: string;
  entityRef: string;
  details: string;
  ipAddress: string;
  timestamp: string;
}

export interface MonthlyMetricPoint {
  month: string;
  salesRevenue: number;
  purchaseSpend: number;
  orderCount: number;
}
