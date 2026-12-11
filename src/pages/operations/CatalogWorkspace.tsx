import { useMemo, useState } from 'react';
import { Button } from '../../components/ui';
import type { ToastMessage } from '../../domain/navigation';
import type { CatalogSession } from '../../services/suiteSetupBridge';
import { InventoryPage, ProductsPage, RawMaterialsPage } from './CatalogPages';

const pages = ['Products', 'Raw Materials', 'Inventory'] as const;

export function CatalogWorkspace({ session, notify, onSignOut }: {
  session: CatalogSession;
  notify: (message: ToastMessage) => void;
  onSignOut: () => void;
}) {
  const [page, setPage] = useState<(typeof pages)[number]>('Products');
  const [branch, setBranch] = useState(session.branches[0].id);
  const service = useMemo(() => session.service(branch), [session, branch]);
  const props = { service, notify, live: true };

  return <main className="setup-main">
    <div className="page-heading">
      <div className="heading-copy"><h1>Stock Workspace</h1></div>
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
      {page === 'Products' ? <ProductsPage {...props} /> : page === 'Raw Materials'
        ? <RawMaterialsPage {...props} /> : <InventoryPage {...props} />}
    </div>
  </main>;
}
