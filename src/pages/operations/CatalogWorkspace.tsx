import { useMemo, useState } from 'react';
import { AppShell, type Theme } from '../../components/AppShell';
import type { AppRoute, ToastMessage } from '../../domain/navigation';
import type { CatalogSession } from '../../services/suiteSetupBridge';

import type { DrinksIndustryService } from '../../services/industryService';
import { HeadquartersOverview } from './HeadquartersOverview';
import { OperationalPage } from './OperationalPage';

const pages: AppRoute[] = ['dashboard', 'products', 'raw-materials', 'production', 'quality', 'inventory', 'purchasing', 'sales', 'cashier', 'distribution', 'customers', 'suppliers', 'expenses', 'finance', 'reports', 'staff', 'settings'];

export function CatalogWorkspace({ session, notify, onSignOut, theme, onThemeChange, organizationName }: {
  session: CatalogSession;
  organizationName?: string;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  notify: (message: ToastMessage) => void;
  onSignOut: () => void;
}) {
  const [page, setPage] = useState<AppRoute>('dashboard');
  const [branch, setBranch] = useState(session.branches[0].id);
  const service = useMemo(() => session.service(branch), [session, branch]);
  // Keep disconnected modules on the authenticated side of the service boundary.
  const layoutService = useMemo(() => {
    const unavailable = async () => { throw new Error('This operation is not connected to the backend yet.'); };
    const empty = async () => [];
    return {
      ...service,
      getProductionBatches: empty, getQualityChecks: empty, getInvoices: empty,
      getPayments: empty, getDeliveryOrders: empty, getCustomers: empty,
      getSuppliers: empty, getExpenses: empty, getPurchases: empty,
      getMaterialConsumptions: empty, getStaff: empty,
      createProductionBatch: unavailable, createQualityCheck: unavailable,
      createInvoice: unavailable, recordPayment: unavailable, createDeliveryOrder: unavailable,
      updateDeliveryStatus: unavailable, createCustomer: unavailable, createSupplier: unavailable,
      createExpense: unavailable, createPurchase: unavailable, createStaffMember: unavailable,
      getDashboard: unavailable, getFinanceSummary: unavailable, getSettings: unavailable,
      saveSettings: unavailable, getBusinessProfile: unavailable, saveBusinessProfile: unavailable,
      getBranches: async () => session.branches, saveBranches: unavailable,
      getSetupDraft: unavailable, saveSetupDraft: unavailable,
    } satisfies DrinksIndustryService;
  }, [service, session]);

  return <AppShell organizationName={organizationName} route={page} theme={theme} onThemeChange={onThemeChange}
    live={{ branches: session.branches, branch, onBranchChange: setBranch, onNavigate: setPage, onSignOut, availableRoutes: pages }}>
    <div key={branch}>
      <OperationalPage route={page} service={layoutService} navigate={setPage} notify={notify}
        theme={theme} onThemeChange={onThemeChange}
        live={{ catalog: service, branches: session.branches, organizationName,
          branchName: session.branches.find(item => item.id === branch)?.name }} />
      {page === 'dashboard' && session.headquarters && <HeadquartersOverview session={session} onBranch={setBranch} />}
    </div>
  </AppShell>;
}
