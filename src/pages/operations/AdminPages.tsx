import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import { BadgeDollarSign, Download, FileBarChart, Plus, Save, Wallet } from 'lucide-react';
import type { Customer, Expense, NewCustomer, NewExpense, NewPurchase, NewStaffMember, NewSupplier, Purchase, Settings, StaffMember, Supplier } from '../../domain/models';
import type { PageProps } from '../../domain/navigation';
import { useAsyncLoad } from '../../components/useAsyncLoad';
import { Button, DataTable, EmptyState, ErrorState, LoadingState, Modal, PageTitle, Panel, SelectField, StatCard, StatusBadge, TextField } from '../../components/ui';
import type { Theme } from '../../components/AppShell';
import { formatMoney, formatNumber, todayIso } from '../../utils/format';

type Row = Customer | Supplier | Expense | Purchase | StaffMember;
type EntityKind = 'customers' | 'suppliers' | 'expenses' | 'purchasing' | 'staff';
type FieldSpec = { key: string; label: string; type?: string; options?: string[]; required?: boolean };
type EntitySpec = { title: string; description: string; addLabel: string; headers: string[]; fields: FieldSpec[]; columns: Array<(row: Row) => ReactNode>; load: (service: PageProps['service']) => Promise<Row[]>; create: (service: PageProps['service'], values: Record<string, string>) => Promise<unknown> };

const specs: Record<EntityKind, EntitySpec> = {
  customers: {
    title: 'Customers', description: 'Customer contacts and account balances.', addLabel: 'Add Customer', headers: ['Customer', 'Phone', 'Email', 'Location', 'Balance', 'Status'],
    fields: [{ key: 'name', label: 'Customer Name', required: true }, { key: 'phone', label: 'Phone Number', required: true }, { key: 'email', label: 'Email Address', type: 'email' }, { key: 'location', label: 'Location' }],
    columns: [(row) => <strong>{(row as Customer).name}</strong>, (row) => (row as Customer).phone, (row) => (row as Customer).email || '—', (row) => (row as Customer).location, (row) => formatMoney((row as Customer).balance), (row) => <StatusBadge status={(row as Customer).status} />],
    load: async (service) => await service.getCustomers(), create: (service, values) => service.createCustomer(values as unknown as NewCustomer),
  },
  suppliers: {
    title: 'Suppliers', description: 'Suppliers for ingredients, packaging and plant supplies.', addLabel: 'Add Supplier', headers: ['Supplier', 'Contact', 'Email', 'Supplied Items', 'Balance', 'Status'],
    fields: [{ key: 'name', label: 'Supplier Name', required: true }, { key: 'contact', label: 'Phone Number', required: true }, { key: 'email', label: 'Email Address', type: 'email' }, { key: 'materials', label: 'Materials Supplied', required: true }],
    columns: [(row) => <strong>{(row as Supplier).name}</strong>, (row) => (row as Supplier).contact, (row) => (row as Supplier).email || '—', (row) => (row as Supplier).materials, (row) => formatMoney((row as Supplier).balance), (row) => <StatusBadge status={(row as Supplier).status} />],
    load: async (service) => await service.getSuppliers(), create: (service, values) => service.createSupplier(values as unknown as NewSupplier),
  },
  expenses: {
    title: 'Expenses', description: 'Record operating and production expenses.', addLabel: 'Record Expense', headers: ['Reference', 'Description', 'Category', 'Date', 'Paid By', 'Amount', 'Status'],
    fields: [{ key: 'description', label: 'Description', required: true }, { key: 'category', label: 'Category', options: ['Utilities', 'Transport', 'Maintenance', 'Production', 'Other'], required: true }, { key: 'date', label: 'Date', type: 'date', required: true }, { key: 'amount', label: 'Amount (GHS)', type: 'number', required: true }, { key: 'paidBy', label: 'Payment Method', options: ['Cash', 'Mobile Money', 'Bank Transfer'], required: true }],
    columns: [(row) => <strong>{(row as Expense).reference}</strong>, (row) => (row as Expense).description, (row) => (row as Expense).category, (row) => (row as Expense).date, (row) => (row as Expense).paidBy, (row) => formatMoney((row as Expense).amount), (row) => <StatusBadge status={(row as Expense).status} />],
    load: async (service) => await service.getExpenses(), create: (service, values) => service.createExpense({ ...values, amount: Number(values.amount) } as unknown as NewExpense),
  },
  purchasing: {
    title: 'Purchasing', description: 'Sample purchase orders for raw materials and supplies.', addLabel: 'New Purchase', headers: ['Reference', 'Supplier', 'Material', 'Date', 'Quantity', 'Total', 'Status'],
    fields: [{ key: 'supplier', label: 'Supplier', required: true }, { key: 'material', label: 'Material', required: true }, { key: 'date', label: 'Purchase Date', type: 'date', required: true }, { key: 'quantity', label: 'Quantity', type: 'number', required: true }, { key: 'total', label: 'Total (GHS)', type: 'number', required: true }],
    columns: [(row) => <strong>{(row as Purchase).reference}</strong>, (row) => (row as Purchase).supplier, (row) => (row as Purchase).material, (row) => (row as Purchase).date, (row) => formatNumber((row as Purchase).quantity), (row) => formatMoney((row as Purchase).total), (row) => <StatusBadge status={(row as Purchase).status} />],
    load: async (service) => await service.getPurchases(), create: (service, values) => service.createPurchase({ ...values, quantity: Number(values.quantity), total: Number(values.total) } as unknown as NewPurchase),
  },
  staff: {
    title: 'Staff Management', description: 'Staff directory and assigned work areas.', addLabel: 'Add Staff Member', headers: ['Staff No.', 'Name', 'Role', 'Branch', 'Phone', 'Status'],
    fields: [{ key: 'name', label: 'Full Name', required: true }, { key: 'role', label: 'Role', options: ['Production Manager', 'Quality Control Officer', 'Stock Manager', 'Sales Cashier', 'Dispatch Officer'], required: true }, { key: 'branch', label: 'Branch', options: ['Oyarifa Plant', 'Dodowa Depot', 'All Branches'], required: true }, { key: 'phone', label: 'Phone Number', required: true }],
    columns: [(row) => <strong>{(row as StaffMember).staffNumber}</strong>, (row) => (row as StaffMember).name, (row) => (row as StaffMember).role, (row) => (row as StaffMember).branch, (row) => (row as StaffMember).phone, (row) => <StatusBadge status={(row as StaffMember).status} />],
    load: async (service) => await service.getStaff(), create: (service, values) => service.createStaffMember(values as unknown as NewStaffMember),
  },
};

