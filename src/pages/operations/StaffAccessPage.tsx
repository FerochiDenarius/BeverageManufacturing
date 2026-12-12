import { useState, useEffect, useMemo, type FormEvent } from 'react';
import { SuiteSetupBridge, type SuiteStaff } from '../../services/suiteSetupBridge';
import type { Branch } from '../../domain/models';
import { Button, DataTable, PageTitle, Panel, TextField, SelectField } from '../../components/ui';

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
      <Panel title="Staff directory" action={<Button variant="secondary" disabled={busy} onClick={()=>{setReady(false);setStaff([]);setRoles([]);setSecret('');void authority.logout();}}>Lock</Button>}>
        <TextField label="Search staff" value={query} onChange={setQuery}/>
        <DataTable headers={['Name','Username','Role','Branch']} emptyText="No matching staff accounts.">{staff.filter(s=>[s.fullName,s.username,s.role,s.branchName].join(' ').toLowerCase().includes(query.toLowerCase())).map(s=><tr key={s.id}><td>{s.fullName}</td><td>{s.username}</td><td>{s.role}</td><td>{s.branchName}</td></tr>)}</DataTable>
      </Panel>
      <Panel title="Create staff account"><form onSubmit={create}><TextField label="Full name" value={name} onChange={setName} required/><TextField label="Username" value={login} onChange={setLogin} required/><TextField label="Initial password" type="password" value={secret} onChange={setSecret} required/><SelectField label="Role" value={role} onChange={setRole} options={['',...roles.map(r=>r.role)]} required/><label className="field"><span>Branch</span><select required value={branch} onChange={e=>setBranch(e.target.value)}><option value="">Select branch</option>{branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><Button type="submit" disabled={busy}>{busy?'Saving…':'Create account'}</Button></form></Panel>
      <Panel title="Role permissions" description="Permissions supplied by the existing Business Suite authority."><DataTable headers={['Role','Granted permissions']}>{roles.map(r=><tr key={r.role}><td>{r.role}</td><td>{r.permissions.join(', ') || 'None'}</td></tr>)}</DataTable></Panel>
    </>}
  </>;
}
