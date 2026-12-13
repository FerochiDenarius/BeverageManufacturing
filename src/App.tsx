import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { AppShell, type Theme } from './components/AppShell';
import { Toast } from './components/ui';
import { routeFromHash, routePaths, type AppRoute, type ToastMessage } from './domain/navigation';
import { MockIndustryService } from './services/mockIndustryService';
import type { DrinksIndustryService } from './services/industryService';
import { authenticatedIndustryService } from './services/authenticatedIndustryService';
import { BusinessProfilePage } from './pages/BusinessProfilePage';
import { BranchLoginPage, DeviceActivationPage, FactoryBranchPage, FinishSetupPage, OwnerLoginPage, OwnerSetupPage, RolesSetupPage } from './pages/setup/SetupPages';
import { DashboardPage } from './pages/operations/DashboardPage';
import { InventoryPage, ProductsPage, ProductionPage, QualityPage, RawMaterialsPage } from './pages/operations/CatalogPages';
import { CashierPage, DistributionPage, SalesPage } from './pages/operations/SalesPages';
import { EntityPage, FinancePage, ReportsPage, SettingsPage } from './pages/operations/AdminPages';
import { sampleBusinessProfile } from './data/businessProfile';
import { suiteSetup, type CatalogSession, type SetupStatus } from './services/suiteSetupBridge';

const setupService = { getSetupDraft: async () => ({}) } as DrinksIndustryService;

function suiteEntryRoute(status: SetupStatus, staffRequested: boolean): AppRoute {
  if (status.deviceScope === 'BRANCH' || (staffRequested && status.organisationConfigured && status.ownerConfigured)) {
    return 'branch-login';
  }
  if (status.deviceActivated && status.ownerConfigured) {
    return status.setupComplete ? 'owner-login' : 'setup-finish';
  }
  return status.organisationConfigured ? 'setup-owner' : 'setup-profile';
}