export function EntityPage({ service, notify, kind, recordsUnavailable }: PageProps & { kind: EntityKind }) {
  const spec = specs[kind]; const loader = useCallback(() => spec.load(service), [service, kind]); const { data, loading, error, reload } = useAsyncLoad(loader, [service, kind]);
  const [showForm, setShowForm] = useState(false); const [values, setValues] = useState<Record<string, string>>({ date: todayIso() }); const [query, setQuery] = useState('');
  const submit = async (event: FormEvent) => { event.preventDefault(); if (recordsUnavailable) return; try { await spec.create(service, values); setShowForm(false); setValues({ date: todayIso() }); reload(); notify({ tone: 'info', text: `${spec.title.slice(0, -1)} added to preview memory.` }); } catch (reason) { notify({ tone: 'error', text: reason instanceof Error ? reason.message : 'Preview record could not be added.' }); } };
  if (loading) return <LoadingState />; if (error || !data) return <ErrorState message={error || `${spec.title} could not be loaded.`} onRetry={reload} />;
  const filtered = data.filter((row) => JSON.stringify(row).toLowerCase().includes(query.toLowerCase()));
  return <>
    <PageTitle title={spec.title} description={recordsUnavailable ? "Records are unavailable." : spec.description} action={<Button disabled={recordsUnavailable} onClick={() => setShowForm(true)}><Plus size={16} /> {spec.addLabel}</Button>} />
    <Panel className="table-panel"><div className="table-toolbar"><label className="search-field"><input placeholder={`Search ${spec.title.toLowerCase()}`} aria-label={`Search ${spec.title}`} value={query} onChange={(event) => setQuery(event.target.value)} /></label><span className="record-count">{recordsUnavailable ? "Data unavailable" : `${filtered.length} records · preview`}</span></div>
      {filtered.length ? <DataTable headers={spec.headers}>{filtered.map((row) => <tr key={row.id}>{spec.columns.map((render, index) => <td key={`${row.id}-${index}`}>{render(row)}</td>)}</tr>)}</DataTable> : <EmptyState title={recordsUnavailable ? "Data unavailable" : `No ${spec.title.toLowerCase()} found`} detail={recordsUnavailable ? "This service is not connected yet." : "Add a preview record or change the search."} />}
    </Panel>
    {showForm && <Modal title={spec.addLabel} onClose={() => setShowForm(false)} onSubmit={(event) => void submit(event)}>{spec.fields.map((field) => field.options ? <SelectField key={field.key} label={field.label} value={values[field.key] ?? field.options[0]} onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))} options={field.options} required={field.required} /> : <TextField key={field.key} label={field.label} type={field.type ?? 'text'} value={values[field.key] ?? ''} onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))} required={field.required} min={field.type === 'number' ? 0 : undefined} />)}</Modal>}
  </>;
}

