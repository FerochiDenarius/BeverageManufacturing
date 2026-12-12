import type { Theme } from '../../components/AppShell';
import type { AppRoute, PageProps } from '../../domain/navigation';
import type { CatalogSession } from '../../services/suiteSetupBridge';
import { EntityPage, FinancePage, ReportsPage, SettingsPage } from './AdminPages';
import { InventoryPage, ProductsPage, ProductionPage, QualityPage, RawMaterialsPage } from './CatalogPages';
import { DashboardPage } from './DashboardPage';
import { CashierPage, DistributionPage, SalesPage } from './SalesPages';
import { StaffAccessPage } from './StaffAccessPage';

type LiveWorkspace = {
  catalog: ReturnType<CatalogSession['service']>;
  branches: CatalogSession['branches'];
  branchName?: string;
  organizationName?: string;
};

export function OperationalPage({ route, theme, onThemeChange, live, ...props }: PageProps & {
  route: AppRoute;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  live?: LiveWorkspace;
}) {
  const catalogProps = { service: live?.catalog ?? props.service, notify: props.notify, live: Boolean(live) };
  const moduleProps = { ...props, recordsUnavailable: Boolean(live) };

  switch (route) {
    case 'dashboard':
      return <DashboardPage {...props} live={live} />;
    case 'products':
      return <ProductsPage {...catalogProps} />;
    case 'raw-materials':
      return <RawMaterialsPage {...catalogProps} />;
    case 'inventory':
      return <InventoryPage {...catalogProps} />;
    case 'production':
      return <ProductionPage {...moduleProps} />;
    case 'quality':
      return <QualityPage {...moduleProps} />;
    case 'sales':
      return <SalesPage {...moduleProps} />;
    case 'cashier':
      return <CashierPage {...moduleProps} />;
    case 'distribution':
      return <DistributionPage {...moduleProps} />;
    case 'staff':
      if (live) return <StaffAccessPage branches={live.branches} />;
      return <EntityPage {...props} kind="staff" key={route} />;
    case 'purchasing':
    case 'customers':
    case 'suppliers':
    case 'expenses':
      return <EntityPage {...moduleProps} kind={route} key={route} />;
    case 'finance':
      return <FinancePage {...moduleProps} />;
    case 'reports':
      return <ReportsPage {...moduleProps} />;
    case 'settings':
      return <SettingsPage {...moduleProps} theme={theme} onThemeChange={onThemeChange}
        organizationName={live?.organizationName} />;
    default:
      return null;
  }
}
