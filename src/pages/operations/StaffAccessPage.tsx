import { useState, useEffect, useMemo, type FormEvent } from 'react';
import { SuiteSetupBridge, type SuiteStaff } from '../../services/suiteSetupBridge';
import type { Branch } from '../../domain/models';
import { Button, DataTable, PageTitle, Panel, TextField, SelectField } from '../../components/ui';

const permissionMatrix = [
  { module: 'Dashboard', view: 'inventory_view', manage: undefined, approve: undefined, print: undefined },
  { module: 'Sales', view: 'sales', manage: 'sales', approve: undefined, print: 'invoices' },
  { module: 'Invoices & Quotations', view: 'invoice_view', manage: 'invoices', approve: undefined, print: 'invoices' },
  { module: 'Cashier & Payments', view: 'invoice_view', manage: 'payments', approve: 'payments', print: 'receipts' },
  { module: 'Inventory', view: 'inventory_view', manage: 'inventory', approve: undefined, print: 'stock_reports' },
  { module: 'Raw Materials', view: 'raw_material_view', manage: 'raw_material_manage', approve: undefined, print: 'inventory_reports' },
  { module: 'Work in Progress', view: 'wip_view', manage: undefined, approve: undefined, print: 'inventory_reports' },
  { module: 'Finished Goods', view: 'finished_goods_view', manage: 'finished_goods_manage', approve: undefined, print: 'inventory_reports' },
  { module: 'Stock Movements', view: 'stock_movements_view', manage: undefined, approve: undefined, print: 'inventory_reports' },
  { module: 'Categories & Units', view: 'inventory_view', manage: 'categories_units_manage', approve: undefined, print: undefined },
  { module: 'Stock Adjustments', view: 'inventory_view', manage: undefined, approve: 'stock_adjustments', print: 'stock_reports' },
  { module: 'Purchasing', view: 'purchases', manage: 'purchases', approve: undefined, print: 'stock_reports' },
  { module: 'Material Release', view: 'material_release', manage: 'material_release', approve: 'material_release', print: 'material_release' },
  { module: 'Customers', view: 'customers', manage: 'customers', approve: undefined, print: undefined },
  { module: 'Reports', view: 'limited_reports', manage: undefined, approve: undefined, print: 'payment_reports' },
  { module: 'Staff Accounts', view: 'staff_management', manage: 'staff_management', approve: undefined, print: undefined },
  { module: 'Branch Management', view: 'branch_management', manage: 'branch_management', approve: undefined, print: undefined },
  { module: 'Company Setup', view: 'company_setup', manage: 'company_setup', approve: undefined, print: undefined },
  { module: 'System Settings', view: 'system_settings', manage: 'system_settings', approve: undefined, print: undefined },
  { module: 'Production', view: 'production_view', manage: 'production_create', approve: 'production_confirm', print: 'production_history' },
  { module: 'Quality Control', view: 'quality_view', manage: 'quality_inspect', approve: 'quality_approve', print: undefined },
  { module: 'Distribution', view: 'delivery_manage', manage: 'delivery_manage', approve: undefined, print: undefined },
] as const;

