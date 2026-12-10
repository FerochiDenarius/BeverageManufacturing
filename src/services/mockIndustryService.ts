import {
  branches as seedBranches, customers as seedCustomers, deliveryOrders as seedDeliveries,
  expenses as seedExpenses, inventoryMovements as seedMovements, materialConsumptions as seedConsumptions, invoices as seedInvoices,
  payments as seedPayments, products as seedProducts, productionBatches as seedBatches,
  purchases as seedPurchases, qualityChecks as seedQualityChecks, rawMaterials as seedMaterials,
  settings as seedSettings, staff as seedStaff, suppliers as seedSuppliers,
} from '../data/mockData';
import { sampleBusinessProfile } from '../data/businessProfile';
import type {
  Branch, BusinessProfile, Customer, DashboardSummary, DeliveryOrder, Expense,
  FinanceSummary, InventoryAdjustment, Invoice, MaterialConsumption, NewBatch,
  NewCustomer, NewDelivery, NewExpense, NewInvoice, NewPayment, NewProduct,
  NewPurchase, NewQualityCheck, NewRawMaterial, NewStaffMember, NewSupplier,
  Payment, Product, ProductionBatch, Purchase, QualityCheck, RawMaterial,
  Settings, SetupDraft, StaffMember, Supplier,
} from '../domain/models';
import type { DrinksIndustryService } from './industryService';

const today = () => new Date().toISOString().slice(0, 10);
const clone = <T,>(value: T): T => structuredClone(value);

/** In-memory preview service. Data resets when the app is reloaded. */
export class MockIndustryService implements DrinksIndustryService {
  private profile = clone(sampleBusinessProfile);
  private branches = clone(seedBranches);
  private draft: SetupDraft = {};
  private products = clone(seedProducts);
  private materials = clone(seedMaterials);
  private consumptions = clone(seedConsumptions);
  private batches = clone(seedBatches);
  private qualityChecks = clone(seedQualityChecks);
  private movements = clone(seedMovements);
  private invoices = clone(seedInvoices);
  private payments = clone(seedPayments);
  private deliveries = clone(seedDeliveries);
  private customers = clone(seedCustomers);
  private suppliers = clone(seedSuppliers);
  private expenses = clone(seedExpenses);
  private purchases = clone(seedPurchases);
  private staff = clone(seedStaff);
  private settings = clone(seedSettings);

  async getDashboard(): Promise<DashboardSummary> {
    const activeBatches = this.batches.filter((item) => item.status === 'In Production').length;
    return {
      today: { sales: 4320, production: 12500, payments: this.payments.filter((item) => item.date === today()).reduce((sum, item) => sum + item.amount, 0), expenses: 820 },
      stockAlerts: this.products.filter((item) => item.status === 'Low Stock' || item.status === 'Out of Stock').length + this.materials.filter((item) => item.status === 'Low Stock').length,
      qualityPassRate: 96,
      activeBatches,
      recentBatches: clone(this.batches.slice(0, 3)),
      recentTransactions: clone(this.payments.slice(0, 4)),
      dailySales: [
        { day: 'Mon', amount: 3100 }, { day: 'Tue', amount: 4200 }, { day: 'Wed', amount: 3650 },
        { day: 'Thu', amount: 5000 }, { day: 'Fri', amount: 4520 }, { day: 'Sat', amount: 4320 }, { day: 'Sun', amount: 1800 },
      ],
    };
  }

  async getBusinessProfile() { return clone(this.profile); }
  async saveBusinessProfile(profile: BusinessProfile) { this.profile = clone(profile); return clone(this.profile); }
  async getBranches() { return clone(this.branches); }
  async saveBranches(branches: Branch[]) { this.branches = clone(branches); return clone(this.branches); }
  async getSetupDraft() { return clone(this.draft); }
  async saveSetupDraft(draft: Partial<SetupDraft>) { this.draft = { ...this.draft, ...clone(draft) }; return clone(this.draft); }

