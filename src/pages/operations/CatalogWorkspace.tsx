import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/ui';
import type { ToastMessage } from '../../domain/navigation';
import type { CatalogSession } from '../../services/suiteSetupBridge';
import { InventoryPage, ProductsPage, RawMaterialsPage } from './CatalogPages';

const pages = ['Dashboard', 'Products', 'Raw Materials', 'Inventory'] as const;

export function CatalogWorkspace({ session, notify, onSignOut }: {
  session: CatalogSession;
  notify: (message: ToastMessage) => void;
  onSignOut: () => void;
}) {
  const [page, setPage] = useState<(typeof pages)[number]>('Dashboard');
  const [branch, setBranch] = useState(session.branches[0].id);
  const service = useMemo(() => session.service(branch), [session, branch]);
  const [counts, setCounts] = useState<{ products: number; materials: number; movements: number }>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (page !== 'Dashboard') return;
    let active = true;
    setCounts(undefined); setError('');
    Promise.all([service.getProducts(), service.getRawMaterials(), service.getInventoryMovements()]).then(([products, materials, movements]) => {
      if (active) setCounts({ products: products.length, materials: materials.length, movements: movements.length });
    }).catch(() => { if (active) setError('Could not load branch records.'); });
    return () => { active = false; };
  }, [service, page]);
  const props = { service, notify, live: true };

  return <main className="setup-main">
    <div className="page-heading">
      <div className="heading-copy"><h1>Beverage Workspace</h1></div>
      <label className="form-field"><span>Branch</span><select value={branch} onChange={event => setBranch(event.target.value)}>
        {session.branches.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <Button variant="secondary" onClick={onSignOut}>Sign Out</Button>
    </div>
    <nav className="tabs" aria-label="Stock workspace">
      {pages.map(item => <button type="button" key={item} aria-current={page === item ? 'page' : undefined}
        className={page === item ? 'selected' : ''} onClick={() => setPage(item)}>{item}</button>)}
    </nav>
    <div key={branch} className="setup-page-content">
      {page === 'Dashboard' ? <section>
        <h2>Business Dashboard</h2>
        <p>Live records for the selected authorized branch.</p>
        {error ? <p role="alert">{error}</p> : !counts ? <p role="status">Loading dashboard…</p> :
          <div className="stats-grid dashboard-stats">
            <div className="panel"><h3>Products</h3><strong>{counts.products}</strong></div>
            <div className="panel"><h3>Raw Materials</h3><strong>{counts.materials}</strong></div>
            <div className="panel"><h3>Stock Movements</h3><strong>{counts.movements}</strong></div>
            <div className="panel"><h3>Authorized Branches</h3><strong>{session.branches.length}</strong></div>
          </div>}
        <p>Production, sales, finance and administrative modules are not connected to this workspace yet.</p>
      </section> : page === 'Products' ? <ProductsPage {...props} /> : page === 'Raw Materials'
        ? <RawMaterialsPage {...props} /> : <InventoryPage {...props} />}
    </div>
  </main>;
}
