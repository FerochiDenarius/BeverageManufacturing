import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Boxes, Check, Factory, FlaskConical, Plus, Search, Wrench } from 'lucide-react';
import type { InventoryMovement, Product, RawMaterial } from '../../domain/models';
import type { PageProps } from '../../domain/navigation';
import type { DrinksIndustryService } from '../../services/industryService';
import { useAsyncLoad } from '../../components/useAsyncLoad';
import { Button, DataTable, EmptyState, ErrorState, LoadingState, Modal, PageTitle, Panel, SelectField, StatCard, StatusBadge, TextField } from '../../components/ui';
import { formatMoney, formatNumber, todayIso } from '../../utils/format';

type CatalogPageProps<K extends keyof DrinksIndustryService> = Pick<PageProps, 'notify'> & {
  service: Pick<DrinksIndustryService, K>;
  live?: boolean;
};

export function ProductsPage({ service, notify, live = false }: CatalogPageProps<'getProducts' | 'createProduct'>) {
  const loader = useCallback(() => service.getProducts(), [service]);
  const { data, loading, error, reload } = useAsyncLoad(loader, [service]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All products');
  const [stockFilter, setStockFilter] = useState('All stock');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(''); const [type, setType] = useState<Product['category']>('Water'); const [size, setSize] = useState(''); const [unit, setUnit] = useState('Bottle'); const [price, setPrice] = useState('');
  const rows = useMemo(() => (data ?? []).filter((item) => `${item.sku} ${item.name} ${item.size}`.toLowerCase().includes(query.trim().toLowerCase()) && (category === 'All products' || item.category === category) && (stockFilter === 'All stock' || (stockFilter === 'Out of Stock' ? item.stock <= 0 || item.status === 'Out of Stock' : item.stock > 0 && item.status === stockFilter))), [data, query, category, stockFilter]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim() || !size.trim() || !price.trim() || !Number.isFinite(Number(price)) || Number(price) < 0) {
      notify({ tone: 'error', text: 'Enter a product name, pack size and valid non-negative price.' }); return;
    }
    setSaving(true);
    try {
      await service.createProduct({ name: name.trim(), category: type, size: size.trim(), unit, price: Number(price) });
      setShowForm(false); setName(''); setSize(''); setPrice(''); reload();
      notify({ tone: 'success', text: live ? 'Product saved.' : 'Product added to preview memory.' });
    } catch (reason) { notify({ tone: 'error', text: reason instanceof Error ? reason.message : 'Could not add product.' }); }
    finally { setSaving(false); }
  };
  if (loading) return <LoadingState label={live ? 'Loading products…' : undefined} />; if (error || !data) return <ErrorState message={error || 'Products could not be loaded.'} onRetry={reload} />;
  return <>
    <PageTitle title="Products" description="Finished products, pack sizes and selling prices." action={<Button onClick={() => setShowForm(true)}><Plus size={16} /> Add Product</Button>} />
    <div className="stats-grid compact-stats"><StatCard label="Total Products" value={String(data.length)} icon={<Boxes size={19} />} /><StatCard label="Products in Stock" value={String(data.filter(item => item.stock > 0).length)} icon={<Check size={19} />} tone="green" /><StatCard label="Stock Alerts" value={String(data.filter((item) => item.stock <= 0 || item.status === 'Low Stock' || item.status === 'Out of Stock').length)} icon={<AlertTriangle size={19} />} tone="orange" /><StatCard label="Product Groups" value={String(new Set(data.map(item => item.category)).size)} icon={<Factory size={19} />} tone="purple" /></div>
    <Panel className="table-panel">
      <div className="table-toolbar"><div className="tabs" role="tablist" aria-label="Filter products">{['All products', 'Water', 'Drink', 'Packaging'].map((item) => <button key={item} role="tab" aria-selected={category === item} className={category === item ? 'selected' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div><label className="search-field"><Search size={16} /><input aria-label="Search products" placeholder="Search by name or code" value={query} onChange={(event) => setQuery(event.target.value)} /></label><label className="field"><span>Stock status</span><select value={stockFilter} onChange={event => setStockFilter(event.target.value)}>{['All stock', 'In Stock', 'Low Stock', 'Out of Stock'].map(status => <option key={status}>{status}</option>)}</select></label><Button variant="secondary" onClick={reload}>Refresh</Button></div>
      {rows.length ? <DataTable headers={['Product Code', 'Product', 'Category', 'Pack Size', 'Unit Price', 'Stock', 'Status', ...(!live ? ['Action'] : [])]}>
        {rows.map((item) => <tr key={item.id}><td><strong>{item.sku}</strong></td><td><strong>{item.name}</strong></td><td>{item.category}</td><td>{item.size}</td><td>{formatMoney(item.price)}</td><td>{formatNumber(item.stock)} {item.unit}</td><td><StatusBadge status={item.status} /></td>{!live && <td><Button variant="quiet" onClick={() => notify({ tone: 'info', text: `${item.name} is sample data; editing will be added during review.` })}>View</Button></td>}</tr>)}
      </DataTable> : <EmptyState title={data.length ? "No products match" : "No products yet"} detail={data.length ? "Change the search or filters." : "Add your first product to begin."} />}
    </Panel>
    {showForm && <Modal title="Add Product" onClose={() => { if (!saving) setShowForm(false); }} onSubmit={(event) => void submit(event)} busy={saving} preview={!live}>
      <TextField label="Product Name" value={name} onChange={setName} required />
      <SelectField label="Category" value={type} onChange={(value) => setType(value as Product['category'])} options={['Water', 'Drink', 'Packaging']} required />
      <TextField label="Pack Size" value={size} onChange={setSize} placeholder="e.g. 500 ml" required />
      <SelectField label="Selling Unit" value={unit} onChange={setUnit} options={['Bottle', 'Bag', 'Crate', 'Carton']} required />
      <TextField label="Unit Price (GHS)" type="number" min="0" step="0.01" value={price} onChange={setPrice} required />
    </Modal>}
  </>;
}

type RawMaterialsProps = CatalogPageProps<'getRawMaterials' | 'createRawMaterial'> & {
  service: Partial<Pick<DrinksIndustryService, 'getSuppliers' | 'getMaterialConsumptions'>>;
};

export function RawMaterialsPage({ service, notify, live = false }: RawMaterialsProps) {
  const loader = useCallback(() => Promise.all([service.getRawMaterials(), service.getSuppliers?.(), service.getMaterialConsumptions?.()]), [service]);
  const { data, loading, error, reload } = useAsyncLoad(loader, [service]);
  const [tab, setTab] = useState('Raw Materials'); const [showForm, setShowForm] = useState(false);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All categories');
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(''); const [category, setCategory] = useState<RawMaterial['category']>('Ingredient'); const [unit, setUnit] = useState('kg'); const [stock, setStock] = useState(''); const [reorder, setReorder] = useState(''); const [supplier, setSupplier] = useState('');
  const materials = data?.[0] ?? [];
  const needsReorder = (item: RawMaterial) => item.stock <= item.reorderLevel || item.status === 'Low Stock' || item.status === 'Out of Stock';
  const items = materials.filter(item => (tab !== 'Reorder Levels' || needsReorder(item)) && (categoryFilter === 'All categories' || item.category === categoryFilter) && `${item.code} ${item.name} ${item.supplier}`.toLowerCase().includes(query.trim().toLowerCase()));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim() || !unit.trim() || !supplier.trim() || [stock, reorder].some(value => !value.trim() || !Number.isFinite(Number(value)) || Number(value) < 0)) {
      notify({ tone: 'error', text: 'Enter material details and valid non-negative quantities.' }); return;
    }
    setSaving(true);
    try {
      await service.createRawMaterial({ name: name.trim(), category, unit: unit.trim(), stock: Number(stock), reorderLevel: Number(reorder), supplier: supplier.trim() });
      setShowForm(false); setName(''); setStock(''); setReorder(''); setSupplier(''); reload();
      notify({ tone: 'success', text: live ? 'Raw material saved.' : 'Raw material added to preview memory.' });
    } catch (reason) { notify({ tone: 'error', text: reason instanceof Error ? reason.message : 'Could not add raw material.' }); }
    finally { setSaving(false); }
  };
  if (loading) return <LoadingState label={live ? 'Loading raw materials…' : undefined} />; if (error || !data) return <ErrorState message={error || 'Raw materials could not be loaded.'} onRetry={reload} />;
  return <>
    <PageTitle title="Raw Materials" description="Ingredients and packaging used in production." action={<Button onClick={() => setShowForm(true)}><Plus size={16} /> Add Material</Button>} />
    <div className="stats-grid compact-stats"><StatCard label="Material Types" value={String(materials.length)} icon={<Boxes size={19} />} /><StatCard label="Materials in Stock" value={String(materials.filter(item => item.stock > 0).length)} icon={<Check size={19} />} tone="green" /><StatCard label="Reorder Alerts" value={String(materials.filter(needsReorder).length)} icon={<AlertTriangle size={19} />} tone="orange" /><StatCard label="Out of Stock" value={String(materials.filter(item => item.stock <= 0 || item.status === 'Out of Stock').length)} icon={<Factory size={19} />} tone="purple" /></div>
    <Panel className="table-panel"><div className="table-toolbar"><div className="tabs" role="tablist" aria-label="Raw materials views">{['Raw Materials', 'Suppliers', 'Consumption', 'Reorder Levels'].map((item) => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? 'selected' : ''} onClick={() => setTab(item)}>{item}</button>)}</div>{(tab === 'Raw Materials' || tab === 'Reorder Levels') && <><label className="search-field"><Search size={16}/><input aria-label="Search materials" placeholder="Search name, code or supplier" value={query} onChange={event => setQuery(event.target.value)}/></label><label className="field"><span>Category</span><select value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}>{['All categories', 'Ingredient', 'Packaging', 'Process'].map(value => <option key={value}>{value}</option>)}</select></label></>}<Button variant="secondary" onClick={reload}>Refresh</Button></div>
      {tab === 'Suppliers' && !data[1] ? <EmptyState title="Supplier service unavailable" detail="Supplier records are not connected to this workspace yet."/> : tab === 'Consumption' && !data[2] ? <EmptyState title="Consumption service unavailable" detail="Production consumption records are not connected yet."/> : tab === 'Suppliers' ? <DataTable headers={['Supplier', 'Contact', 'Email', 'Supplied Items', 'Status']} emptyText="No suppliers are available.">{data[1]?.map((item) => <tr key={item.id}><td><strong>{item.name}</strong></td><td>{item.contact}</td><td>{item.email || '—'}</td><td>{item.materials}</td><td><StatusBadge status={item.status} /></td></tr>)}</DataTable>
        : tab === 'Consumption' ? <DataTable headers={['Date', 'Batch', 'Product', 'Raw Material', 'Quantity']} emptyText="No material consumption records are available.">{data[2]?.map((item) => <tr key={item.id}><td>{item.date}</td><td><strong>{item.batchNumber}</strong></td><td>{item.product}</td><td>{item.material}</td><td>{formatNumber(item.quantity)} {item.unit}</td></tr>)}</DataTable>
          : <DataTable headers={['Code', 'Material', 'Category', 'Unit', 'In Stock', 'Reorder Level', 'Supplier', 'Status']} emptyText={query.trim() || categoryFilter !== 'All categories' ? 'No materials match the filters.' : tab === 'Reorder Levels' ? 'No materials require reorder.' : 'No materials are available.'}>{items.map((item) => <tr key={item.id}><td><strong>{item.code}</strong></td><td><strong>{item.name}</strong></td><td>{item.category}</td><td>{item.unit}</td><td>{formatNumber(item.stock)}</td><td>{formatNumber(item.reorderLevel)}</td><td>{item.supplier}</td><td><StatusBadge status={item.status} /></td></tr>)}</DataTable>}
    </Panel>
    {showForm && <Modal title="Add Raw Material" onClose={() => { if (!saving) setShowForm(false); }} onSubmit={(event) => void submit(event)} busy={saving} preview={!live}><TextField label="Material Name" value={name} onChange={setName} required /><SelectField label="Category" value={category} onChange={(value) => setCategory(value as RawMaterial['category'])} options={['Ingredient', 'Packaging', 'Process']} /><TextField label="Unit" value={unit} onChange={setUnit} required /><TextField label="Opening Quantity" type="number" min="0" step="any" value={stock} onChange={setStock} required /><TextField label="Reorder Level" type="number" min="0" step="any" value={reorder} onChange={setReorder} required /><TextField label="Supplier" value={supplier} onChange={setSupplier} required /></Modal>}
  </>;
}