  async getProducts() { return clone(this.products); }
  async createProduct(input: NewProduct): Promise<Product> {
    const item: Product = { id: `PR-${String(this.products.length + 1).padStart(3, '0')}`, sku: `SKU-${String(this.products.length + 1).padStart(3, '0')}`, ...clone(input), stock: 0, status: 'Out of Stock' };
    this.products.unshift(item); return clone(item);
  }
  async getRawMaterials() { return clone(this.materials); }
  async getMaterialConsumptions(): Promise<MaterialConsumption[]> { return clone(this.consumptions); }
  async createRawMaterial(input: NewRawMaterial): Promise<RawMaterial> {
    const item: RawMaterial = { id: `RM-${String(this.materials.length + 1).padStart(3, '0')}`, code: `RM-${String(this.materials.length + 1).padStart(3, '0')}`, ...clone(input), status: input.stock <= input.reorderLevel ? 'Low Stock' : 'In Stock' };
    this.materials.unshift(item); return clone(item);
  }
  async getProductionBatches() { return clone(this.batches); }
  async createProductionBatch(input: NewBatch): Promise<ProductionBatch> {
    const next = this.batches.length + 1;
    const item: ProductionBatch = { id: `PB-${String(next).padStart(5, '0')}`, batchNumber: `BCH-${String(next).padStart(5, '0')}`, ...clone(input), producedQuantity: 0, status: 'In Production' };
    for (const [materialId, quantity] of Object.entries(input.materialUse ?? {})) {
      const material = this.materials.find((row) => row.id === materialId);
      if (quantity < 0 || (material && quantity > material.stock)) throw new Error(`Planned use exceeds available ${material?.name ?? 'material'} stock.`);
    }
    this.batches.unshift(item);
    for (const [materialId, quantity] of Object.entries(input.materialUse ?? {})) {
      const material = this.materials.find((row) => row.id === materialId);
      if (!material || quantity <= 0) continue;
      material.stock = Math.max(0, material.stock - quantity);
      material.status = material.stock <= 0 ? 'Out of Stock' : material.stock <= material.reorderLevel ? 'Low Stock' : 'In Stock';
      this.consumptions.unshift({ id: `MC-${String(this.consumptions.length + 1).padStart(4, '0')}`, date: input.startDate, batchNumber: item.batchNumber, product: input.product, material: material.name, quantity, unit: material.unit });
      this.movements.unshift({ id: `MV-${String(this.movements.length + 1).padStart(4, '0')}`, date: input.startDate, item: material.name, type: 'Production', quantity: -quantity, reference: item.batchNumber, branch: this.branches[0]?.name ?? 'Main Plant' });
    }
    return clone(item);
  }
  async getQualityChecks() { return clone(this.qualityChecks); }
  async createQualityCheck(input: NewQualityCheck): Promise<QualityCheck> {
    const item: QualityCheck = { id: `QC-${String(this.qualityChecks.length + 1).padStart(4, '0')}`, ...clone(input), status: 'Pending' };
    this.qualityChecks.unshift(item); return clone(item);
  }
  async getInventoryMovements() { return clone(this.movements); }
  async adjustInventory(input: InventoryAdjustment): Promise<void> {
    const list = input.itemType === 'product' ? this.products : this.materials;
    const item = list.find((row) => row.id === input.itemId);
    if (!item) throw new Error('Select an item before adjusting stock.');
    if (item.stock + input.quantity < 0) throw new Error('Adjustment cannot reduce stock below zero.');
    item.stock += input.quantity;
    if ('reorderLevel' in item) item.status = item.stock <= 0 ? 'Out of Stock' : item.stock <= item.reorderLevel ? 'Low Stock' : 'In Stock';
    else item.status = item.stock <= 0 ? 'Out of Stock' : item.stock < 3000 ? 'Low Stock' : 'In Stock';
    this.movements.unshift({ id: `MV-${String(this.movements.length + 1).padStart(4, '0')}`, date: today(), item: item.name, type: 'Adjustment', quantity: input.quantity, reference: 'Preview adjustment', branch: this.branches[0]?.name ?? 'Main Plant' });
  }