export function FinancePage({ service, recordsUnavailable }: PageProps) {
  const loader = useCallback(() => recordsUnavailable ? Promise.resolve(null) : service.getFinanceSummary(), [service, recordsUnavailable]); const { data, loading, error, reload } = useAsyncLoad(loader, [service]);
  if (loading) return <LoadingState />; if (error || (!recordsUnavailable && !data)) return <ErrorState message={error || 'Financial summary could not be loaded.'} onRetry={reload} />;
  return <>
    <PageTitle title="Financial Management" description="Sales, collections, receivables and operating expenses." />
    <div className="stats-grid"><StatCard label="Sales Invoiced" value={data ? formatMoney(data.sales) : "—"} note={data ? "Sample invoice total" : undefined} icon={<BadgeDollarSign size={20} />} /><StatCard label="Payments Collected" value={data ? formatMoney(data.collected) : "—"} icon={<Wallet size={20} />} tone="green" /><StatCard label="Receivables" value={data ? formatMoney(data.receivables) : "—"} icon={<BadgeDollarSign size={20} />} tone="orange" /><StatCard label="Expenses" value={data ? formatMoney(data.expenses) : "—"} icon={<Wallet size={20} />} tone="purple" /></div>
    <div className="dashboard-grid"><Panel title="Cash Summary" description={data ? "Calculated from in-memory sample invoices, payments and expenses." : undefined}><div className="finance-total"><span>{data ? "Preview cash balance" : "Cash balance"}</span><strong>{data ? formatMoney(data.cashBalance) : "—"}</strong></div>{data && <><div className="finance-meter"><span style={{ width: `${Math.min(100, Math.max(8, data.collected / Math.max(data.sales, 1) * 100))}%` }} /></div><div className="finance-legend"><span>Collected <strong>{formatMoney(data.collected)}</strong></span><span>Outstanding <strong>{formatMoney(data.receivables)}</strong></span></div></>}</Panel>
      <Panel title="Recent Payments" description={data ? "Payments represented in this preview." : undefined}><DataTable headers={['Receipt', 'Invoice', 'Customer', 'Date', 'Amount']} emptyText={data ? 'No payments to show.' : 'Data unavailable'}>{data?.payments.slice(0, 5).map((payment) => <tr key={payment.id}><td><strong>{payment.receiptNumber}</strong></td><td>{payment.invoiceNumber}</td><td>{payment.customer}</td><td>{payment.date}</td><td>{formatMoney(payment.amount)}</td></tr>)}</DataTable></Panel></div>
  </>;
}

export function ReportsPage({ service, recordsUnavailable }: PageProps) {
  const loader = useCallback(() => recordsUnavailable ? Promise.resolve(null) : Promise.all([service.getDashboard(), service.getFinanceSummary()]), [service, recordsUnavailable]); const { data, loading, error, reload } = useAsyncLoad(loader, [service]);
  const [period, setPeriod] = useState('This week'); const [report, setReport] = useState('Sales Summary');
  if (loading) return <LoadingState />; if (error || (!recordsUnavailable && !data)) return <ErrorState message={error || 'Report preview could not be loaded.'} onRetry={reload} />;
  const dashboard = data?.[0];
  const finance = data?.[1];
  return <>
    <PageTitle title="Reports" description="Review simple sales, production and stock summaries." action={<Button variant="secondary" disabled={recordsUnavailable} onClick={() => window.print()}><Download size={16} /> Print / Save PDF</Button>} />
    <Panel className="report-controls"><SelectField label="Report" value={report} onChange={setReport} options={['Sales Summary', 'Production Summary', 'Inventory Summary', 'Expense Summary']} /><SelectField label="Period" value={period} onChange={setPeriod} options={['Today', 'This week', 'This month', 'This year']} /><div className="report-date-label">{data ? `Sample data · ${period}` : "Data unavailable"}</div></Panel>
    <div className="stats-grid compact-stats"><StatCard label={report === 'Expense Summary' ? 'Expenses' : 'Sales'} value={finance ? formatMoney(report === 'Expense Summary' ? finance.expenses : finance.sales) : '—'} icon={<FileBarChart size={19} />} /><StatCard label="Payments" value={finance ? formatMoney(finance.collected) : "—"} icon={<Wallet size={19} />} tone="green" /><StatCard label="Production Output" value={dashboard ? formatNumber(dashboard.today.production) : "—"} icon={<BadgeDollarSign size={19} />} tone="purple" /><StatCard label="Quality Pass Rate" value={dashboard ? `${dashboard.qualityPassRate}%` : "—"} icon={<FileBarChart size={19} />} tone="orange" /></div>
    <Panel title={`${report} · ${period}`} description={dashboard ? "Values use local mock data and are not official business reports." : undefined}>{dashboard ? <div className="report-bars">{dashboard.dailySales.map((item) => <div key={item.day}><span>{item.day}</span><div><i style={{ width: `${Math.max(3, item.amount / 5000 * 100)}%` }} /></div><strong>{formatMoney(item.amount)}</strong></div>)}</div> : <EmptyState title="Data unavailable" detail="Report data is not connected yet." />}</Panel>
  </>;
}