export function ProductionPage({ service, notify, recordsUnavailable }: PageProps) {
  const loader = useCallback(() => Promise.all([
    service.getProductionBatches(),
    recordsUnavailable ? [] : service.getProducts(),
    recordsUnavailable ? [] : service.getRawMaterials(),
  ]), [service, recordsUnavailable]);
  const { data, loading, error, reload } = useAsyncLoad(loader, [loader]);
  const [creating, setCreating] = useState(false); const [product, setProduct] = useState(''); const [quantity, setQuantity] = useState(''); const [date, setDate] = useState(todayIso()); const [shift, setShift] = useState('Morning'); const [statusFilter, setStatusFilter] = useState('All batches');
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [materialUse, setMaterialUse] = useState<Record<string, string>>({});
  const rows = (data?.[0] ?? []).filter((batch) => (statusFilter === 'All batches' || batch.status === statusFilter) && `${batch.batchNumber} ${batch.product} ${batch.shift}`.toLowerCase().includes(query.trim().toLowerCase()));
  const submit = async (event: FormEvent) => { event.preventDefault(); if (recordsUnavailable || saving) return;
    if (!data || !data[1].some(item => `${item.name} · ${item.size}` === product) || !Number.isSafeInteger(Number(quantity)) || Number(quantity) <= 0 || !date || Object.entries(materialUse).some(([id, value]) => { const material = data[2].find(item => item.id === id); return !material || !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > material.stock; })) { notify({ tone: 'error', text: 'Check product, planned output, date and available material quantities.' }); return; }
    setSaving(true); try { await service.createProductionBatch({ product, plannedQuantity: Number(quantity), startDate: date, shift, materialUse: Object.fromEntries(Object.entries(materialUse).filter(([, value]) => Number(value) > 0).map(([id, value]) => [id, Number(value)])) }); setCreating(false); setProduct(''); setQuantity(''); setMaterialUse({}); reload(); notify({ tone: 'info', text: 'Production batch and material usage recorded in preview memory.' }); } catch (reason) { notify({ tone: 'error', text: reason instanceof Error ? reason.message : 'Could not create the preview batch.' }); } finally { setSaving(false); } };
  if (loading) return <LoadingState />; if (error || !data) return <ErrorState message={error || 'Production data could not be loaded.'} onRetry={reload} />;
  if (creating) return <>
    <PageTitle title="Create Production Batch" description="Plan a new manufacturing batch." action={<Button variant="secondary" disabled={saving} onClick={() => setCreating(false)}>Back to Production</Button>} />
    <form className="batch-form" onSubmit={(event) => void submit(event)}>
      <Panel title="Batch Information" description="Set the planned product, volume and schedule.">
        <div className="form-grid"><SelectField label="Finished Product" value={product} onChange={setProduct} options={data[1].map((item) => `${item.name} · ${item.size}`)} required /><TextField label="Planned Output" type="number" min="1" value={quantity} onChange={setQuantity} required /><TextField label="Production Date" type="date" value={date} onChange={setDate} required /><SelectField label="Shift" value={shift} onChange={setShift} options={['Morning', 'Afternoon', 'Night']} /></div>
      </Panel>
      <Panel title="Bill of Materials" description="Materials currently available for production."><DataTable headers={['Raw Material', 'Unit', 'Available', 'Planned Use']}>
        {data[2].map((item) => <tr key={item.id}><td>{item.name}</td><td>{item.unit}</td><td>{formatNumber(item.stock)}</td><td><input aria-label={`Planned use of ${item.name}`} type="number" min="0" step="any" max={item.stock} disabled={saving} value={materialUse[item.id] ?? ''} onChange={(event) => setMaterialUse((current) => ({ ...current, [item.id]: event.target.value }))} /></td></tr>)}
      </DataTable></Panel>
      <Panel title="Production Output" description="Actual yield is entered after a real batch is completed."><div className="output-summary"><div><span>Planned Output</span><strong>{quantity ? formatNumber(Number(quantity)) : '—'}</strong></div><div><span>Actual Yield</span><strong>Recorded later</strong></div><div><span>Batch Status</span><StatusBadge status="In Production" /></div></div></Panel>
      <div className="form-submit-row"><Button variant="secondary" disabled={saving} onClick={() => setCreating(false)}>Cancel</Button><Button type="submit" disabled={saving || !product || !Number(quantity)}>{saving ? 'Saving…' : 'Create Batch'}</Button></div>
    </form>
  </>;
  return <>
    <PageTitle title="Production" description={recordsUnavailable ? "Production records are unavailable." : "Plan and track production batches."} action={<Button disabled={recordsUnavailable || !data[1].length} onClick={() => { setProduct(`${data[1][0]?.name ?? ''} · ${data[1][0]?.size ?? ''}`); setQuantity(''); setMaterialUse({}); setDate(todayIso()); setCreating(true); }}><Plus size={16} /> Create Batch</Button>} />
    <div className="stats-grid compact-stats"><StatCard label="Batches Today" value={recordsUnavailable ? "—" : String(data[0].filter(item => item.startDate === todayIso()).length)} icon={<Factory size={19} />} /><StatCard label="In Production" value={recordsUnavailable ? "—" : String(data[0].filter((item) => item.status === 'In Production').length)} icon={<Wrench size={19} />} tone="orange" /><StatCard label="Completed" value={recordsUnavailable ? "—" : String(data[0].filter((item) => item.status === 'Completed').length)} icon={<Check size={19} />} tone="green" /><StatCard label="Output from Today’s Batches" value={recordsUnavailable ? "—" : `${formatNumber(data[0].filter(item => item.startDate === todayIso()).reduce((sum, item) => sum + item.producedQuantity, 0))} units`} icon={<Boxes size={19} />} tone="purple" /></div>
    <Panel className="table-panel"><div className="table-toolbar"><div className="tabs">{['All batches', 'In Production', 'Completed', 'On Hold'].map((item) => <button key={item} className={statusFilter === item ? 'selected' : ''} onClick={() => setStatusFilter(item)}>{item}</button>)}</div><label className="search-field"><Search size={16}/><input aria-label="Search production batches" placeholder="Search batch or product" value={query} onChange={event => setQuery(event.target.value)}/></label><Button variant="secondary" disabled={recordsUnavailable} onClick={reload}>Refresh</Button></div><DataTable headers={['Batch Number', 'Product', 'Planned Output', 'Produced', 'Date', 'Shift', 'Status']} emptyText={recordsUnavailable ? "Data unavailable" : "No batches match this filter."}>{rows.map((batch) => <tr key={batch.id}><td><strong>{batch.batchNumber}</strong></td><td>{batch.product}</td><td>{formatNumber(batch.plannedQuantity)}</td><td>{formatNumber(batch.producedQuantity)}</td><td>{batch.startDate}</td><td>{batch.shift}</td><td><StatusBadge status={batch.status} /></td></tr>)}</DataTable></Panel>
  </>;
}

