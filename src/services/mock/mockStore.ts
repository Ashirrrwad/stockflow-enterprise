import {
  AppNotification,
  AuditLogEntry,
  Customer,
  Employee,
  GoodsReceivedNote,
  InventoryItem,
  InventoryMovement,
  Invoice,
  MonthlyMetricPoint,
  MovementType,
  Organization,
  PaymentRecord,
  Product,
  PurchaseOrder,
  PurchaseOrderStatus,
  PurchaseRequest,
  SalesOrder,
  SalesOrderLine,
  SalesOrderStatus,
  StockTransfer,
  Supplier,
  TransferStatus,
  UserRole,
  Warehouse,
} from '../../types';
import { computeInvoiceStatusAfterPayment, computeOrderTotals } from '../../utils/calculations';
import { INITIAL_SEED_DATA, SeedDataset } from './seedData';

type Listener = () => void;

class MockEnterpriseStore {
  private data: SeedDataset;
  private listeners = new Set<Listener>();

  constructor() {
    this.data = structuredClone(INITIAL_SEED_DATA);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private addAudit(
    orgId: string,
    actorName: string,
    actorRole: UserRole,
    action: string,
    module: string,
    entityRef: string,
    details: string
  ) {
    const entry: AuditLogEntry = {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      orgId,
      actorName,
      actorRole,
      action,
      module,
      entityRef,
      details,
      ipAddress: '10.24.14.82',
      timestamp: new Date().toISOString(),
    };
    this.data.auditLogs = [entry, ...this.data.auditLogs];
  }

  getOrganizations(): Organization[] {
    return this.data.organizations;
  }

  updateOrganization(orgId: string, patch: Partial<Organization>, actorName: string, actorRole: UserRole) {
    this.data.organizations = this.data.organizations.map((org) =>
      org.id === orgId ? { ...org, ...patch } : org
    );
    this.addAudit(orgId, actorName, actorRole, 'UPDATE_ORG_SETTINGS', 'Settings', orgId, 'Updated organization configuration.');
    this.emit();
  }

  getWarehouses(orgId: string): Warehouse[] {
    return this.data.warehouses.filter((w) => w.orgId === orgId);
  }

  addWarehouse(wh: Omit<Warehouse, 'id'>, actorName: string, actorRole: UserRole): Warehouse {
    const created: Warehouse = { ...wh, id: `wh_${Date.now()}` };
    this.data.warehouses = [created, ...this.data.warehouses];
    this.addAudit(wh.orgId, actorName, actorRole, 'CREATE_WAREHOUSE', 'Warehouses', created.code, `Created warehouse ${created.name}.`);
    this.emit();
    return created;
  }

  getProducts(orgId: string): Product[] {
    return this.data.products.filter((p) => p.orgId === orgId);
  }

  upsertProduct(
    productInput: Omit<Product, 'id' | 'updatedAt'> & { id?: string },
    actorName: string,
    actorRole: UserRole
  ): Product {
    const now = new Date().toISOString();
    if (productInput.id) {
      let updated!: Product;
      this.data.products = this.data.products.map((p) => {
        if (p.id === productInput.id) {
          updated = { ...p, ...productInput, updatedAt: now };
          return updated;
        }
        return p;
      });
      this.addAudit(productInput.orgId, actorName, actorRole, 'UPDATE_PRODUCT', 'Products', productInput.sku, `Updated product ${productInput.name}.`);
      this.emit();
      return updated;
    }

    const created: Product = {
      ...productInput,
      id: `prod_${Date.now()}`,
      updatedAt: now,
    };
    this.data.products = [created, ...this.data.products];

    // Ensure at least one warehouse inventory slot exists for the first warehouse of the org
    const orgWarehouses = this.getWarehouses(productInput.orgId);
    if (orgWarehouses.length > 0) {
      const inv: InventoryItem = {
        id: `inv_${Date.now()}`,
        orgId: productInput.orgId,
        productId: created.id,
        warehouseId: orgWarehouses[0].id,
        availableQty: 0,
        reservedQty: 0,
        reorderLevel: created.reorderLevel,
        binLocation: 'STAGING-01',
        lastUpdated: now,
      };
      this.data.inventory = [inv, ...this.data.inventory];
    }

    this.addAudit(productInput.orgId, actorName, actorRole, 'CREATE_PRODUCT', 'Products', created.sku, `Created product ${created.name}.`);
    this.emit();
    return created;
  }

  getInventory(orgId: string): InventoryItem[] {
    return this.data.inventory.filter((i) => i.orgId === orgId);
  }

  getMovements(orgId: string): InventoryMovement[] {
    return this.data.movements.filter((m) => m.orgId === orgId);
  }

  adjustInventory(
    orgId: string,
    inventoryId: string,
    quantityDelta: number,
    type: MovementType,
    reason: string,
    performedBy: string,
    actorRole: UserRole
  ) {
    const now = new Date().toISOString();
    let targetItem: InventoryItem | undefined;

    this.data.inventory = this.data.inventory.map((item) => {
      if (item.id === inventoryId && item.orgId === orgId) {
        const nextAvailable = Math.max(0, item.availableQty + quantityDelta);
        targetItem = { ...item, availableQty: nextAvailable, lastUpdated: now };
        return targetItem;
      }
      return item;
    });

    if (targetItem) {
      const refCode = `ADJ-${new Date().getFullYear()}-${String(this.data.movements.length + 101).padStart(3, '0')}`;
      const movement: InventoryMovement = {
        id: `mov_${Date.now()}`,
        orgId,
        productId: targetItem.productId,
        warehouseId: targetItem.warehouseId,
        type,
        quantityDelta,
        balanceAfter: targetItem.availableQty,
        referenceCode: refCode,
        reason,
        performedBy,
        timestamp: now,
      };
      this.data.movements = [movement, ...this.data.movements];
      this.addAudit(
        orgId,
        performedBy,
        actorRole,
        'ADJUST_STOCK',
        'Inventory',
        refCode,
        `Stock adjusted by ${quantityDelta >= 0 ? `+${quantityDelta}` : quantityDelta} units (${reason}).`
      );
      this.emit();
    }
  }

  getStockTransfers(orgId: string): StockTransfer[] {
    return this.data.stockTransfers.filter((t) => t.orgId === orgId);
  }

  createStockTransfer(
    transfer: Omit<StockTransfer, 'id' | 'transferNumber'>,
    actorName: string,
    actorRole: UserRole
  ): StockTransfer {
    const created: StockTransfer = {
      ...transfer,
      id: `trf_${Date.now()}`,
      transferNumber: `TRF-${new Date().getFullYear()}-${String(this.data.stockTransfers.length + 57).padStart(3, '0')}`,
    };
    this.data.stockTransfers = [created, ...this.data.stockTransfers];
    this.addAudit(
      transfer.orgId,
      actorName,
      actorRole,
      'CREATE_TRANSFER',
      'Warehouses',
      created.transferNumber,
      `Scheduled transfer of ${transfer.quantity} units.`
    );
    this.emit();
    return created;
  }

  updateTransferStatus(
    orgId: string,
    transferId: string,
    status: TransferStatus,
    actorName: string,
    actorRole: UserRole
  ) {
    const now = new Date().toISOString();
    let updatedTransfer: StockTransfer | undefined;

    this.data.stockTransfers = this.data.stockTransfers.map((trf) => {
      if (trf.id === transferId && trf.orgId === orgId) {
        updatedTransfer = { ...trf, status };
        return updatedTransfer;
      }
      return trf;
    });

    if (updatedTransfer && status === 'Completed') {
      // Deduct from source, add to destination
      const src = this.data.inventory.find(
        (i) => i.orgId === orgId && i.warehouseId === updatedTransfer!.sourceWarehouseId && i.productId === updatedTransfer!.productId
      );
      if (src) {
        src.availableQty = Math.max(0, src.availableQty - updatedTransfer.quantity);
        src.lastUpdated = now;
        this.data.movements = [
          {
            id: `mov_out_${Date.now()}`,
            orgId,
            productId: updatedTransfer.productId,
            warehouseId: updatedTransfer.sourceWarehouseId,
            type: 'Transfer Out',
            quantityDelta: -updatedTransfer.quantity,
            balanceAfter: src.availableQty,
            referenceCode: updatedTransfer.transferNumber,
            reason: `Transfer completed to destination warehouse`,
            performedBy: actorName,
            timestamp: now,
          },
          ...this.data.movements,
        ];
      }

      const dst = this.data.inventory.find(
        (i) => i.orgId === orgId && i.warehouseId === updatedTransfer!.destinationWarehouseId && i.productId === updatedTransfer!.productId
      );
      if (dst) {
        dst.availableQty += updatedTransfer.quantity;
        dst.lastUpdated = now;
        this.data.movements = [
          {
            id: `mov_in_${Date.now() + 1}`,
            orgId,
            productId: updatedTransfer.productId,
            warehouseId: updatedTransfer.destinationWarehouseId,
            type: 'Transfer In',
            quantityDelta: updatedTransfer.quantity,
            balanceAfter: dst.availableQty,
            referenceCode: updatedTransfer.transferNumber,
            reason: `Received from source warehouse`,
            performedBy: actorName,
            timestamp: now,
          },
          ...this.data.movements,
        ];
      } else {
        const product = this.data.products.find((p) => p.id === updatedTransfer!.productId);
        const newInv: InventoryItem = {
          id: `inv_${Date.now()}`,
          orgId,
          productId: updatedTransfer.productId,
          warehouseId: updatedTransfer.destinationWarehouseId,
          availableQty: updatedTransfer.quantity,
          reservedQty: 0,
          reorderLevel: product?.reorderLevel ?? 15,
          binLocation: 'RCV-01-01',
          lastUpdated: now,
        };
        this.data.inventory = [newInv, ...this.data.inventory];
      }
    }

    if (updatedTransfer) {
      this.addAudit(
        orgId,
        actorName,
        actorRole,
        'UPDATE_TRANSFER',
        'Warehouses',
        updatedTransfer.transferNumber,
        `Transfer status changed to ${status}.`
      );
    }
    this.emit();
  }

  getSuppliers(orgId: string): Supplier[] {
    return this.data.suppliers.filter((s) => s.orgId === orgId);
  }

  addSupplier(supplier: Omit<Supplier, 'id'>, actorName: string, actorRole: UserRole): Supplier {
    const created: Supplier = { ...supplier, id: `sup_${Date.now()}` };
    this.data.suppliers = [created, ...this.data.suppliers];
    this.addAudit(supplier.orgId, actorName, actorRole, 'CREATE_SUPPLIER', 'Procurement', created.code, `Added supplier ${created.name}.`);
    this.emit();
    return created;
  }

  getPurchaseRequests(orgId: string): PurchaseRequest[] {
    return this.data.purchaseRequests.filter((r) => r.orgId === orgId);
  }

  createPurchaseRequest(
    req: Omit<PurchaseRequest, 'id' | 'requestNumber' | 'createdAt'>,
    actorName: string,
    actorRole: UserRole
  ): PurchaseRequest {
    const created: PurchaseRequest = {
      ...req,
      id: `pr_${Date.now()}`,
      requestNumber: `PR-${new Date().getFullYear()}-${String(this.data.purchaseRequests.length + 215)}`,
      createdAt: new Date().toISOString(),
    };
    this.data.purchaseRequests = [created, ...this.data.purchaseRequests];
    this.addAudit(req.orgId, actorName, actorRole, 'CREATE_PR', 'Procurement', created.requestNumber, `Submitted purchase request.`);
    this.emit();
    return created;
  }

  convertPurchaseRequestToPo(
    orgId: string,
    prId: string,
    supplierId: string,
    actorName: string,
    actorRole: UserRole
  ) {
    const pr = this.data.purchaseRequests.find((r) => r.id === prId && r.orgId === orgId);
    const product = pr ? this.data.products.find((p) => p.id === pr.productId) : undefined;
    if (!pr || !product) return;

    const unitCost = product.purchasePrice;
    const taxPercent = product.taxRatePercent;
    const totalAmount = Math.round(pr.quantity * unitCost * (1 + taxPercent / 100));

    const po: PurchaseOrder = {
      id: `po_${Date.now()}`,
      orgId,
      poNumber: `PO-${new Date().getFullYear()}-0${895 + this.data.purchaseOrders.length}`,
      supplierId,
      warehouseId: pr.warehouseId,
      status: 'Pending Approval',
      orderDate: new Date().toISOString().slice(0, 10),
      expectedDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      lines: [
        {
          productId: pr.productId,
          orderedQty: pr.quantity,
          receivedQty: 0,
          unitCost,
          taxPercent,
        },
      ],
      totalAmount,
      notes: `Converted from ${pr.requestNumber}: ${pr.notes}`,
    };
    this.data.purchaseOrders = [po, ...this.data.purchaseOrders];
    this.data.purchaseRequests = this.data.purchaseRequests.map((r) =>
      r.id === prId ? { ...r, status: 'Converted to PO' } : r
    );
    this.addAudit(orgId, actorName, actorRole, 'CONVERT_PR_TO_PO', 'Procurement', po.poNumber, `Converted ${pr.requestNumber} to ${po.poNumber}.`);
    this.emit();
  }

  getPurchaseOrders(orgId: string): PurchaseOrder[] {
    return this.data.purchaseOrders.filter((p) => p.orgId === orgId);
  }

  createPurchaseOrder(
    input: {
      orgId: string;
      supplierId: string;
      warehouseId: string;
      expectedDate: string;
      productId: string;
      quantity: number;
      notes: string;
    },
    actorName: string,
    actorRole: UserRole
  ): PurchaseOrder | null {
    const product = this.data.products.find((p) => p.id === input.productId);
    if (!product) return null;
    const totalAmount = Math.round(input.quantity * product.purchasePrice * (1 + product.taxRatePercent / 100));
    const created: PurchaseOrder = {
      id: `po_${Date.now()}`,
      orgId: input.orgId,
      poNumber: `PO-${new Date().getFullYear()}-0${895 + this.data.purchaseOrders.length}`,
      supplierId: input.supplierId,
      warehouseId: input.warehouseId,
      status: 'Pending Approval',
      orderDate: new Date().toISOString().slice(0, 10),
      expectedDate: input.expectedDate,
      lines: [
        {
          productId: product.id,
          orderedQty: input.quantity,
          receivedQty: 0,
          unitCost: product.purchasePrice,
          taxPercent: product.taxRatePercent,
        },
      ],
      totalAmount,
      notes: input.notes,
    };
    this.data.purchaseOrders = [created, ...this.data.purchaseOrders];
    this.addAudit(input.orgId, actorName, actorRole, 'CREATE_PO', 'Procurement', created.poNumber, `Created Purchase Order.`);
    this.emit();
    return created;
  }

  approvePurchaseOrder(orgId: string, poId: string, actorName: string, actorRole: UserRole) {
    let poNumber = '';
    this.data.purchaseOrders = this.data.purchaseOrders.map((po) => {
      if (po.id === poId && po.orgId === orgId) {
        poNumber = po.poNumber;
        return { ...po, status: 'Approved', approvedBy: actorName };
      }
      return po;
    });
    if (poNumber) {
      this.addAudit(orgId, actorName, actorRole, 'APPROVE_PO', 'Procurement', poNumber, `Approved Purchase Order ${poNumber}.`);
      this.emit();
    }
  }

  receivePurchaseOrderGoods(
    orgId: string,
    poId: string,
    receiveQty: number,
    supplierInvoiceNumber: string,
    actorName: string,
    actorRole: UserRole
  ) {
    const now = new Date().toISOString();
    const po = this.data.purchaseOrders.find((p) => p.id === poId && p.orgId === orgId);
    if (!po || po.lines.length === 0) return;

    const firstLine = po.lines[0];
    const remaining = Math.max(0, firstLine.orderedQty - firstLine.receivedQty);
    const appliedQty = Math.min(receiveQty, remaining);
    if (appliedQty <= 0) return;

    const updatedLines = po.lines.map((line, idx) =>
      idx === 0 ? { ...line, receivedQty: line.receivedQty + appliedQty } : line
    );
    const allReceived = updatedLines.every((l) => l.receivedQty >= l.orderedQty);
    const nextStatus: PurchaseOrderStatus = allReceived ? 'Received' : 'Partially Received';

    this.data.purchaseOrders = this.data.purchaseOrders.map((p) =>
      p.id === poId ? { ...p, lines: updatedLines, status: nextStatus, supplierInvoiceRef: supplierInvoiceNumber } : p
    );

    const grn: GoodsReceivedNote = {
      id: `grn_${Date.now()}`,
      orgId,
      grnNumber: `GRN-${new Date().getFullYear()}-${420 + this.data.grns.length}`,
      poId,
      warehouseId: po.warehouseId,
      receivedDate: now.slice(0, 10),
      receivedBy: actorName,
      itemsCount: 1,
      quantityReceived: appliedQty,
      inspectionStatus: 'Passed',
      supplierInvoiceNumber,
    };
    this.data.grns = [grn, ...this.data.grns];

    // Increment inventory & record movement
    const invItem = this.data.inventory.find(
      (i) => i.orgId === orgId && i.warehouseId === po.warehouseId && i.productId === firstLine.productId
    );
    let balanceAfter = appliedQty;
    if (invItem) {
      invItem.availableQty += appliedQty;
      invItem.lastUpdated = now;
      balanceAfter = invItem.availableQty;
    } else {
      const product = this.data.products.find((p) => p.id === firstLine.productId);
      this.data.inventory = [
        {
          id: `inv_${Date.now()}`,
          orgId,
          productId: firstLine.productId,
          warehouseId: po.warehouseId,
          availableQty: appliedQty,
          reservedQty: 0,
          reorderLevel: product?.reorderLevel ?? 15,
          binLocation: 'RCV-BAY-1',
          lastUpdated: now,
        },
        ...this.data.inventory,
      ];
    }

    this.data.movements = [
      {
        id: `mov_${Date.now()}`,
        orgId,
        productId: firstLine.productId,
        warehouseId: po.warehouseId,
        type: 'Goods Receipt',
        quantityDelta: appliedQty,
        balanceAfter,
        referenceCode: grn.grnNumber,
        reason: `Goods received against ${po.poNumber}`,
        performedBy: actorName,
        timestamp: now,
      },
      ...this.data.movements,
    ];

    this.addAudit(
      orgId,
      actorName,
      actorRole,
      'POST_GRN',
      'Procurement',
      grn.grnNumber,
      `Received ${appliedQty} units for ${po.poNumber} (Invoice ${supplierInvoiceNumber}).`
    );
    this.emit();
  }

  getGrns(orgId: string): GoodsReceivedNote[] {
    return this.data.grns.filter((g) => g.orgId === orgId);
  }

  getCustomers(orgId: string): Customer[] {
    return this.data.customers.filter((c) => c.orgId === orgId);
  }

  addCustomer(cust: Omit<Customer, 'id'>, actorName: string, actorRole: UserRole): Customer {
    const created: Customer = { ...cust, id: `cust_${Date.now()}` };
    this.data.customers = [created, ...this.data.customers];
    this.addAudit(cust.orgId, actorName, actorRole, 'CREATE_CUSTOMER', 'Sales', created.code, `Created customer ${created.name}.`);
    this.emit();
    return created;
  }

  getSalesOrders(orgId: string): SalesOrder[] {
    return this.data.salesOrders.filter((o) => o.orgId === orgId);
  }

  createSalesOrder(
    input: {
      orgId: string;
      customerId: string;
      warehouseId: string;
      expectedDeliveryDate: string;
      lines: SalesOrderLine[];
    },
    actorName: string,
    actorRole: UserRole
  ): SalesOrder {
    const totals = computeOrderTotals(input.lines);
    const created: SalesOrder = {
      id: `so_${Date.now()}`,
      orgId: input.orgId,
      orderNumber: `SO-${new Date().getFullYear()}-${1045 + this.data.salesOrders.length}`,
      customerId: input.customerId,
      warehouseId: input.warehouseId,
      status: 'Confirmed',
      orderDate: new Date().toISOString().slice(0, 10),
      expectedDeliveryDate: input.expectedDeliveryDate,
      lines: input.lines,
      ...totals,
    };
    this.data.salesOrders = [created, ...this.data.salesOrders];

    // Auto-generate corresponding invoice
    const invoice: Invoice = {
      id: `inv_f_${Date.now()}`,
      orgId: input.orgId,
      invoiceNumber: `INV-${new Date().getFullYear()}-${100 + this.data.invoices.length}`,
      orderId: created.id,
      customerId: created.customerId,
      issueDate: created.orderDate,
      dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      subtotal: created.subtotal,
      taxAmount: created.taxAmount,
      totalAmount: created.totalAmount,
      paidAmount: 0,
      status: 'Unpaid',
    };
    this.data.invoices = [invoice, ...this.data.invoices];

    // Update customer outstanding
    this.data.customers = this.data.customers.map((c) =>
      c.id === created.customerId
        ? { ...c, outstandingBalance: c.outstandingBalance + created.totalAmount }
        : c
    );

    this.addAudit(input.orgId, actorName, actorRole, 'CREATE_SALES_ORDER', 'Sales', created.orderNumber, `Created order ${created.orderNumber} and generated ${invoice.invoiceNumber}.`);
    this.emit();
    return created;
  }

  updateSalesOrderStatus(
    orgId: string,
    orderId: string,
    status: SalesOrderStatus,
    extra: { carrier?: string; trackingNumber?: string; returnReason?: string } = {},
    actorName: string,
    actorRole: UserRole
  ) {
    const now = new Date().toISOString();
    const order = this.data.salesOrders.find((o) => o.id === orderId && o.orgId === orgId);
    if (!order) return;

    this.data.salesOrders = this.data.salesOrders.map((o) =>
      o.id === orderId ? { ...o, status, ...extra } : o
    );

    // Deduct stock on Shipped if not already shipped, or restore on Returned
    if (status === 'Shipped' && order.status !== 'Shipped' && order.status !== 'Delivered') {
      for (const line of order.lines) {
        const inv = this.data.inventory.find(
          (i) => i.orgId === orgId && i.warehouseId === order.warehouseId && i.productId === line.productId
        );
        if (inv) {
          inv.availableQty = Math.max(0, inv.availableQty - line.quantity);
          inv.lastUpdated = now;
          this.data.movements = [
            {
              id: `mov_${Date.now()}_${line.productId}`,
              orgId,
              productId: line.productId,
              warehouseId: order.warehouseId,
              type: 'Sales Dispatch',
              quantityDelta: -line.quantity,
              balanceAfter: inv.availableQty,
              referenceCode: order.orderNumber,
              reason: `Dispatched via ${extra.carrier || 'carrier'}`,
              performedBy: actorName,
              timestamp: now,
            },
            ...this.data.movements,
          ];
        }
      }
    } else if (status === 'Returned' && order.status !== 'Returned') {
      for (const line of order.lines) {
        const inv = this.data.inventory.find(
          (i) => i.orgId === orgId && i.warehouseId === order.warehouseId && i.productId === line.productId
        );
        if (inv) {
          inv.availableQty += line.quantity;
          inv.lastUpdated = now;
          this.data.movements = [
            {
              id: `mov_${Date.now()}_${line.productId}`,
              orgId,
              productId: line.productId,
              warehouseId: order.warehouseId,
              type: 'Sales Return',
              quantityDelta: line.quantity,
              balanceAfter: inv.availableQty,
              referenceCode: order.orderNumber,
              reason: extra.returnReason || 'Customer return restocked',
              performedBy: actorName,
              timestamp: now,
            },
            ...this.data.movements,
          ];
        }
      }
    }

    this.addAudit(orgId, actorName, actorRole, 'UPDATE_ORDER_STATUS', 'Sales', order.orderNumber, `Order status updated to ${status}.`);
    this.emit();
  }

  getInvoices(orgId: string): Invoice[] {
    return this.data.invoices.filter((i) => i.orgId === orgId);
  }

  getPayments(orgId: string): PaymentRecord[] {
    return this.data.payments.filter((p) => p.orgId === orgId);
  }

  recordPayment(
    orgId: string,
    invoiceId: string,
    amount: number,
    method: PaymentRecord['method'],
    referenceNumber: string,
    actorName: string,
    actorRole: UserRole
  ) {
    const invoice = this.data.invoices.find((i) => i.id === invoiceId && i.orgId === orgId);
    if (!invoice || amount <= 0) return;

    const applied = Math.min(amount, Math.max(0, invoice.totalAmount - invoice.paidAmount));
    if (applied <= 0) return;

    const newPaid = invoice.paidAmount + applied;
    const nextStatus = computeInvoiceStatusAfterPayment(invoice.totalAmount, newPaid, invoice.dueDate);

    this.data.invoices = this.data.invoices.map((i) =>
      i.id === invoiceId ? { ...i, paidAmount: newPaid, status: nextStatus } : i
    );

    this.data.customers = this.data.customers.map((c) =>
      c.id === invoice.customerId
        ? { ...c, outstandingBalance: Math.max(0, c.outstandingBalance - applied) }
        : c
    );

    const payment: PaymentRecord = {
      id: `pay_${Date.now()}`,
      orgId,
      paymentNumber: `PAY-${new Date().getFullYear()}-${310 + this.data.payments.length}`,
      invoiceId,
      customerId: invoice.customerId,
      amount: applied,
      method,
      referenceNumber,
      paymentDate: new Date().toISOString().slice(0, 10),
      status: 'Settled',
    };
    this.data.payments = [payment, ...this.data.payments];

    this.addAudit(
      orgId,
      actorName,
      actorRole,
      'RECORD_PAYMENT',
      'Finance',
      payment.paymentNumber,
      `Recorded ₹${applied} payment against ${invoice.invoiceNumber} (${method}).`
    );
    this.emit();
  }

  getEmployees(orgId: string): Employee[] {
    return this.data.employees.filter((e) => e.orgId === orgId);
  }

  addEmployee(emp: Omit<Employee, 'id' | 'lastActive'>, actorName: string, actorRole: UserRole): Employee {
    const created: Employee = {
      ...emp,
      id: `emp_${Date.now()}`,
      lastActive: new Date().toISOString(),
    };
    this.data.employees = [created, ...this.data.employees];
    this.addAudit(emp.orgId, actorName, actorRole, 'INVITE_EMPLOYEE', 'Employees', created.email, `Added ${created.name} as ${created.role}.`);
    this.emit();
    return created;
  }

  updateEmployeeRole(orgId: string, employeeId: string, role: UserRole, actorName: string, actorRole: UserRole) {
    let targetName = '';
    this.data.employees = this.data.employees.map((e) => {
      if (e.id === employeeId && e.orgId === orgId) {
        targetName = e.name;
        return { ...e, role };
      }
      return e;
    });
    if (targetName) {
      this.addAudit(orgId, actorName, actorRole, 'CHANGE_ROLE', 'Employees', targetName, `Updated role to ${role}.`);
      this.emit();
    }
  }

  getNotifications(orgId: string): AppNotification[] {
    return this.data.notifications.filter((n) => n.orgId === orgId);
  }

  markNotificationRead(orgId: string, notificationId: string) {
    this.data.notifications = this.data.notifications.map((n) =>
      n.id === notificationId && n.orgId === orgId ? { ...n, read: true } : n
    );
    this.emit();
  }

  markAllNotificationsRead(orgId: string) {
    this.data.notifications = this.data.notifications.map((n) =>
      n.orgId === orgId ? { ...n, read: true } : n
    );
    this.emit();
  }

  getAuditLogs(orgId: string): AuditLogEntry[] {
    return this.data.auditLogs.filter((a) => a.orgId === orgId);
  }

  getMonthlySeries(orgId: string): MonthlyMetricPoint[] {
    return this.data.monthlySeriesByOrg[orgId] || [];
  }
}

export const mockStore = new MockEnterpriseStore();