export function SettingsPage({ service, notify, theme, onThemeChange, onBrandChange, recordsUnavailable, organizationName }: PageProps & { theme: Theme; onThemeChange: (theme: Theme) => void; organizationName?: string }) {
  const loader = useCallback(() => recordsUnavailable ? Promise.resolve(null) : service.getSettings(), [service, recordsUnavailable]); const { data, loading, error, reload } = useAsyncLoad(loader, [service]); const [settings, setSettings] = useState<Settings>();
  if (loading) return <LoadingState />; if (error || (!recordsUnavailable && !data)) return <ErrorState message={error || 'Settings preview could not be loaded.'} onRetry={reload} />;
  const current = settings ?? data;
  const update = (patch: Partial<Settings>) => { if (current) setSettings({ ...current, ...patch }); };
  const save = async () => { if (!current || recordsUnavailable) return; await service.saveSettings({ ...current, theme }); notify({ tone: 'info', text: 'Settings updated in preview memory only.' }); };
  return <>
    <PageTitle title="Settings" description={recordsUnavailable ? "Theme changes apply to this desktop. Business settings are unavailable." : "Appearance and basic business preferences for this preview."} action={<Button disabled={recordsUnavailable} onClick={() => void save()}><Save size={16} /> {recordsUnavailable ? "Save Settings" : "Save Preview Settings"}</Button>} />
    <div className="settings-grid"><Panel title="Business Preferences" description="Business-wide values shown in the interface."><div className="settings-form"><TextField label="Business Name" value={current?.businessName ?? organizationName ?? ""} disabled={recordsUnavailable} onChange={(value) => update({ businessName: value })} required /><SelectField label="Currency" value={current?.currency ?? "—"} disabled={recordsUnavailable} onChange={(value) => update({ currency: value as Settings['currency'] })} options={recordsUnavailable ? ['—'] : ['GHS']} /><TextField label="Time Zone" value={current?.timezone ?? ""} disabled={recordsUnavailable} placeholder={recordsUnavailable ? "Unavailable" : undefined} onChange={(value) => update({ timezone: value })} required /></div></Panel>
      <Panel title="Appearance" description="Theme and primary brand accent."><div className="settings-form"><SelectField label="Theme" value={theme} onChange={(value) => { onThemeChange(value as Theme); update({ theme: value as Theme }); }} options={['light', 'dark']} /><label className="field"><span>Brand Colour</span><span className="brand-color-input">{current ? <><input type="color" value={current.brandColor} onChange={(event) => { update({ brandColor: event.target.value }); onBrandChange?.(event.target.value); }} />{current.brandColor.toUpperCase()}</> : "Unavailable"}</span></label></div></Panel>
      <Panel title="Notifications" description={recordsUnavailable ? "Notification preferences are unavailable." : "Choose which preview reminders appear in the workspace."}><label className="toggle-setting"><span><strong>Low stock reminders</strong><small>Show a notice for items below their reorder level.</small></span><input type="checkbox" checked={current?.lowStockAlerts ?? false} disabled={recordsUnavailable} onChange={(event) => update({ lowStockAlerts: event.target.checked })} /></label><label className="toggle-setting"><span><strong>Quality check reminders</strong><small>Show pending quality checks.</small></span><input type="checkbox" checked={current?.qualityAlerts ?? false} disabled={recordsUnavailable} onChange={(event) => update({ qualityAlerts: event.target.checked })} /></label></Panel>
      <Panel title="Connections">{recordsUnavailable ? <p>Connected to Business Suite</p> : <><div className="connection-state"><span className="connection-dot" /> Preview mode <small>Local mock service</small></div><p className="muted-caption">Database, cloud sync, device activation and account permissions will be integrated separately.</p></>}</Panel></div>
  </>;
}