export function QualityPage({ service, notify, recordsUnavailable }: PageProps) {
  const loader = useCallback(() => Promise.all([service.getQualityChecks(), service.getProductionBatches()]), [service]); const { data, loading, error, reload } = useAsyncLoad(loader, [service]);
  const [showForm, setShowForm] = useState(false); const [batch, setBatch] = useState(''); const [saving, setSaving] = useState(false); const [statusFilter, setStatusFilter] = useState('All results'); const [selectedTest, setSelectedTest] = useState('pH and clarity'); const [query, setQuery] = useState(''); const [testedBy, setTestedBy] = useState('');
  const submit = async (event: FormEvent) => { event.preventDefault(); if (recordsUnavailable || saving) return; const selected = data?.[1].find(item => item.batchNumber === batch); if (!selected || !testedBy.trim()) { notify({tone:'error', text:'Select a valid batch and enter the tester name.'}); return; } setSaving(true); try { await service.createQualityCheck({ batchNumber: batch, product: selected.product, testType: selectedTest, testedBy: testedBy.trim(), testDate: todayIso() }); setShowForm(false); setTestedBy(''); reload(); notify({ tone: 'info', text: 'Quality check added to preview memory as pending.' }); } catch (reason) { notify({tone:'error', text: reason instanceof Error ? reason.message : 'Could not record quality check.'}); } finally { setSaving(false); } };
  if (loading) return <LoadingState />; if (error || !data) return <ErrorState message={error || 'Quality checks could not be loaded.'} onRetry={reload} />;
  const checks = data[0]; const today = checks.filter(item => item.testDate === todayIso()); const passed = today.filter(item => item.status === 'Passed').length; const failed = today.filter(item => item.status === 'Failed').length; const completed = checks.filter(item => item.status === 'Passed' || item.status === 'Failed'); const passRate = completed.length ? Math.round(100 * completed.filter(item => item.status === 'Passed').length / completed.length) + '%' : '—';
  const openForm = () => { setBatch(data[1][0]?.batchNumber ?? ''); setShowForm(true); };
  return <>
    <PageTitle title="Quality Control" description={recordsUnavailable ? "Quality records are unavailable." : "Review checks and record sample test results."} action={<Button disabled={recordsUnavailable || !data[1].length} onClick={openForm}><Plus size={16} /> New Quality Test</Button>} />
    <div className="stats-grid compact-stats"><StatCard label="Tests Today" value={recordsUnavailable ? "—" : String(today.length)} icon={<FlaskConical size={19} />} /><StatCard label="Passed Today" value={recordsUnavailable ? "—" : String(passed)} icon={<Check size={19} />} tone="green" /><StatCard label="Failed Today" value={recordsUnavailable ? "—" : String(failed)} icon={<AlertTriangle size={19} />} tone="red" /><StatCard label="Overall Pass Rate" value={recordsUnavailable ? "—" : passRate} icon={<Check size={19} />} tone="purple" /></div>
    <Panel className="table-panel" title="Quality Checks" description={recordsUnavailable ? undefined : "Sample batch tests for review."}><div className="table-toolbar"><label className="search-field"><Search size={16} /><input placeholder="Search batch or product" aria-label="Search quality checks" value={query} onChange={(event) => setQuery(event.target.value)} /></label><label className="field"><span>Result</span><select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>{["All results","Pending","Passed","Failed"].map(value => <option key={value}>{value}</option>)}</select></label><Button variant="secondary" disabled={recordsUnavailable} onClick={reload}>Refresh</Button></div><DataTable headers={['Test ID', 'Batch', 'Product', 'Test Type', 'Tested By', 'Date', 'Result']} emptyText={recordsUnavailable ? "Data unavailable" : "No quality checks match the search."}>{checks.filter((item) => (statusFilter === 'All results' || item.status === statusFilter) && `${item.batchNumber} ${item.product} ${item.testType}`.toLowerCase().includes(query.trim().toLowerCase())).map((item) => <tr key={item.id}><td><strong>{item.id}</strong></td><td>{item.batchNumber}</td><td>{item.product}</td><td>{item.testType}</td><td>{item.testedBy}</td><td>{item.testDate}</td><td><StatusBadge status={item.status} /></td></tr>)}</DataTable></Panel>
    <Panel className="quick-actions" title="Quick Actions"><Button variant="secondary" disabled={recordsUnavailable || !data[1].length} onClick={openForm}><FlaskConical size={16} /> Record a Test</Button></Panel>
    {showForm && <Modal title="Record Quality Test" busy={saving} onClose={() => { if (!saving) setShowForm(false); }} onSubmit={(event) => void submit(event)}><SelectField label="Batch Number" value={batch} onChange={setBatch} options={data[1].map(item => item.batchNumber)} required /><TextField label="Product" value={data[1].find(item => item.batchNumber === batch)?.product ?? ''} onChange={() => undefined} disabled /><SelectField label="Test Type" value={selectedTest} onChange={setSelectedTest} options={['pH and clarity', 'Brix and taste', 'Seal inspection', 'Microbial test']} /><TextField label="Tested By" value={testedBy} onChange={setTestedBy} required /></Modal>}
  </>;
}