  async getInvoices() { return clone(this.invoices); }
  async createInvoice(input: NewInvoice): Promise<Invoice> {
    const number = this.invoices.length + 1;
    const items = clone(input.items);
    const total = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const invoice: Invoice = { id: `INV-${String(number).padStart(4, '0')}`, invoiceNumber: `INV-${String(number).padStart(4, '0')}`, customer: input.customer, date: today(), dueDate: input.dueDate, items, total, paid: 0, status: 'Unpaid' };
    this.invoices.unshift(invoice); return clone(invoice);
  }
  async recordPayment(input: NewPayment): Promise<Payment> {
    const invoice = this.invoices.find((item) => item.invoiceNumber === input.invoiceNumber);
    if (!invoice) throw new Error('Invoice was not found.');
    if (input.amount <= 0 || input.amount > invoice.total - invoice.paid) throw new Error('Enter an amount greater than zero and no more than the outstanding balance.');
    invoice.paid += input.amount;
    invoice.status = invoice.paid >= invoice.total ? 'Paid' : 'Part Paid';
    const payment: Payment = { id: `PAY-${String(this.payments.length + 1).padStart(4, '0')}`, receiptNumber: `RCP-${String(this.payments.length + 1).padStart(4, '0')}`, invoiceNumber: invoice.invoiceNumber, customer: invoice.customer, date: today(), method: input.method, amount: input.amount };
    this.payments.unshift(payment); return clone(payment);
  }
  async getPayments() { return clone(this.payments); }

  async getDeliveryOrders() { return clone(this.deliveries); }
  async createDeliveryOrder(input: NewDelivery): Promise<DeliveryOrder> {
    const number = this.deliveries.length + 1;
    const item: DeliveryOrder = { id: `DO-${String(number).padStart(4, '0')}`, orderNumber: `DO-${String(number).padStart(4, '0')}`, ...clone(input), orderDate: today(), status: 'Preparing' };
    this.deliveries.unshift(item); return clone(item);
  }
  async updateDeliveryStatus(id: string, status: DeliveryOrder['status']) {
    const item = this.deliveries.find((row) => row.id === id);
    if (!item) throw new Error('Delivery order was not found.');
    item.status = status; return clone(item);
  }

  async getCustomers() { return clone(this.customers); }
  async createCustomer(input: NewCustomer): Promise<Customer> { const item: Customer = { id: `CU-${String(this.customers.length + 1).padStart(3, '0')}`, ...clone(input), balance: 0, status: 'Active' }; this.customers.unshift(item); return clone(item); }
  async getSuppliers() { return clone(this.suppliers); }
  async createSupplier(input: NewSupplier): Promise<Supplier> { const item: Supplier = { id: `SU-${String(this.suppliers.length + 1).padStart(3, '0')}`, ...clone(input), balance: 0, status: 'Active' }; this.suppliers.unshift(item); return clone(item); }
  async getExpenses() { return clone(this.expenses); }
  async createExpense(input: NewExpense): Promise<Expense> { const item: Expense = { id: `EX-${String(this.expenses.length + 1).padStart(4, '0')}`, reference: `EXP-${String(this.expenses.length + 1).padStart(4, '0')}`, ...clone(input), status: 'Paid' }; this.expenses.unshift(item); return clone(item); }
  async getPurchases() { return clone(this.purchases); }
  async createPurchase(input: NewPurchase): Promise<Purchase> { const item: Purchase = { id: `PO-${String(this.purchases.length + 1).padStart(4, '0')}`, reference: `PO-${String(this.purchases.length + 1).padStart(4, '0')}`, ...clone(input), status: 'Pending' }; this.purchases.unshift(item); return clone(item); }
  async getStaff() { return clone(this.staff); }
  async createStaffMember(input: NewStaffMember): Promise<StaffMember> { const item: StaffMember = { id: `ST-${String(this.staff.length + 1).padStart(3, '0')}`, staffNumber: `EMP-${String(this.staff.length + 1).padStart(3, '0')}`, ...clone(input), status: 'Active' }; this.staff.unshift(item); return clone(item); }

  async getFinanceSummary(): Promise<FinanceSummary> {
    const sales = this.invoices.reduce((sum, item) => sum + item.total, 0);
    const collected = this.payments.reduce((sum, item) => sum + item.amount, 0);
    const expenseTotal = this.expenses.reduce((sum, item) => sum + item.amount, 0);
    return { sales, collected, receivables: Math.max(0, sales - this.invoices.reduce((sum, item) => sum + item.paid, 0)), expenses: expenseTotal, cashBalance: collected - expenseTotal, payments: clone(this.payments) };
  }
  async getSettings() { return clone(this.settings); }
  async saveSettings(settings: Settings) { this.settings = clone(settings); return clone(this.settings); }
}

