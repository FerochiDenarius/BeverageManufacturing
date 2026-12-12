import { useEffect, useMemo, useState } from 'react';
import { StatCard, PageTitle, Panel, Button, DataTable, EmptyState, ErrorState, LoadingState } from '../../components/ui';
import { AppShell, type Theme } from '../../components/AppShell';
import { Package, Archive, Boxes, Building2, Factory, BadgeDollarSign, FlaskConical, RefreshCw } from 'lucide-react';
import type { AppRoute, ToastMessage } from '../../domain/navigation';
import type { CatalogSession } from '../../services/suiteSetupBridge';
import { InventoryPage, ProductsPage, RawMaterialsPage, ProductionPage, QualityPage } from './CatalogPages';

import { SalesPage, CashierPage, DistributionPage } from './SalesPages';
import { EntityPage, FinancePage, ReportsPage, SettingsPage } from './AdminPages';
import type { DrinksIndustryService } from '../../services/industryService';
import { HeadquartersOverview } from './HeadquartersOverview';
import { StaffAccessPage } from './StaffAccessPage';

const pages: AppRoute[] = ['dashboard', 'products', 'raw-materials', 'production', 'quality', 'inventory', 'purchasing', 'sales', 'cashier', 'distribution', 'customers', 'suppliers', 'expenses', 'finance', 'reports', 'staff', 'settings'];
const pendingPages: Partial<Record<AppRoute, { title: string; sections: string[] }>> = {
  production: {title:'Production',sections:['Production batches','Formulas','Material consumption','Production history']},
  quality: {title:'Quality Control',sections:['Inspections','Quality results','Approvals']},
  purchasing: {title:'Purchasing',sections:['Purchase orders','Stock receiving','Purchase history']},
  sales: {title:'Sales & Invoicing',sections:['Wholesale sales','Retail sales','Invoices','Quotations']},
  cashier: {title:'Cashier & Payments',sections:['Receive payment','Payment history','Receipts']},
  distribution: {title:'Distribution',sections:['Delivery orders','Dispatch','Delivery history']},
  customers: {title:'Customers',sections:['Customer directory','Outstanding balances','Transactions']},
  suppliers: {title:'Suppliers',sections:['Supplier directory','Purchase history','Balances']},
  expenses: {title:'Expenses',sections:['Expense records','Categories','Approvals']},
  finance: {title:'Financials',sections:['Income and expenses','Receivables','Payables']},
  reports: {title:'Reports',sections:['Sales reports','Inventory reports','Production reports','Financial reports']},
  settings: {title:'Settings',sections:['Business profile','Branding','Branch management','Cloud synchronization','Backup and recovery']},
};
function PendingPage({route}:{route:AppRoute}) {
  const config=pendingPages[route];
  if(!config)return <EmptyState title="Page unavailable" detail="This page is not ready."/>;
  return <section><PageTitle title={config.title} description="Beverage Manufacturing · workspace"/>
    <Panel title="Coming Soon" description="This module is not yet connected to live business records.">
      <div className="stats-grid">{config.sections.map(section=><Panel key={section} title={section}><p>Coming soon</p></Panel>)}</div>
    </Panel>
  </section>;
}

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
  const [counts, setCounts] = useState<{ products: number; materials: number; movements: number; stockStatus: { label: string; count: number }[]; alerts: { id: string; name: string; stock: number; unit: string }[] }>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (page !== 'dashboard') return;
    let active = true;
    setCounts(undefined); setError('');
    Promise.all([service.getProducts(), service.getRawMaterials(), service.getInventoryMovements()]).then(([products, materials, movements]) => {
      const productAlert = (item: typeof products[number]) => item.stock <= 0 || item.status === 'Low Stock' || item.status === 'Out of Stock';
      const materialAlert = (item: typeof materials[number]) => item.stock <= item.reorderLevel || item.status === 'Low Stock' || item.status === 'Out of Stock';
      const out = [...products, ...materials].filter(item => item.stock <= 0 || item.status === 'Out of Stock').length;
      const alertCount = products.filter(productAlert).length + materials.filter(materialAlert).length;
      const stockStatus = [{label:'Healthy stock', count: products.length + materials.length - alertCount}, {label:'Low stock', count: alertCount - out}, {label:'Out of stock', count: out}];
      if (active) setCounts({ stockStatus, products: products.length, materials: materials.length, movements: movements.length, alerts: [...products.filter(item => item.status === 'Low Stock' || item.status === 'Out of Stock' || item.stock <= 0), ...materials.filter(item => item.stock <= item.reorderLevel || item.status === 'Low Stock' || item.status === 'Out of Stock')].map((item, index) => ({ id: `${index}-${item.id}`, name: item.name, stock: item.stock, unit: item.unit })) });
    }).catch(() => { if (active) setError('Could not load branch records.'); });
    return () => { active = false; };
  }, [service, page, attempt]);
  const props = { service, notify, live: true };
  // Layout-only adapter: never import preview fixtures or persist unsupported writes.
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
  const layoutProps = {service:layoutService, notify, navigate:setPage};
  const layoutPage = page === 'production' ? <ProductionPage {...layoutProps}/> :
    page === 'quality' ? <QualityPage {...layoutProps}/> :
    page === 'sales' ? <SalesPage {...layoutProps}/> :
    page === 'cashier' ? <CashierPage {...layoutProps}/> :
    page === 'distribution' ? <DistributionPage {...layoutProps}/> :
    page === 'purchasing' || page === 'customers' || page === 'suppliers' || page === 'expenses' ? <EntityPage {...layoutProps} kind={page}/> : null;

  return <AppShell organizationName={organizationName} route={page} theme={theme} onThemeChange={onThemeChange} live={{ branches: session.branches, branch, onBranchChange: id => { setCounts(undefined); setError(''); setBranch(id); }, onNavigate: setPage, onSignOut, availableRoutes: pages }}>
    <div key={branch}>
      {page === 'dashboard' ? <section>
        {session.headquarters && <HeadquartersOverview session={session} onBranch={id=>{setCounts(undefined);setError('');setBranch(id);}}/>}
        <PageTitle title="Dashboard" description={`Business overview · ${session.branches.find(item => item.id === branch)?.name ?? 'Authorized branch'}`} action={<Button variant="secondary" onClick={() => setAttempt(value => value + 1)}><RefreshCw size={16}/> Refresh</Button>} />
        <div className="stats-grid dashboard-stats">
          <StatCard label="Today’s Sales" value="—" note="Sales service not connected" icon={<BadgeDollarSign size={20}/>} tone="blue"/>
          <StatCard label="Production Today" value="—" note="Production service not connected" icon={<Factory size={20}/>} tone="green"/>
          <StatCard label="Stock Alerts" value={counts && !error ? String(counts.alerts.length) : '—'} note="Products and raw materials" icon={<Boxes size={20}/>} tone="purple"/>
          <StatCard label="Quality Pass Rate" value="—" note="Quality service not connected" icon={<FlaskConical size={20}/>} tone="orange"/>
        </div>
        {error ? <ErrorState message={error} onRetry={() => setAttempt(value => value + 1)}/> : !counts ? <LoadingState label="Loading branch records…"/> :
          <div className="stats-grid dashboard-stats">
            <StatCard label="Products" value={String(counts.products)} icon={<Package size={20}/>} tone="blue"/>
            <StatCard label="Raw Materials" value={String(counts.materials)} icon={<Archive size={20}/>} tone="green"/>
            <StatCard label="Stock Movements" value={String(counts.movements)} icon={<Boxes size={20}/>} tone="purple"/>
            <StatCard label="Authorized Branches" value={String(session.branches.length)} icon={<Building2 size={20}/>} tone="blue"/>
          </div>}
        <div className="dashboard-grid">
          <Panel title="Production vs Sales"><EmptyState title="Data unavailable" detail="Production and sales services are not connected yet."/></Panel>
          <Panel title="Stock Alerts" action={<Button variant="quiet" onClick={() => setPage('inventory')}>View Inventory</Button>}>
            {counts && !error ? <DataTable headers={['Item', 'Stock', 'Unit']} emptyText="No stock alerts.">{counts.alerts.map(item => <tr key={item.id}><td>{item.name}</td><td>{item.stock}</td><td>{item.unit}</td></tr>)}</DataTable> : <p>Stock alerts unavailable.</p>}
          </Panel>
        </div>
        <Panel title="Inventory Status" description="Number of product and material types by stock status in the selected branch." action={<Button variant="quiet" onClick={() => setPage('inventory')}>View Inventory</Button>}>
          {counts && !error ? counts.products + counts.materials === 0 ? <EmptyState title="No inventory records" detail="Add products or raw materials to see stock status."/> : <div role="img" aria-label={counts.stockStatus.map(item => item.label + ': ' + item.count).join(', ')} style={{display:'grid',gap:12,padding:'12px 0'}}>
            {counts.stockStatus.map(item => <div key={item.label}><div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}><span>{item.label}</span><strong>{item.count}</strong></div><div style={{height:12,background:'rgba(128,128,128,0.18)',borderRadius:6,overflow:'hidden'}}><div style={{height:'100%',width:`${100 * item.count / (counts.products + counts.materials)}%`,background:item.label === 'Healthy stock' ? '#16a34a' : item.label === 'Low stock' ? '#d97706' : '#dc2626',borderRadius:6}}/></div></div>)}
          </div> : <p>Inventory status unavailable.</p>}
        </Panel>
        <div className="dashboard-grid lower-grid">
          <Panel title="Recent Production Batches"><EmptyState title="Data unavailable" detail="Production service is not connected yet."/></Panel>
          <Panel title="Recent Transactions"><EmptyState title="Data unavailable" detail="Payment service is not connected yet."/></Panel>
        </div>
      </section> : page === 'products' ? <ProductsPage {...props} /> : page === 'raw-materials'
        ? <RawMaterialsPage {...props} /> : page === 'staff' ? <StaffAccessPage branches={session.branches}/> : page === 'inventory' ? <InventoryPage {...props} /> : layoutPage ? <><Panel title="Interface preview — backend pending" description="This layout is available for inspection. Empty tables do not represent database totals. No records can be saved through this module yet."/><fieldset disabled style={{border:0,padding:0,margin:0,minWidth:0}}>{layoutPage}</fieldset></> : <PendingPage route={page} />}
    </div>
  </AppShell>;
}