export function InventoryPage({ service, notify, live = false }: CatalogPageProps<'getProducts' | 'getRawMaterials' | 'getInventoryMovements' | 'adjustInventory'>) {
  const loader = useCallback(() => Promise.all([service.getProducts(), service.getRawMaterials(), service.getInventoryMovements()]), [service]); const { data, loading, error, reload } = useAsyncLoad(loader, [service]);
  const [tab, setTab] = useState('Stock Overview'); const [showForm, setShowForm] = useState(false); const [itemId, setItemId] = useState(''); const [itemType, setItemType] = useState<'product' | 'material'>('product'); const [quantity, setQuantity] = useState(''); const [reason, setReason] = useState(''); const [query, setQuery] = useState('');
  const [requestId, setRequestId] = useState('');
  const [saving, setSaving] = useState(false);
  const openAdjustment = (type: 'product' | 'material', id: string) => {
    setItemType(type);
    setItemId(id);
    setRequestId(crypto.randomUUID());
    setQuantity(''); setReason('');
    setShowForm(true);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const item = (itemType === 'product' ? data?.[0] : data?.[1])?.find(row => row.id === itemId);
    const change = Number(quantity);
    if (!item || !quantity.trim() || !Number.isFinite(change) || change === 0 || item.stock + change < 0 || !reason.trim()) { notify({tone:'error', text:'Select an item, enter a non-zero adjustment and reason, and ensure stock remains non-negative.'}); return; }
    setSaving(true);
    try {
      await service.adjustInventory({ requestId, itemId, itemType, quantity: change, reason: reason.trim() });
      setShowForm(false); setQuantity(''); setReason(''); reload();
      notify({ tone: 'success', text: live ? 'Stock adjustment saved.' : 'Stock adjustment recorded in preview memory.' });
    } catch (error) { notify({ tone: 'error', text: error instanceof Error ? error.message : 'Could not adjust stock.' }); }
    finally { setSaving(false); }
  };
  if (loading) return <LoadingState label={live ? 'Loading inventory…' : undefined} />; if (error || !data) return <ErrorState message={error || 'Inventory could not be loaded.'} onRetry={reload} />;
  const allItems = tab === 'Stock Overview' ? data[0] : data[1];
  const low = data[0].filter((item) => item.stock <= 0 || item.status === 'Low Stock' || item.status === 'Out of Stock').length + data[1].filter((item) => item.status === 'Low Stock' || item.status === 'Out of Stock').length;
  return <>
    <PageTitle title="Inventory" description="Stock on hand, movement history and adjustments." action={<Button disabled={!data[0].length && !data[1].length} onClick={() => openAdjustment(data[0].length ? 'product' : 'material', data[0][0]?.id ?? data[1][0]?.id ?? '')}><Plus size={16} /> Adjust Stock</Button>} />
    <div className="stats-grid compact-stats"><StatCard label="Finished Products" value={String(data[0].filter(item => item.stock > 0).length)} note="Product types in stock" icon={<Boxes size={19} />} tone="blue" /><StatCard label="Raw Materials" value={String(data[1].filter(item => item.stock > 0).length)} note="Material types in stock" icon={<Factory size={19} />} tone="green" /><StatCard label="Low Stock Items" value={String(low)} icon={<AlertTriangle size={19} />} tone="orange" /><StatCard label="Stock Movements" value={String(data[2].length)} icon={<Wrench size={19} />} tone="purple" /></div>
    <Panel className="table-panel"><div className="table-toolbar"><div className="tabs" role="tablist" aria-label="Inventory views">{['Stock Overview', 'Raw Materials', 'Stock Movement', 'Stock Adjustment'].map((item) => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? 'selected' : ''} disabled={item === 'Stock Adjustment' && !data[0].length && !data[1].length} onClick={() => { if (item === 'Stock Adjustment') openAdjustment(data[0].length ? 'product' : 'material', data[0][0]?.id ?? data[1][0]?.id ?? ''); else setTab(item); }}>{item}</button>)}</div><label className="search-field"><Search size={16} /><input placeholder="Search stock" aria-label="Search stock" value={query} onChange={(event) => setQuery(event.target.value)} /></label><Button variant="secondary" onClick={reload}>Refresh</Button></div>
      {tab === 'Stock Movement' ? <DataTable headers={['Date', 'Item', 'Movement', 'Quantity', 'Reference', 'Location']} emptyText="No stock movements to show.">{data[2].filter((item) => `${item.item} ${item.reference}`.toLowerCase().includes(query.trim().toLowerCase())).map((move) => <MovementRow key={move.id} movement={move} />)}</DataTable> : <DataTable headers={['Code', 'Item', 'Category', 'Unit', 'Current Stock', 'Status', 'Action']} emptyText="No inventory items match.">{allItems.filter((item) => `${item.name} ${"sku" in item ? item.sku : item.code}`.toLowerCase().includes(query.trim().toLowerCase())).map((item) => <tr key={item.id}><td><strong>{'sku' in item ? item.sku : item.code}</strong></td><td><strong>{item.name}</strong></td><td>{'category' in item ? item.category : ''}</td><td>{'unit' in item ? item.unit : ''}</td><td>{formatNumber(item.stock)}</td><td><StatusBadge status={item.status} /></td><td><Button variant="quiet" onClick={() => openAdjustment(tab === 'Stock Overview' ? 'product' : 'material', item.id)}>Adjust</Button></td></tr>)}</DataTable>}
    </Panel>
    {showForm && <Modal title="Adjust Stock" onClose={() => { if (!saving) setShowForm(false); }} onSubmit={(event) => void submit(event)} busy={saving} preview={!live}><SelectField label="Stock Type" value={itemType} onChange={(value) => { const nextType = value as 'product' | 'material'; setItemType(nextType); setItemId((nextType === 'product' ? data[0] : data[1])[0]?.id ?? ''); }} options={['product', 'material']} /><label className="field"><span>Item</span><select required disabled={saving} value={itemId} onChange={event => setItemId(event.target.value)}><option value="">Select item</option>{(itemType === 'product' ? data[0] : data[1]).map(item => <option key={item.id} value={item.id}>{item.name} · {item.stock} {item.unit}</option>)}</select></label><TextField label="Quantity Change (+/-)" type="number" step="any" disabled={saving} value={quantity} onChange={setQuantity} required /><TextField label="Reason" value={reason} onChange={setReason} required /></Modal>}
  </>;
}

function MovementRow({ movement }: { movement: InventoryMovement }) { return <tr><td>{movement.date}</td><td><strong>{movement.item}</strong></td><td>{movement.type}</td><td className={movement.quantity < 0 ? 'negative' : 'positive'}>{movement.quantity > 0 ? '+' : ''}{formatNumber(movement.quantity)}</td><td>{movement.reference}</td><td>{movement.branch}</td></tr>; }
