import { useCallback } from 'react';
import { AlertTriangle, Archive, BadgeDollarSign, Boxes, Factory, FlaskConical, Package, RefreshCw, TrendingUp } from 'lucide-react';
import type { PageProps } from '../../domain/navigation';
import type { CatalogSession } from '../../services/suiteSetupBridge';
import { useAsyncLoad } from '../../components/useAsyncLoad';
import { Button, DataTable, EmptyState, ErrorState, LoadingState, PageTitle, Panel, StatCard, StatusBadge } from '../../components/ui';
import { formatMoney, formatNumber } from '../../utils/format';

type DashboardCatalog = Pick<ReturnType<CatalogSession['service']>,
  'getProducts' | 'getRawMaterials' | 'getInventoryMovements'>;

async function loadInventory(catalog: DashboardCatalog) {
  const [products, materials, movements] = await Promise.all([
    catalog.getProducts(), catalog.getRawMaterials(), catalog.getInventoryMovements(),
  ]);
  const alerts = [
    ...products.filter(item => item.stock <= 0 || item.status === 'Low Stock' || item.status === 'Out of Stock')
      .map(item => ({ ...item, key: `product-${item.id}` })),
    ...materials.filter(item => item.stock <= item.reorderLevel || item.status === 'Low Stock' || item.status === 'Out of Stock')
      .map(item => ({ ...item, key: `material-${item.id}` })),
  ];
  const out = [...products, ...materials].filter(item => item.stock <= 0 || item.status === 'Out of Stock').length;
  return {
    alerts, products: products.length, materials: materials.length, movements: movements.length,
    stockStatus: [
      { label: 'Healthy stock', count: products.length + materials.length - alerts.length, color: '#16a34a' },
      { label: 'Low stock', count: alerts.length - out, color: '#d97706' },
      { label: 'Out of stock', count: out, color: '#dc2626' },
    ],
  };
}

