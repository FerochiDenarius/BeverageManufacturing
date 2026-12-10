import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { AppShell, type Theme } from './components/AppShell';
import { Toast } from './components/ui';
import { routeFromHash, type AppRoute, type ToastMessage } from './domain/navigation';
import { MockIndustryService } from './services/mockIndustryService';
import { BusinessProfilePage } from './pages/BusinessProfilePage';
import { DeviceActivationPage, FactoryBranchPage, FinishSetupPage, OwnerSetupPage, RolesSetupPage } from './pages/setup/SetupPages';
import { DashboardPage } from './pages/operations/DashboardPage';
import { InventoryPage, ProductsPage, ProductionPage, QualityPage, RawMaterialsPage } from './pages/operations/CatalogPages';
import { CashierPage, DistributionPage, SalesPage } from './pages/operations/SalesPages';
import { EntityPage, FinancePage, ReportsPage, SettingsPage } from './pages/operations/AdminPages';
import { sampleBusinessProfile } from './data/businessProfile';

export function App() {
  const service = useMemo(() => new MockIndustryService(), []);
  const [route, setRoute] = useState<AppRoute>(() => routeFromHash(window.location.hash));
  const [toast, setToast] = useState<ToastMessage>();
  const [brandColor, setBrandColor] = useState(sampleBusinessProfile.brandColor);
  const [theme, setTheme] = useState<Theme>(() => {
    try { return localStorage.getItem('drinks-manufacturing.theme') === 'dark' ? 'dark' : 'light'; }
    catch { return 'light'; }
  });

  useEffect(() => {
    if (!window.location.hash) window.location.hash = '#/setup/profile';
    const updateRoute = () => setRoute(routeFromHash(window.location.hash));
    window.addEventListener('hashchange', updateRoute);
    return () => window.removeEventListener('hashchange', updateRoute);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('drinks-manufacturing.theme', theme); } catch { /* Theme remains available for this session. */ }
  }, [theme]);

  const navigate = useCallback((next: AppRoute) => { window.location.hash = `#${({
    'setup-profile': '/setup/profile', 'setup-factory': '/setup/factory', 'setup-owner': '/setup/owner',
    'setup-roles': '/setup/roles', 'setup-device': '/setup/device', 'setup-finish': '/setup/finish',
    dashboard: '/dashboard', products: '/products', 'raw-materials': '/raw-materials', production: '/production',
    quality: '/quality', inventory: '/inventory', purchasing: '/purchasing', sales: '/sales', cashier: '/cashier',
    distribution: '/distribution', customers: '/customers', suppliers: '/suppliers', expenses: '/expenses',
    finance: '/finance', staff: '/staff', reports: '/reports', settings: '/settings',
  } as Record<AppRoute, string>)[next]}`; }, []);
  const notify = useCallback((message: ToastMessage) => { setToast(message); window.setTimeout(() => setToast(undefined), 4200); }, []);

  const props = { service, navigate, notify, onBrandChange: setBrandColor };
  const isSetup = route.startsWith('setup-');
  if (isSetup) {
    const setupPage = route === 'setup-profile' ? <BusinessProfilePage {...props} />
      : route === 'setup-factory' ? <FactoryBranchPage {...props} />
        : route === 'setup-owner' ? <OwnerSetupPage {...props} />
          : route === 'setup-roles' ? <RolesSetupPage {...props} />
            : route === 'setup-device' ? <DeviceActivationPage {...props} />
              : <FinishSetupPage {...props} />;
    return <div className="app-root" style={{ '--brand-color': brandColor } as CSSProperties}>{setupPage}{toast && <Toast {...toast} onClose={() => setToast(undefined)} />}</div>;
  }

  const page = route === 'dashboard' ? <DashboardPage {...props} />
    : route === 'products' ? <ProductsPage {...props} />
      : route === 'raw-materials' ? <RawMaterialsPage {...props} />
        : route === 'production' ? <ProductionPage {...props} />
          : route === 'quality' ? <QualityPage {...props} />
            : route === 'inventory' ? <InventoryPage {...props} />
              : route === 'purchasing' ? <EntityPage {...props} kind="purchasing" />
                : route === 'sales' ? <SalesPage {...props} />
                  : route === 'cashier' ? <CashierPage {...props} />
                    : route === 'distribution' ? <DistributionPage {...props} />
                      : route === 'customers' ? <EntityPage {...props} kind="customers" />
                        : route === 'suppliers' ? <EntityPage {...props} kind="suppliers" />
                          : route === 'expenses' ? <EntityPage {...props} kind="expenses" />
                            : route === 'finance' ? <FinancePage {...props} />
                              : route === 'staff' ? <EntityPage {...props} kind="staff" />
                                : route === 'reports' ? <ReportsPage {...props} />
                                  : <SettingsPage {...props} theme={theme} onThemeChange={setTheme} onBrandChange={setBrandColor} />;

  return <div className="app-root operations-root" style={{ '--brand-color': brandColor } as CSSProperties}>
    <AppShell route={route} theme={theme} onThemeChange={setTheme}>{page}</AppShell>
    {toast && <Toast {...toast} onClose={() => setToast(undefined)} />}
  </div>;
}
