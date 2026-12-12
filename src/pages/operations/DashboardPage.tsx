import { useCallback } from 'react';
import { AlertTriangle, BadgeDollarSign, Boxes, Factory, FlaskConical, TrendingUp } from 'lucide-react';
import type { PageProps } from '../../domain/navigation';
import { useAsyncLoad } from '../../components/useAsyncLoad';
import { Button, DataTable, EmptyState, ErrorState, LoadingState, PageTitle, Panel, StatCard, StatusBadge } from '../../components/ui';
import { formatMoney, formatNumber } from '../../utils/format';

export function DashboardPage({ service, navigate, live }: PageProps & { live?: { alerts: {id:string;name:string;stock:number;unit:string}[]; productCount:number } }) {
  const loader = useCallback(() => service.getDashboard(), [service]);
  const { data, loading, error, reload } = useAsyncLoad(loader, [service]);
  if (loading) return <LoadingState />;
  if (error || !data) return <ErrorState message={error || 'Dashboard could not be loaded.'} onRetry={reload} />;
  const max = Math.max(...data.dailySales.map((day) => day.amount));
  return <>
    <PageTitle title="Dashboard" description="Production, sales and stock overview for your business." action={<Button onClick={() => navigate('production')}><Factory size={16} /> New Production Batch</Button>} />
    <div className="stats-grid dashboard-stats">
      <StatCard label="Today’s Sales" value={live ? "—" : formatMoney(data.today.sales)} note={live ? "Sales service pending" : "Sample total"} icon={<BadgeDollarSign size={20} />} tone="blue" />
      <StatCard label="Production Today" value={live ? "—" : `${formatNumber(data.today.production)} units`} note={live ? "Production service pending" : `${data.activeBatches} batch in progress`} icon={<Factory size={20} />} tone="green" />
      <StatCard label="Finished Stock" value={live ? `${live.productCount} product types` : "48,700 units"} note={`${data.stockAlerts} low stock alerts`} icon={<Boxes size={20} />} tone="purple" />
      <StatCard label="Quality Pass Rate" value={live ? "—" : `${data.qualityPassRate}%`} note={live ? "Quality service pending" : "Preview checks"} icon={<FlaskConical size={20} />} tone="orange" />
    </div>

    <div className="dashboard-grid">
      <Panel title="Production vs Sales" description={live ? "Sales and production data unavailable" : "Sample activity for the last seven days."}>
        {live ? <div className="bar-chart"><EmptyState title="Data unavailable" detail="Chart will populate when services are connected."/></div> : <div className="bar-chart" role="img" aria-label="Bar chart of daily sample sales"><div className="chart-y-labels"><span>5k</span><span>3.5k</span><span>2k</span><span>0</span></div><div className="chart-bars">{data.dailySales.map((day) => <div className="chart-bar-column" key={day.day}><div className="chart-bar-value">{Math.round(day.amount / 100) / 10}k</div><div className="chart-bar" style={{ height: `${Math.max(5, day.amount / max * 100)}%` }} /><span>{day.day}</span></div>)}</div></div>}
      </Panel>
      <Panel title="Stock Alerts" description="Items that may need attention." action={<Button variant="quiet" onClick={() => navigate('inventory')}>View Inventory</Button>}>
        {live ? <div className="alert-list">{live.alerts.length ? live.alerts.map(item => <div key={item.id}><span className="alert-indicator warn"><AlertTriangle size={16}/></span><span><strong>{item.name}</strong><small>{item.stock} {item.unit}</small></span><StatusBadge status={item.stock <= 0 ? "Out of Stock" : "Low Stock"}/></div>) : <EmptyState title="No stock alerts" detail="No alerts in the selected branch."/>}</div> : <div className="alert-list"><div><span className="alert-indicator warn"><AlertTriangle size={16} /></span><span><strong>PET Preforms (500ml)</strong><small>850 pcs · below reorder level</small></span><StatusBadge status="Low Stock" /></div><div><span className="alert-indicator bad"><AlertTriangle size={16} /></span><span><strong>Pineapple Drink · 500 ml</strong><small>0 bottles · out of stock</small></span><StatusBadge status="Out of Stock" /></div><div><span className="alert-indicator good"><TrendingUp size={16} /></span><span><strong>Quality checks</strong><small>{data.qualityPassRate}% passed in preview</small></span><StatusBadge status="Passed" /></div></div>}
      </Panel>
    </div>

    <div className="dashboard-grid lower-grid">
      <Panel title="Recent Production Batches" description={live ? "Production service pending" : "Most recently recorded sample batches."} action={<Button variant="quiet" onClick={() => navigate('production')}>View All</Button>}>
        <DataTable headers={['Batch', 'Product', 'Planned', 'Status']}>
          {data.recentBatches.map((batch) => <tr key={batch.id}><td><strong>{batch.batchNumber}</strong><small className="cell-sub">{batch.startDate}</small></td><td>{batch.product}</td><td>{formatNumber(batch.plannedQuantity)}</td><td><StatusBadge status={batch.status} /></td></tr>)}
        </DataTable>
      </Panel>
      <Panel title="Recent Transactions" description={live ? "Payment service pending" : "Sample payments received."} action={<Button variant="quiet" onClick={() => navigate('cashier')}>Open Cashier</Button>}>
        {data.recentTransactions.length ? <DataTable headers={['Receipt', 'Customer', 'Method', 'Amount']}>
          {data.recentTransactions.map((payment) => <tr key={payment.id}><td><strong>{payment.receiptNumber}</strong></td><td>{payment.customer}</td><td>{payment.method}</td><td>{formatMoney(payment.amount)}</td></tr>)}
        </DataTable> : <EmptyState title="No payments yet" detail={live ? "Payment data unavailable." : "Payments recorded in the cashier preview will appear here."} />}
      </Panel>
    </div>
  </>;
}