export function DashboardPage({ service, navigate, live }: PageProps & {
  live?: { catalog: DashboardCatalog; branchName?: string; branches: CatalogSession['branches'] };
}) {
  const catalog = live?.catalog;
  const loader = useCallback(async () => catalog
    ? { inventory: await loadInventory(catalog) }
    : { preview: await service.getDashboard() }, [catalog, service]);
  const { data, loading, error, reload } = useAsyncLoad(loader, [loader]);
  if (!live && loading) return <LoadingState />;
  if (!live && (error || !data?.preview)) return <ErrorState message={error || 'Dashboard could not be loaded.'} onRetry={reload} />;
  const preview = data?.preview;
  const inventory = loading || error ? undefined : data?.inventory;
  const max = Math.max(1, ...(preview?.dailySales.map(day => day.amount) ?? []));
  return <>
    <PageTitle title="Dashboard" description={live?.branchName ? `Production, sales and stock overview · ${live.branchName}` : "Production, sales and stock overview for your business."}
      action={live ? <Button variant="secondary" onClick={reload}><RefreshCw size={16} /> Refresh</Button>
        : <Button onClick={() => navigate('production')}><Factory size={16} /> New Production Batch</Button>} />
    <div className="stats-grid dashboard-stats">
      <StatCard label="Today’s Sales" value={preview ? formatMoney(preview.today.sales) : "—"} note={live ? "Sales service pending" : "Sample total"} icon={<BadgeDollarSign size={20} />} tone="blue" />
      <StatCard label="Production Today" value={preview ? `${formatNumber(preview.today.production)} units` : "—"} note={preview ? `${preview.activeBatches} batch in progress` : "Production service pending"} icon={<Factory size={20} />} tone="green" />
      <StatCard label="Finished Stock" value={inventory ? `${inventory.products} product types` : preview ? "48,700 units" : "—"} note={inventory ? `${inventory.alerts.length} stock alerts` : preview ? `${preview.stockAlerts} low stock alerts` : "Stock data unavailable"} icon={<Boxes size={20} />} tone="purple" />
      <StatCard label="Quality Pass Rate" value={preview ? `${preview.qualityPassRate}%` : "—"} note={live ? "Quality service pending" : "Preview checks"} icon={<FlaskConical size={20} />} tone="orange" />
    </div>

    <div className="dashboard-grid">
      <Panel title="Production vs Sales" description={live ? "Sales and production data unavailable" : "Sample activity for the last seven days."}>
        {live ? <div className="bar-chart"><EmptyState title="Data unavailable" detail="Chart will populate when services are connected."/></div> : <div className="bar-chart" role="img" aria-label="Bar chart of daily sample sales"><div className="chart-y-labels"><span>5k</span><span>3.5k</span><span>2k</span><span>0</span></div><div className="chart-bars">{preview?.dailySales.map((day) => <div className="chart-bar-column" key={day.day}><div className="chart-bar-value">{Math.round(day.amount / 100) / 10}k</div><div className="chart-bar" style={{ height: `${Math.max(5, day.amount / max * 100)}%` }} /><span>{day.day}</span></div>)}</div></div>}
      </Panel>
      <Panel title="Stock Alerts" description="Items that may need attention." action={<Button variant="quiet" onClick={() => navigate('inventory')}>View Inventory</Button>}>
        {live ? <div className="alert-list">
          {inventory ? inventory.alerts.length ? inventory.alerts.map(item => {
            const outOfStock = item.stock <= 0 || item.status === 'Out of Stock';
            return <div key={item.key}>
              <span className={`alert-indicator ${outOfStock ? 'bad' : 'warn'}`}><AlertTriangle size={16} /></span>
              <span><strong>{item.name}</strong><small>{formatNumber(item.stock)} {item.unit}</small></span>
              <StatusBadge status={outOfStock ? 'Out of Stock' : 'Low Stock'} />
            </div>;
          }) : <EmptyState title="No stock alerts" detail="No alerts in the selected branch." />
            : loading ? <LoadingState label="Loading stock alerts…" />
              : <EmptyState title="Stock alerts unavailable" detail="Branch inventory could not be loaded." />}
        </div> : <div className="alert-list"><div><span className="alert-indicator warn"><AlertTriangle size={16} /></span><span><strong>PET Preforms (500ml)</strong><small>850 pcs · below reorder level</small></span><StatusBadge status="Low Stock" /></div><div><span className="alert-indicator bad"><AlertTriangle size={16} /></span><span><strong>Pineapple Drink · 500 ml</strong><small>0 bottles · out of stock</small></span><StatusBadge status="Out of Stock" /></div><div><span className="alert-indicator good"><TrendingUp size={16} /></span><span><strong>Quality checks</strong><small>{preview?.qualityPassRate}% passed in preview</small></span><StatusBadge status="Passed" /></div></div>}
      </Panel>
    </div>

    <div className="dashboard-grid lower-grid">
      <Panel title="Recent Production Batches" description={live ? "Production service pending" : "Most recently recorded sample batches."} action={<Button variant="quiet" onClick={() => navigate('production')}>View All</Button>}>
        <DataTable headers={['Batch', 'Product', 'Planned', 'Status']} emptyText={live ? 'Data unavailable' : 'No batches to show.'}>
          {preview?.recentBatches.map((batch) => <tr key={batch.id}><td><strong>{batch.batchNumber}</strong><small className="cell-sub">{batch.startDate}</small></td><td>{batch.product}</td><td>{formatNumber(batch.plannedQuantity)}</td><td><StatusBadge status={batch.status} /></td></tr>)}
        </DataTable>
      </Panel>
      <Panel title="Recent Transactions" description={live ? "Payment service pending" : "Sample payments received."} action={<Button variant="quiet" onClick={() => navigate('cashier')}>Open Cashier</Button>}>
        {preview?.recentTransactions.length ? <DataTable headers={['Receipt', 'Customer', 'Method', 'Amount']}>
          {preview.recentTransactions.map((payment) => <tr key={payment.id}><td><strong>{payment.receiptNumber}</strong></td><td>{payment.customer}</td><td>{payment.method}</td><td>{formatMoney(payment.amount)}</td></tr>)}
        </DataTable> : <EmptyState title={live ? "Data unavailable" : "No payments yet"} detail={live ? "Payment service pending." : "Payments recorded in the cashier preview will appear here."} />}
      </Panel>
    </div>
    {live && <Panel title="Inventory Status"
      description="Product and material types by stock status in the selected branch."
      action={<Button variant="quiet" onClick={() => navigate('inventory')}>View Inventory</Button>}>
      {error ? <ErrorState message="Could not load branch inventory." onRetry={reload} />
        : !inventory ? <LoadingState label="Loading branch inventory…" />
        : <>
          <div className="stats-grid compact-stats">
            <StatCard label="Products" value={String(inventory.products)} icon={<Package size={20} />} />
            <StatCard label="Raw Materials" value={String(inventory.materials)} icon={<Archive size={20} />} tone="green" />
            <StatCard label="Stock Movements" value={String(inventory.movements)} icon={<Boxes size={20} />} tone="purple" />
            <StatCard label="Authorized Branches" value={String(live.branches.length)} icon={<Factory size={20} />} />
          </div>
          {inventory.products + inventory.materials === 0
            ? <EmptyState title="No inventory records" detail="Add products or raw materials to see stock status." />
            : <div className="inventory-status-chart" role="img"
                aria-label={inventory.stockStatus.map(item => `${item.label}: ${item.count}`).join(', ')}>
              {inventory.stockStatus.map(item => <div key={item.label}>
                <div className="inventory-status-label"><span>{item.label}</span><strong>{item.count}</strong></div>
                <div className="inventory-status-track">
                  <div style={{ width: `${100 * item.count / (inventory.products + inventory.materials)}%`, background: item.color }} />
                </div>
              </div>)}
            </div>}
        </>}
    </Panel>}
  </>;
}
