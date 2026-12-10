import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, Banknote, CheckCircle2, FilePlus2, PackageCheck, Plus, Printer, Search, Truck } from 'lucide-react';
import type { DeliveryOrder, Invoice, InvoiceLine } from '../../domain/models';
import type { PageProps } from '../../domain/navigation';
import { useAsyncLoad } from '../../components/useAsyncLoad';
import { Button, DataTable, ErrorState, LoadingState, Modal, PageTitle, Panel, SelectField, StatCard, StatusBadge, TextField } from '../../components/ui';
import { formatMoney, todayIso } from '../../utils/format';

export function SalesPage({ service, navigate, notify }: PageProps) {
  const loader = useCallback(() => Promise.all([service.getProducts(), service.getCustomers(), service.getInvoices()]), [service]);
  const { data, loading, error, reload } = useAsyncLoad(loader, [service]);
  const [mode, setMode] = useState<'create' | 'list'>('create');
  const [customer, setCustomer] = useState(''); const [dueDate, setDueDate] = useState(todayIso()); const [lines, setLines] = useState<Array<{ productId: string; quantity: string }>>([{ productId: '', quantity: '1' }]); const [busy, setBusy] = useState(false);
  const items: InvoiceLine[] = useMemo(() => (lines.flatMap((line) => { const selected = data?.[0].find((product) => product.id === line.productId); const quantity = Number(line.quantity); return selected && quantity > 0 ? [{ productId: selected.id, productName: `${selected.name} · ${selected.size}`, quantity, unitPrice: selected.price }] : []; })), [lines, data]);
  const total = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const updateLine = (index: number, field: 'productId' | 'quantity', value: string) => setLines((current) => current.map((line, position) => position === index ? { ...line, [field]: value } : line));
  const submit = async (event: FormEvent, quotation = false) => {
    event.preventDefault();
    if (quotation) { notify({ tone: 'info', text: 'Quotation preview prepared. It is not an invoice and has not been saved.' }); return; }
    if (!customer || !items.length) return;
    setBusy(true);
    try { const invoice = await service.createInvoice({ customer, dueDate, items }); notify({ tone: 'info', text: `${invoice.invoiceNumber} created in preview memory.` }); reload(); navigate('cashier'); }
    catch (reason) { notify({ tone: 'error', text: reason instanceof Error ? reason.message : 'Invoice preview could not be created.' }); }
    finally { setBusy(false); }
  };
  if (loading) return <LoadingState />; if (error || !data) return <ErrorState message={error || 'Sales data could not be loaded.'} onRetry={reload} />;
  if (mode === 'list') return <>
    <PageTitle title="Sales Invoices" description="Review invoices created in this preview session." action={<Button onClick={() => setMode('create')}><Plus size={16} /> Create Invoice</Button>} />
    <Panel className="table-panel"><DataTable headers={['Invoice', 'Customer', 'Date', 'Due Date', 'Total', 'Paid', 'Status', 'Action']} emptyText="No preview invoices have been created.">{data[2].map((invoice) => <InvoiceRow key={invoice.id} invoice={invoice} onOpen={() => navigate('cashier')} />)}</DataTable></Panel>
  </>;
  return <>
    <PageTitle title="Create Sales Invoice" description="Add products and payment terms for a customer sale." action={<Button variant="secondary" onClick={() => setMode('list')}>Invoice History</Button>} />
    <form className="sales-layout" onSubmit={(event) => void submit(event)}>
      <div className="sales-main-column">
        <Panel title="Customer & Invoice Details"><div className="form-grid"><SelectField label="Customer" value={customer} onChange={setCustomer} options={['', ...data[1].map((item) => item.name)]} required /><TextField label="Invoice Date" type="date" value={todayIso()} onChange={() => undefined} disabled /><TextField label="Due Date" type="date" value={dueDate} onChange={setDueDate} required /></div></Panel>
        <Panel title="Invoice Items" action={<Button variant="secondary" onClick={() => setLines((current) => [...current, { productId: '', quantity: '1' }])}><Plus size={15} /> Add Item</Button>}>
          <div className="invoice-lines"><div className="invoice-line-head"><span>Product</span><span>Qty</span><span>Unit Price</span><span>Amount</span><span /></div>
            {lines.map((line, index) => { const product = data[0].find((item) => item.id === line.productId); const amount = product ? product.price * Number(line.quantity || 0) : 0; return <div className="invoice-line" key={index}><select aria-label={`Product line ${index + 1}`} value={line.productId} onChange={(event) => updateLine(index, 'productId', event.target.value)} required><option value="">Select product</option>{data[0].map((item) => <option value={item.id} key={item.id}>{item.name} · {item.size}</option>)}</select><input aria-label={`Quantity line ${index + 1}`} type="number" min="1" value={line.quantity} onChange={(event) => updateLine(index, 'quantity', event.target.value)} required /><span>{product ? formatMoney(product.price) : '—'}</span><strong>{formatMoney(amount)}</strong><button className="icon-button danger-icon" type="button" aria-label={`Remove line ${index + 1}`} disabled={lines.length === 1} onClick={() => setLines((current) => current.filter((_, position) => position !== index))}>×</button></div>; })}
          </div>
          <div className="invoice-total"><span>Invoice Total</span><strong>{formatMoney(total)}</strong></div>
        </Panel>
        <Panel title="Payment & Fulfilment"><div className="radio-group"><label><input type="radio" name="payment-method" defaultChecked /> Pay now</label><label><input type="radio" name="payment-method" /> Pay later</label><label><input type="checkbox" defaultChecked /> Send to cashier for payment</label></div></Panel>
      </div>
          <aside className="invoice-aside"><Panel title="Invoice Summary"><div className="summary-details"><div><span>Customer</span><strong>{customer || 'Select a customer'}</strong></div><div><span>Items</span><strong>{items.length}</strong></div><div><span>Subtotal</span><strong>{formatMoney(total)}</strong></div><div className="summary-total"><span>Total</span><strong>{formatMoney(total)}</strong></div></div><Button type="submit" disabled={busy || !customer || total <= 0} className="full-button"><FilePlus2 size={16} />{busy ? 'Creating…' : 'Save & Send to Cashier'}</Button><Button variant="secondary" className="full-button" onClick={() => { if (!customer || !items.length) { notify({ tone: 'error', text: 'Select a customer and at least one product first.' }); return; } notify({ tone: 'info', text: 'Quotation preview prepared; nothing has been saved.' }); }}>Save as Quotation</Button></Panel></aside>
    </form>
  </>;
}

