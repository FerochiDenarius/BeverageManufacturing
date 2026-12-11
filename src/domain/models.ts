export type IndustryIdentity = {
  id: 'BEVERAGE_WATER_MANUFACTURING';
  packageName: 'drinks-manufacturing';
  displayName: 'Drinks & Water Manufacturing';
};

export type RecordStatus = 'In Stock' | 'Low Stock' | 'Out of Stock' | 'In Production' | 'Completed' | 'On Hold' | 'Passed' | 'Failed' | 'Pending' | 'Paid' | 'Part Paid' | 'Unpaid' | 'Preparing' | 'Dispatched' | 'Delivered' | 'Active' | 'Inactive';

export type BusinessProfile = {
  registeredName: string;
  tradingName: string;
  businessType: string;
  email: string;
  phone: string;
  mainPlant: string;
  tagline: string;
  brandColor: string;
};

export type Branch = { id: string; name: string; location: string; code: string; status: 'Active' | 'Inactive' };
export type ProductionLine = { id: string; name: string; productType: string; status: 'Active' | 'Inactive' };
export type PackagingUnit = { id: string; type: string; unit: string; description: string };

export type Product = {
  id: string;
  sku: string;
  name: string;
  category: 'Water' | 'Drink' | 'Packaging';
  size: string;
  unit: string;
  price: number;
  stock: number;
  status: RecordStatus;
};

export type RawMaterial = {
  id: string;
  code: string;
  name: string;
  category: 'Ingredient' | 'Packaging' | 'Process';
  unit: string;
  stock: number;
  reorderLevel: number;
  supplier: string;
  status: RecordStatus;
};

export type ProductionBatch = {
  id: string;
  batchNumber: string;
  product: string;
  plannedQuantity: number;
  producedQuantity: number;
  startDate: string;
  shift: string;
  status: 'In Production' | 'Completed' | 'On Hold';
};

export type QualityCheck = {
  id: string;
  batchNumber: string;
  product: string;
  testType: string;
  testedBy: string;
  testDate: string;
  status: 'Passed' | 'Failed' | 'Pending';
};

export type InvoiceLine = { productId: string; productName: string; quantity: number; unitPrice: number };
export type Invoice = {
  id: string;
  invoiceNumber: string;
  customer: string;
  date: string;
  dueDate: string;
  items: InvoiceLine[];
  total: number;
  paid: number;
  status: 'Paid' | 'Part Paid' | 'Unpaid';
};

export type DeliveryOrder = {
  id: string;
  orderNumber: string;
  customer: string;
  destination: string;
  orderDate: string;
  dueDate: string;
  itemCount: number;
  status: 'Preparing' | 'Dispatched' | 'Delivered' | 'Pending';
};

export type Customer = { id: string; name: string; phone: string; email: string; location: string; balance: number; status: 'Active' | 'Inactive' };
export type Supplier = { id: string; name: string; contact: string; email: string; materials: string; balance: number; status: 'Active' | 'Inactive' };
export type Expense = { id: string; reference: string; description: string; category: string; date: string; amount: number; paidBy: string; status: 'Paid' | 'Pending' };
export type StaffMember = { id: string; name: string; staffNumber: string; role: string; branch: string; phone: string; status: 'Active' | 'Inactive' };
export type Purchase = { id: string; reference: string; supplier: string; material: string; date: string; quantity: number; total: number; status: 'Received' | 'Pending' };
export type Payment = { id: string; receiptNumber: string; invoiceNumber: string; customer: string; date: string; method: 'Cash' | 'Mobile Money' | 'Bank Transfer'; amount: number };
export type SetupDraft = { profile?: BusinessProfile; branches?: Branch[]; ownerName?: string; ownerEmail?: string; roles?: string[] };
export type InventoryMovement = { id: string; date: string; item: string; type: 'Production' | 'Sale' | 'Adjustment' | 'Purchase'; quantity: number; reference: string; branch: string };
export type MaterialConsumption = { id: string; date: string; batchNumber: string; product: string; material: string; quantity: number; unit: string };
export type InventoryAdjustment = { requestId?: string; itemId: string; quantity: number; reason: string; itemType: 'product' | 'material' };
export type NewPayment = { invoiceNumber: string; amount: number; method: Payment['method'] };
export type NewQualityCheck = Pick<QualityCheck, 'batchNumber' | 'product' | 'testType' | 'testedBy' | 'testDate'>;

export type DashboardSummary = {
  today: { sales: number; production: number; payments: number; expenses: number };
  stockAlerts: number;
  qualityPassRate: number;
  activeBatches: number;
  recentBatches: ProductionBatch[];
  recentTransactions: Payment[];
  dailySales: Array<{ day: string; amount: number }>;
};

export type FinanceSummary = { sales: number; collected: number; receivables: number; expenses: number; cashBalance: number; payments: Payment[] };
export type Settings = { businessName: string; currency: 'GHS'; timezone: string; theme: 'light' | 'dark'; brandColor: string; lowStockAlerts: boolean; qualityAlerts: boolean };

export type NewProduct = Pick<Product, 'name' | 'category' | 'size' | 'unit' | 'price'>;
export type NewRawMaterial = Pick<RawMaterial, 'name' | 'category' | 'unit' | 'stock' | 'reorderLevel' | 'supplier'>;
export type NewBatch = Pick<ProductionBatch, 'product' | 'plannedQuantity' | 'startDate' | 'shift'> & { materialUse?: Record<string, number> };
export type NewInvoice = Pick<Invoice, 'customer' | 'dueDate' | 'items'>;
export type NewCustomer = Pick<Customer, 'name' | 'phone' | 'email' | 'location'>;
export type NewSupplier = Pick<Supplier, 'name' | 'contact' | 'email' | 'materials'>;
export type NewExpense = Pick<Expense, 'description' | 'category' | 'date' | 'amount' | 'paidBy'>;
export type NewDelivery = Pick<DeliveryOrder, 'customer' | 'destination' | 'dueDate' | 'itemCount'>;
export type NewPurchase = Pick<Purchase, 'supplier' | 'material' | 'date' | 'quantity' | 'total'>;
export type NewStaffMember = Pick<StaffMember, 'name' | 'role' | 'branch' | 'phone'>;
