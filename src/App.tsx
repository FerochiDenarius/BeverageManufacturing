import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { AppShell, type Theme } from './components/AppShell';
import { Toast } from './components/ui';
import { routeFromHash, routePaths, type AppRoute, type ToastMessage } from './domain/navigation';
import { MockIndustryService } from './services/mockIndustryService';
import { BusinessProfilePage } from './pages/BusinessProfilePage';
import { BranchLoginPage, DeviceActivationPage, FactoryBranchPage, FinishSetupPage, OwnerLoginPage, OwnerSetupPage, RolesSetupPage } from './pages/setup/SetupPages';
import { DashboardPage } from './pages/operations/DashboardPage';
import { InventoryPage, ProductsPage, ProductionPage, QualityPage, RawMaterialsPage } from './pages/operations/CatalogPages';
import { CashierPage, DistributionPage, SalesPage } from './pages/operations/SalesPages';
import { EntityPage, FinancePage, ReportsPage, SettingsPage } from './pages/operations/AdminPages';
import { sampleBusinessProfile } from './data/businessProfile';
import { suiteSetup, type CatalogSession } from './services/suiteSetupBridge';
import { CatalogWorkspace } from './pages/operations/CatalogWorkspace';

export function App() {
  const service = useMemo(() => new MockIndustryService(), []);
  const [route, setRoute] = useState<AppRoute>(() => routeFromHash(window.location.hash));
  const inSuite = suiteSetup.isAvailable();
  const [starting, setStarting] = useState(() => inSuite);
  const [startupError, setStartupError] = useState('');
  const [startupAttempt, setStartupAttempt] = useState(0);
  const [organizationName, setOrganizationName] = useState('');
  const [catalog, setCatalog] = useState<CatalogSession>();
  const [toast, setToast] = useState<ToastMessage>();
  const [brandColor, setBrandColor] = useState(sampleBusinessProfile.brandColor);
  const [theme, setTheme] = useState<Theme>(() => {
    try { return localStorage.getItem('drinks-manufacturing.theme') === 'dark' ? 'dark' : 'light'; }
    catch { return 'light'; }
  });

  useEffect(() => {
    const updateRoute = () => setRoute(routeFromHash(window.location.hash));
    window.addEventListener('hashchange', updateRoute);
    return () => window.removeEventListener('hashchange', updateRoute);
  }, []);

  useEffect(() => {
    if (!inSuite) return;
    let active = true;
    void suiteSetup.status().then(status => {
      if (!active) return;
      setOrganizationName(status.organizationName?.trim() || '');
      const firstRoute = status.deviceScope === 'BRANCH' ? 'branch-login' : status.deviceActivated && status.ownerConfigured ? (status.setupComplete ? 'owner-login' : 'setup-finish') : status.organisationConfigured ? 'setup-owner' : 'setup-profile';
      window.location.hash = `#${routePaths[firstRoute]}`;
      setRoute(firstRoute);
    }).catch(() => {
      if (active) setStartupError('Could not read Beverage setup status from Business Suite.');
    }).finally(() => { if (active) setStarting(false); });
    return () => { active = false; };
  }, [inSuite, startupAttempt]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('drinks-manufacturing.theme', theme); } catch { /* Theme remains available for this session. */ }
  }, [theme]);

  const navigate = useCallback((next: AppRoute) => { window.location.hash = `#${routePaths[next]}`; }, []);
  const notify = useCallback((message: ToastMessage) => { setToast(message); window.setTimeout(() => setToast(undefined), 4200); }, []);

  const props = { service, navigate, notify, onBrandChange: setBrandColor };
  if (starting) return <main className="setup-main" role="status">Loading Beverage workspace…</main>;
  if (startupError) return <main className="setup-main"><p role="alert">{startupError}</p><button type="button" onClick={() => {
    setStartupError('');
    setStarting(true);
    setStartupAttempt(attempt => attempt + 1);
  }}>Retry</button></main>;
  if (catalog) return <div className="app-root operations-root" style={{ '--brand-color': brandColor } as CSSProperties}>
    <CatalogWorkspace organizationName={organizationName} session={catalog} notify={notify} theme={theme} onThemeChange={setTheme} onSignOut={() => {
      setCatalog(undefined);
      suiteSetup.clearSession();
      setStarting(true);
      void catalog.close().catch(() => undefined).then(() => suiteSetup.status()).then(status => {
        navigate(status.deviceScope === 'BRANCH' ? 'branch-login' : 'owner-login');
      }).catch(() => {
        navigate('setup-finish');
      }).finally(() => setStarting(false));
    }} />
    {toast && <Toast {...toast} onClose={() => setToast(undefined)} />}
  </div>;
  if (route === 'owner-login') return <OwnerLoginPage {...props} onOpenCatalog={setCatalog} />;
  if (route === 'branch-login') return <div className="app-root" style={{ '--brand-color': brandColor } as CSSProperties}>
    <BranchLoginPage {...props} onOpenCatalog={setCatalog} />
    {toast && <Toast {...toast} onClose={() => setToast(undefined)} />}
  </div>;
  const isSetup = route.startsWith('setup-');
  if (isSetup) {
    const setupPage = route === 'setup-profile' ? <BusinessProfilePage {...props} />
      : route === 'setup-factory' ? <FactoryBranchPage {...props} />
        : route === 'setup-owner' ? <OwnerSetupPage {...props} />
          : route === 'setup-roles' ? <RolesSetupPage {...props} />
            : route === 'setup-device' ? <DeviceActivationPage {...props} />
              : <FinishSetupPage {...props} onOpenCatalog={setCatalog} />;
    return <div className="app-root" style={{ '--brand-color': brandColor } as CSSProperties}>{setupPage}{toast && <Toast {...toast} onClose={() => setToast(undefined)} />}</div>;
  }

  if (inSuite) return <FinishSetupPage {...props} onOpenCatalog={setCatalog} />;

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