export function CashierPage({ service, notify }: PageProps) {
  const loader = useCallback(() => Promise.all([service.getInvoices(), service.getPayments()]), [service]); const { data, loading, error, reload } = useAsyncLoad(loader, [service]);
  const [tab, setTab] = useState('Receive Payment'); const [invoiceNumber, setInvoiceNumber] = useState(''); const [amount, setAmount] = useState(''); const [method, setMethod] = useState<'Cash' | 'Mobile Money' | 'Bank Transfer'>('Cash'); const [lookup, setLookup] = useState(''); const [lastReceipt, setLastReceipt] = useState('');
  const invoice = data?.[0].find((item) => item.invoiceNumber === invoiceNumber);
  const submit = async (event: FormEvent) => { event.preventDefault(); try { const payment = await service.recordPayment({ invoiceNumber, amount: Number(amount), method }); setLastReceipt(payment.receiptNumber); setAmount(''); reload(); notify({ tone: 'info', text: `${payment.receiptNumber} created in preview memory.` }); } catch (reason) { notify({ tone: 'error', text: reason instanceof Error ? reason.message : 'Payment preview failed.' }); } };
  if (loading) return <LoadingState />; if (error || !data) return <ErrorState message={error || 'Cashier data could not be loaded.'} onRetry={reload} />;
  const unpaid = data[0].filter((item) => item.status !== 'Paid');
  return <>
    <PageTitle title="Cashier" description="Receive payments against open sales invoices." />
    <div className="tabs page-tabs" role="tablist" aria-label="Cashier views">{['Receive Payment', 'Payment History', 'Receipts', 'Cashier Summary'].map((item) => <button role="tab" aria-selected={tab === item} className={tab === item ? 'selected' : ''} key={item} onClick={() => setTab(item)}>{item}</button>)}</div>
    {tab === 'Receive Payment' && <div className="cashier-layout"><Panel title="Invoice Lookup" description="Choose an open invoice to review the balance."><label className="search-field"><Search size={16} /><input placeholder="Search invoice or customer" aria-label="Search invoice" value={lookup} onChange={(event) => setLookup(event.target.value)} /></label><div className="invoice-pick-list">{unpaid.filter((item) => `${item.invoiceNumber} ${item.customer}`.toLowerCase().includes(lookup.toLowerCase())).map((item) => <button type="button" className={`invoice-pick${invoiceNumber === item.invoiceNumber ? ' active' : ''}`} key={item.id} onClick={() => { setInvoiceNumber(item.invoiceNumber); setAmount(String(item.total - item.paid)); }}><span><strong>{item.invoiceNumber}</strong><small>{item.customer} · {item.date}</small></span><span><strong>{formatMoney(item.total - item.paid)}</strong><StatusBadge status={item.status} /></span></button>)}</div></Panel>
      <form onSubmit={(event) => void submit(event)}><Panel title="Payment Details" description="Payment is recorded only in the in-memory preview service."><div className="payment-invoice-summary"><span>Selected invoice</span><strong>{invoice?.invoiceNumber ?? 'Choose an invoice'}</strong><small>{invoice?.customer ?? 'Customer name will appear here'}</small></div><TextField label="Amount Received (GHS)" type="number" min="0.01" step="0.01" value={amount} onChange={setAmount} required /><SelectField label="Payment Method" value={method} onChange={(value) => setMethod(value as typeof method)} options={['Cash', 'Mobile Money', 'Bank Transfer']} /><p className="balance-line">Outstanding balance <strong>{formatMoney(invoice ? invoice.total - invoice.paid : 0)}</strong></p><Button type="submit" disabled={!invoice || !Number(amount)} className="full-button"><Banknote size={16} /> Complete Payment</Button>{lastReceipt && <p className="form-success"><CheckCircle2 size={16} /> Last preview receipt: {lastReceipt}</p>}</Panel></form>
    </div>}
    {(tab === 'Payment History' || tab === 'Receipts' || tab === 'Cashier Summary') && <Panel title={tab} description="Sample payment records for this preview session.">{tab === 'Cashier Summary' && <div className="stats-grid compact-stats"><StatCard label="Payments Received" value={formatMoney(data[1].reduce((sum, item) => sum + item.amount, 0))} icon={<Banknote size={19} />} tone="green" /><StatCard label="Transactions" value={String(data[1].length)} icon={<FilePlus2 size={19} />} /></div>}<DataTable headers={['Receipt', 'Invoice', 'Customer', 'Date', 'Method', 'Amount']} emptyText="No payments have been recorded in the preview.">{data[1].filter((payment) => tab !== 'Receipts' || !lastReceipt || payment.receiptNumber === lastReceipt).map((payment) => <tr key={payment.id}><td><strong>{payment.receiptNumber}</strong></td><td>{payment.invoiceNumber}</td><td>{payment.customer}</td><td>{payment.date}</td><td>{payment.method}</td><td>{formatMoney(payment.amount)}</td></tr>)}</DataTable><Button variant="secondary" onClick={() => notify({ tone: 'info', text: 'Printing is not connected in the browser preview.' })}><Printer size={16} /> Print Receipt</Button></Panel>}
  </>;
}

