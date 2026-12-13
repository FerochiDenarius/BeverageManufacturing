import type { DrinksIndustryService } from './industryService';
import type { CatalogSession } from './suiteSetupBridge';
import type { DashboardSummary, FinanceSummary, Settings } from '../domain/models';

const unavailable = (): never => {
  throw new Error('This transaction is unavailable until its business data connection is completed.');
};

// Only the catalog methods already supported by Business Suite touch business data.
// Other pages retain their original controls and structure, but cannot create demo records.
export function authenticatedIndustryService(
  session: CatalogSession,
  branchId: string,
  organizationName: string,
  theme: Settings['theme'],
  brandColor: string,
): DrinksIndustryService {
  const catalog = session.service(branchId);
  const empty = async <T,>(): Promise<T[]> => [];
  const dashboard = async (): Promise<DashboardSummary> => ({
    today: { sales: 0, production: 0, payments: 0, expenses: 0 },
    stockAlerts: 0, qualityPassRate: 0, activeBatches: 0,
    recentBatches: [], recentTransactions: [], dailySales: [],
  });
  const finance = async (): Promise<FinanceSummary> => ({
    sales: 0, collected: 0, receivables: 0, expenses: 0, cashBalance: 0, payments: [],
  });
  return {
    getDashboard: dashboard,
    getBusinessProfile: async () => ({ registeredName: organizationName, tradingName: organizationName,
      businessType: 'Bottled water and beverages', email: '', phone: '', mainPlant: '', tagline: '', brandColor }),
    saveBusinessProfile: unavailable,
    getBranches: async () => session.branches,
    saveBranches: unavailable,
    getSetupDraft: async () => ({}),
    saveSetupDraft: unavailable,
    getProducts: () => catalog.getProducts(),
    createProduct: data => catalog.createProduct(data),
    getRawMaterials: () => catalog.getRawMaterials(),
    getMaterialConsumptions: empty,
    createRawMaterial: data => catalog.createRawMaterial(data),
    getProductionBatches: empty,
    createProductionBatch: unavailable,
    getQualityChecks: empty,
    createQualityCheck: unavailable,
    getInventoryMovements: () => catalog.getInventoryMovements(),
    adjustInventory: data => catalog.adjustInventory(data),
    getInvoices: empty,
    createInvoice: unavailable,
    recordPayment: unavailable,
    getPayments: empty,
    getDeliveryOrders: empty,
    createDeliveryOrder: unavailable,
    updateDeliveryStatus: unavailable,
    getCustomers: empty,
    createCustomer: unavailable,
    getSuppliers: empty,
    createSupplier: unavailable,
    getExpenses: empty,
    createExpense: unavailable,
    getPurchases: empty,
    createPurchase: unavailable,
    getStaff: empty,
    createStaffMember: unavailable,
    getFinanceSummary: finance,
    getSettings: async () => ({ businessName: organizationName, currency: 'GHS', timezone: 'Africa/Accra',
      theme, brandColor, lowStockAlerts: true, qualityAlerts: true }),
    saveSettings: unavailable,
  };
}