export function StaffAccessPage({ branches }: { branches: Branch[] }) {
  const authority = useMemo(() => new SuiteSetupBridge(), []);
  const [username,setUsername] = useState('');
  const [password,setPassword] = useState('');
  const [ready,setReady] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [staff,setStaff] = useState<SuiteStaff[]>([]);
  const [roles,setRoles] = useState<Array<{role:string;permissions:string[]}>>([]);
  const [name,setName] = useState('');
  const [login,setLogin] = useState('');
  const [secret,setSecret] = useState('');
  const [role,setRole] = useState('');
  const [branch,setBranch] = useState('');
  const [query,setQuery] = useState('');
  const [tab,setTab] = useState('Users');
  const [roleFilter,setRoleFilter] = useState('All');
  const [selectedRole,setSelectedRole] = useState('');
  useEffect(() => () => { void authority.logout(); }, [authority]);
  const refresh = async () => {
    const [members, available] = await Promise.all([authority.listStaff(),authority.roles()]);
    setStaff(members); setRoles(available);
  };
  const authenticate = async (event:FormEvent) => {
    event.preventDefault(); if(busy) return;
    setBusy(true); setError('');
    try { await authority.login(username,password); await refresh(); setReady(true); }
    catch(e) { await authority.logout(); setError(e instanceof Error ? e.message : 'Owner authorization failed.'); }
    finally { setPassword(''); setBusy(false); }
  };
  const create = async (event:FormEvent) => {
    event.preventDefault(); if(busy || !ready) return;
    if(!name.trim() || !login.trim() || !secret || !branches.some(b=>b.id===branch) || !roles.some(r=>r.role===role)) {setError('Complete all staff account fields.');return;}
    setBusy(true); setError('');
    try { await authority.createStaff({branchId:branch,fullName:name.trim(),username:login.trim(),role,password:secret}); setName('');setLogin('');setSecret(''); await refresh(); }
    catch(e) {setError(e instanceof Error ? e.message : 'Staff operation failed.');}
    finally {setSecret('');setBusy(false);}
  };
  return <>
    <PageTitle title="Staff, Roles & Permissions" description="Manage staff accounts through Business Suite owner authorization."/>
    {error && <p role="alert">{error}</p>}
    {!ready ? <Panel title="Owner verification"><form onSubmit={authenticate}><TextField label="Owner username" value={username} onChange={setUsername} required/><TextField label="Owner password" type="password" value={password} onChange={setPassword} required/><Button type="submit" disabled={busy}>{busy?'Verifying…':'Unlock staff management'}</Button></form></Panel> : <>
      <div className="stats-grid compact-stats"><Panel title="Total users"><strong>{staff.length}</strong></Panel><Panel title="Roles"><strong>{roles.length}</strong></Panel><Panel title="Authorized branches"><strong>{branches.length}</strong></Panel></div>
      <div className="tabs">{['Users','Roles & Permissions','Audit Log'].map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
      {tab==='Users' && <><Panel title="Staff directory" action={<Button variant="secondary" disabled={busy} onClick={()=>{setReady(false);setStaff([]);setRoles([]);setSecret('');void authority.logout();}}>Lock</Button>}>
        <TextField label="Search staff" value={query} onChange={setQuery}/><SelectField label="Filter role" value={roleFilter} onChange={setRoleFilter} options={['All',...roles.map(r=>r.role)]}/>
        <DataTable headers={['Name','Username','Role','Branch']} emptyText="No matching staff accounts.">{staff.filter(s=>(roleFilter==='All'||s.role===roleFilter)&&[s.fullName,s.username,s.role,s.branchName].join(' ').toLowerCase().includes(query.toLowerCase())).map(s=><tr key={s.id}><td>{s.fullName}</td><td>{s.username}</td><td>{s.role}</td><td>{s.branchName}</td></tr>)}</DataTable>
      </Panel>
      <Panel title="Create staff account"><form onSubmit={create}><TextField label="Full name" value={name} onChange={setName} required/><TextField label="Username" value={login} onChange={setLogin} required/><TextField label="Initial password" type="password" value={secret} onChange={setSecret} required/><SelectField label="Role" value={role} onChange={setRole} options={['',...roles.map(r=>r.role)]} required/><label className="field"><span>Branch</span><select required value={branch} onChange={e=>setBranch(e.target.value)}><option value="">Select branch</option>{branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><Button type="submit" disabled={busy}>{busy?'Saving…':'Create account'}</Button></form></Panel>
      </>}
      {tab==='Roles & Permissions' && <Panel title="Role permissions" description="Existing Suite permission matrix. Editing is unavailable until the authorized update endpoint is connected."><SelectField label="Select role" value={selectedRole} onChange={setSelectedRole} options={['',...roles.map(r=>r.role)]}/>{selectedRole && <DataTable headers={['Module','View','Manage','Approve','Print']}>{permissionMatrix.map(row=><tr key={row.module}><td>{row.module}</td>{([row.view,row.manage,row.approve,row.print]).map((permission,index)=><td key={index}>{permission?<input type="checkbox" aria-label={`${row.module} ${['View','Manage','Approve','Print'][index]}`} checked={roles.find(r=>r.role===selectedRole)?.permissions.includes(permission)??false} disabled/>:'—'}</td>)}</tr>)}</DataTable>}</Panel>}
      {tab==='Audit Log' && <Panel title="Audit Log"><p>Audit records are unavailable until the Suite audit endpoint is connected.</p></Panel>}
    </>}
  </>;
}
