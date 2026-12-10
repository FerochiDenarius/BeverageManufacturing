import type {
  Branch, BusinessProfile, Customer, DashboardSummary, DeliveryOrder,
  Expense, FinanceSummary, InventoryAdjustment, InventoryMovement, Invoice,
  NewBatch, NewCustomer, NewDelivery, NewExpense, NewInvoice, NewPayment,
  MaterialConsumption, NewProduct, NewPurchase, NewQualityCheck, NewRawMaterial, NewStaffMember, NewSupplier,
  Payment, Product, ProductionBatch, Purchase, QualityCheck, RawMaterial,
  Settings, SetupDraft, StaffMember, Supplier,
} from '../domain/models';

export interface DrinksIndustryService {
  getDashboard(): Promise<DashboardSummary>;
  getBusinessProfile(): Promise<BusinessProfile>;
  saveBusinessProfile(profile: BusinessProfile): Promise<BusinessProfile>;
  getBranches(): Promise<Branch[]>;
  saveBranches(branches: Branch[]): Promise<Branch[]>;
  getSetupDraft(): Promise<SetupDraft>;
  saveSetupDraft(draft: Partial<SetupDraft>): Promise<SetupDraft>;
  getProducts(): Promise<Product[]>;
  createProduct(product: NewProduct): Promise<Product>;
  getRawMaterials(): Promise<RawMaterial[]>;
  getMaterialConsumptions(): Promise<MaterialConsumption[]>;
  createRawMaterial(material: NewRawMaterial): Promise<RawMaterial>;
  getProductionBatches(): Promise<ProductionBatch[]>;
  createProductionBatch(batch: NewBatch): Promise<ProductionBatch>;
  getQualityChecks(): Promise<QualityCheck[]>;
  createQualityCheck(check: NewQualityCheck): Promise<QualityCheck>;
  getInventoryMovements(): Promise<InventoryMovement[]>;
  adjustInventory(adjustment: InventoryAdjustment): Promise<void>;
  getInvoices(): Promise<Invoice[]>;
  createInvoice(invoice: NewInvoice): Promise<Invoice>;
  recordPayment(payment: NewPayment): Promise<Payment>;
  getPayments(): Promise<Payment[]>;
  getDeliveryOrders(): Promise<DeliveryOrder[]>;
  createDeliveryOrder(delivery: NewDelivery): Promise<DeliveryOrder>;
  updateDeliveryStatus(id: string, status: DeliveryOrder['status']): Promise<DeliveryOrder>;
  getCustomers(): Promise<Customer[]>;
  createCustomer(customer: NewCustomer): Promise<Customer>;
  getSuppliers(): Promise<Supplier[]>;
  createSupplier(supplier: NewSupplier): Promise<Supplier>;
  getExpenses(): Promise<Expense[]>;
  createExpense(expense: NewExpense): Promise<Expense>;
  getPurchases(): Promise<Purchase[]>;
  createPurchase(purchase: NewPurchase): Promise<Purchase>;
  getStaff(): Promise<StaffMember[]>;
  createStaffMember(staff: NewStaffMember): Promise<StaffMember>;
  getFinanceSummary(): Promise<FinanceSummary>;
  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<Settings>;
}