export function App() {
  const inSuite = suiteSetup.isAvailable();
  const previewService = useMemo(() => inSuite ? undefined : new MockIndustryService(), [inSuite]);
  const [route, setRoute] = useState<AppRoute>(() => routeFromHash(window.location.hash));
  const [starting, setStarting] = useState(() => inSuite);
  const [startupError, setStartupError] = useState('');
  const [startupAttempt, setStartupAttempt] = useState(0);
  const [organizationName, setOrganizationName] = useState('');
  const [catalog, setCatalog] = useState<CatalogSession>();
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [loginKind, setLoginKind] = useState<'owner' | 'staff'>('owner');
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
      const staffRequested = new URLSearchParams(window.location.search).get('beverageLogin') === 'staff';
      const firstRoute = suiteEntryRoute(status, staffRequested);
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

  const openCatalog = useCallback((session: CatalogSession, kind: 'owner' | 'staff') => {
    setCatalog(session);
    setSelectedBranchId(session.branches[0]?.id || '');
    setLoginKind(kind);
    navigate('dashboard');
  }, [navigate]);
  const branchId = selectedBranchId || catalog?.branches[0]?.id || '';
  const service = useMemo(() => catalog && branchId
    ? authenticatedIndustryService(catalog, branchId, organizationName, theme, brandColor)
    : previewService || setupService,
  [catalog, branchId, organizationName, theme, brandColor, previewService]);

  const props = { service, navigate, notify, onBrandChange: setBrandColor };
  if (starting) return <main className="setup-main" role="status">Loading Beverage workspace…</main>;
  if (startupError) return <main className="setup-main"><p role="alert">{startupError}</p><button type="button" onClick={() => {
    setStartupError('');
    setStarting(true);
    setStartupAttempt(attempt => attempt + 1);
  }}>Retry</button></main>;
  if (inSuite && !catalog && route === 'owner-login') return <OwnerLoginPage {...props} onOpenCatalog={session => openCatalog(session, 'owner')} />;
  if (inSuite && !catalog && route === 'branch-login') return <div className="app-root" style={{ '--brand-color': brandColor } as CSSProperties}>
    <BranchLoginPage {...props} onOpenCatalog={session => openCatalog(session, 'staff')} />
    {toast && <Toast {...toast} onClose={() => setToast(undefined)} />}
  </div>;
  const isSetup = route.startsWith('setup-');
  if (isSetup && !catalog) {
    const setupPage = route === 'setup-profile' ? <BusinessProfilePage {...props} />
      : route === 'setup-factory' ? <FactoryBranchPage {...props} />
        : route === 'setup-owner' ? <OwnerSetupPage {...props} />
          : route === 'setup-roles' ? <RolesSetupPage {...props} />
            : route === 'setup-device' ? <DeviceActivationPage {...props} />
              : <FinishSetupPage {...props} onOpenCatalog={session => openCatalog(session, 'owner')} />;
    return <div className="app-root" style={{ '--brand-color': brandColor } as CSSProperties}>{setupPage}{toast && <Toast {...toast} onClose={() => setToast(undefined)} />}</div>;
  }

  if (inSuite && !catalog) return <FinishSetupPage {...props} onOpenCatalog={session => openCatalog(session, 'owner')} />;

  const activeRoute = isSetup || route === 'owner-login' || route === 'branch-login' ? 'dashboard' : route;
  const operationalProps = { ...props, recordsUnavailable: inSuite };
  const page = activeRoute === 'dashboard' ? <DashboardPage {...operationalProps} />
    : activeRoute === 'products' ? <ProductsPage {...operationalProps} />
      : activeRoute === 'raw-materials' ? <RawMaterialsPage {...operationalProps} />
        : activeRoute === 'production' ? <ProductionPage {...operationalProps} />
          : activeRoute === 'quality' ? <QualityPage {...operationalProps} />
            : activeRoute === 'inventory' ? <InventoryPage {...operationalProps} />
              : activeRoute === 'purchasing' ? <EntityPage {...operationalProps} kind="purchasing" />
                : activeRoute === 'sales' ? <SalesPage {...operationalProps} />
                  : activeRoute === 'cashier' ? <CashierPage {...operationalProps} />
                    : activeRoute === 'distribution' ? <DistributionPage {...operationalProps} />
                      : activeRoute === 'customers' ? <EntityPage {...operationalProps} kind="customers" />
                        : activeRoute === 'suppliers' ? <EntityPage {...operationalProps} kind="suppliers" />
                          : activeRoute === 'expenses' ? <EntityPage {...operationalProps} kind="expenses" />
                            : activeRoute === 'finance' ? <FinancePage {...operationalProps} />
                              : activeRoute === 'staff' ? <EntityPage {...operationalProps} kind="staff" />
                                : activeRoute === 'reports' ? <ReportsPage {...operationalProps} />
                                  : <SettingsPage {...operationalProps} theme={theme} onThemeChange={setTheme} onBrandChange={setBrandColor} />;

  const signOut = () => {
    if (!catalog) return;
    const session = catalog;
    setCatalog(undefined);
    setSelectedBranchId('');
    suiteSetup.clearSession();
    setStarting(true);
    void session.close().catch(() => undefined).then(() => suiteSetup.status()).then(status => {
      navigate(status.deviceScope === 'BRANCH' || loginKind === 'staff' ? 'branch-login' : 'owner-login');
    }).catch(() => navigate(loginKind === 'staff' ? 'branch-login' : 'owner-login'))
      .finally(() => setStarting(false));
  };

  return <div className="app-root operations-root" style={{ '--brand-color': brandColor } as CSSProperties}>
    <AppShell route={activeRoute} theme={theme} onThemeChange={setTheme}
      branches={catalog?.branches} selectedBranchId={branchId} onBranchChange={setSelectedBranchId}
      organizationName={organizationName} onSignOut={inSuite ? signOut : undefined}>
      {page}
    </AppShell>
    {toast && <Toast {...toast} onClose={() => setToast(undefined)} />}
  </div>;
}
