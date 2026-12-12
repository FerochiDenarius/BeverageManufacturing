import { useEffect, useMemo, useState } from 'react';
import { StatCard } from '../../components/ui';
import { AppShell, type Theme } from '../../components/AppShell';
import { Package, Archive, Boxes, Building2 } from 'lucide-react';
import type { AppRoute, ToastMessage } from '../../domain/navigation';
import type { CatalogSession } from '../../services/suiteSetupBridge';
import { InventoryPage, ProductsPage, RawMaterialsPage } from './CatalogPages';

const pages: AppRoute[] = ['dashboard', 'products', 'raw-materials', 'inventory'];

export function CatalogWorkspace({ session, notify, onSignOut, theme, onThemeChange }: {
  session: CatalogSession;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  notify: (message: ToastMessage) => void;
  onSignOut: () => void;
}) {
  const [page, setPage] = useState<AppRoute>('dashboard');
  const [branch, setBranch] = useState(session.branches[0].id);
  const service = useMemo(() => session.service(branch), [session, branch]);
  const [counts, setCounts] = useState<{ products: number; materials: number; movements: number }>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (page !== 'dashboard') return;
    let active = true;
    setCounts(undefined); setError('');
    Promise.all([service.getProducts(), service.getRawMaterials(), service.getInventoryMovements()]).then(([products, materials, movements]) => {
      if (active) setCounts({ products: products.length, materials: materials.length, movements: movements.length });
    }).catch(() => { if (active) setError('Could not load branch records.'); });
    return () => { active = false; };
  }, [service, page]);
  const props = { service, notify, live: true };

  return <AppShell route={page} theme={theme} onThemeChange={onThemeChange} live={{ branches: session.branches, branch, onBranchChange: setBranch, onNavigate: setPage, onSignOut, availableRoutes: pages }}>
    <div key={branch}>
      {page === 'dashboard' ? <section>
        <h2>Business Dashboard</h2>
        <p>Live records for the selected authorized branch.</p>
        {error ? <p role="alert">{error}</p> : !counts ? <p role="status">Loading dashboard…</p> :
          <div className="stats-grid dashboard-stats">
            <StatCard label="Products" value={String(counts.products)} icon={<Package size={20}/>} tone="blue" />
            <StatCard label="Raw Materials" value={String(counts.materials)} icon={<Archive size={20}/>} tone="green" />
            <StatCard label="Stock Movements" value={String(counts.movements)} icon={<Boxes size={20}/>} tone="purple" />
            <StatCard label="Authorized Branches" value={String(session.branches.length)} icon={<Building2 size={20}/>} tone="blue" />
          </div>}
        <p>Production, sales, finance and administrative modules are not connected to this workspace yet.</p>
      </section> : page === 'products' ? <ProductsPage {...props} /> : page === 'raw-materials'
        ? <RawMaterialsPage {...props} /> : <InventoryPage {...props} />}
    </div>
  </AppShell>;
}