export function DistributionPage({ service, notify }: PageProps) {
  const loader = useCallback(() => Promise.all([service.getDeliveryOrders(), service.getCustomers()]), [service]); const { data, loading, error, reload } = useAsyncLoad(loader, [service]);
  const [tab, setTab] = useState('All Orders'); const [showForm, setShowForm] = useState(false); const [customer, setCustomer] = useState(''); const [destination, setDestination] = useState(''); const [dueDate, setDueDate] = useState(todayIso()); const [itemCount, setItemCount] = useState('1');
  const orders = (data?.[0] ?? []).filter((item) => tab === 'All Orders' || item.status === tab);
  const submit = async (event: FormEvent) => { event.preventDefault(); await service.createDeliveryOrder({ customer, destination, dueDate, itemCount: Number(itemCount) }); setShowForm(false); setCustomer(''); setDestination(''); reload(); notify({ tone: 'info', text: 'Delivery order created in preview memory.' }); };
  const moveStatus = async (order: DeliveryOrder, status: DeliveryOrder['status']) => { await service.updateDeliveryStatus(order.id, status); reload(); notify({ tone: 'info', text: `${order.orderNumber} status updated in preview memory.` }); };
  if (loading) return <LoadingState />; if (error || !data) return <ErrorState message={error || 'Delivery orders could not be loaded.'} onRetry={reload} />;
  return <>
    <PageTitle title="Distribution" description="Prepare and track customer delivery orders." action={<Button onClick={() => setShowForm(true)}><Plus size={16} /> New Delivery Order</Button>} />
    <div className="stats-grid compact-stats"><StatCard label="Total Orders" value={String(data[0].length)} icon={<Truck size={19} />} /><StatCard label="Preparing" value={String(data[0].filter((item) => item.status === 'Preparing').length)} icon={<PackageCheck size={19} />} tone="blue" /><StatCard label="Dispatched" value={String(data[0].filter((item) => item.status === 'Dispatched').length)} icon={<Truck size={19} />} tone="orange" /><StatCard label="Delivered Today" value={String(data[0].filter((item) => item.status === 'Delivered').length)} icon={<CheckCircle2 size={19} />} tone="green" /></div>
    <Panel className="table-panel"><div className="table-toolbar"><div className="tabs">{['All Orders', 'Preparing', 'Dispatched', 'Delivered', 'Pending'].map((item) => <button key={item} className={tab === item ? 'selected' : ''} onClick={() => setTab(item)}>{item}</button>)}</div></div><DataTable headers={['Order', 'Customer', 'Destination', 'Order Date', 'Due Date', 'Items', 'Status', 'Action']} emptyText="No delivery orders in this view.">{orders.map((order) => <tr key={order.id}><td><strong>{order.orderNumber}</strong></td><td>{order.customer}</td><td>{order.destination}</td><td>{order.orderDate}</td><td>{order.dueDate}</td><td>{order.itemCount}</td><td><StatusBadge status={order.status} /></td><td><select aria-label={`Update status for ${order.orderNumber}`} value={order.status} onChange={(event) => void moveStatus(order, event.target.value as DeliveryOrder['status'])}>{['Preparing', 'Dispatched', 'Delivered', 'Pending'].map((status) => <option key={status}>{status}</option>)}</select></td></tr>)}</DataTable></Panel>
    {showForm && <Modal title="New Delivery Order" onClose={() => setShowForm(false)} onSubmit={(event) => void submit(event)}><SelectField label="Customer" value={customer} onChange={setCustomer} options={['', ...data[1].map((item) => item.name)]} required /><TextField label="Delivery Destination" value={destination} onChange={setDestination} required /><TextField label="Due Date" type="date" value={dueDate} onChange={setDueDate} required /><TextField label="Number of Items" type="number" min="1" value={itemCount} onChange={setItemCount} required /></Modal>}
  </>;
}

function InvoiceRow({ invoice, onOpen }: { invoice: Invoice; onOpen: () => void }) { return <tr><td><strong>{invoice.invoiceNumber}</strong></td><td>{invoice.customer}</td><td>{invoice.date}</td><td>{invoice.dueDate}</td><td>{formatMoney(invoice.total)}</td><td>{formatMoney(invoice.paid)}</td><td><StatusBadge status={invoice.status} /></td><td><Button variant="quiet" onClick={onOpen}><ArrowRight size={15} /> Payment</Button></td></tr>; }
