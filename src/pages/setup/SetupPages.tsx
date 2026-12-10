import { useEffect, useState, type FormEvent } from 'react';
import { Check, CheckCircle2, CircleHelp, Factory, Laptop, Plus, Shield, UserRound, Users } from 'lucide-react';
import type { PageProps } from '../../domain/navigation';
import type { Branch, SetupDraft } from '../../domain/models';
import { packagingUnits, productionLines } from '../../data/mockData';
import { SetupPageFrame } from '../BusinessProfilePage';
import { Button, DataTable, Panel, SelectField, StatusBadge, TextField } from '../../components/ui';

import { suiteSetup } from '../../services/suiteSetupBridge';

const roleOptions = ['Owner', 'Production Manager', 'Quality Control Officer', 'Stock Manager', 'Sales Cashier', 'Dispatch Officer'];

export function FactoryBranchPage({ navigate, notify }: PageProps) {
  const [items, setItems] = useState<Branch[]>([]);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [code, setCode] = useState('');
  const [manager, setManager] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { suiteSetup.listBranches().then(rows => setItems(rows as Branch[])).catch(() => setError('Branches could not be loaded. Authenticate as owner first.')); }, []);
  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim() || !location.trim() || !code.trim() || !manager.trim()) { setError('Enter a factory or branch name, location and code.'); return; }
    if (items.some((item) => item.code.toLowerCase() === code.trim().toLowerCase())) { setError('That branch code is already in use.'); return; }
    setSaving(true);
    try {
      await suiteSetup.createBranch({ name: name.trim(), location: location.trim(), code: code.trim().toUpperCase(), manager: manager.trim(), branchType: 'Factory' });
      setItems(await suiteSetup.listBranches() as Branch[]);
      setName(''); setLocation(''); setCode(''); setManager(''); setError('');
      notify({ tone: 'info', text: 'Branch saved.' });
    } catch (e) { setError(e instanceof Error ? e.message : 'Branch could not be saved'); }
    finally { setSaving(false); }
  };
  const next = async () => { if (saving || !items.length) { setError('Save at least one branch before continuing.'); return; } navigate('setup-roles'); };
  return <SetupPageFrame active="setup-factory" title="Factory & Branch Setup" description="Add the main plant and any sales or distribution branches." navigate={navigate} onBack={() => navigate('setup-owner')} onContinue={() => void next()}>
    <div className="setup-columns">
      <Panel title="Factory / Main Plant" description="The main production location for this business.">
        <form className="setup-form-grid" onSubmit={add}><TextField label="Factory Name" value={name} onChange={setName} placeholder="e.g. Oyarifa Plant" required /><TextField label="Location" value={location} onChange={setLocation} placeholder="Town, Region" required /><TextField label="Branch Code" value={code} onChange={setCode} placeholder="e.g. OY-001" required /><TextField label="Branch Manager" value={manager} onChange={setManager} required /><Button type="submit" disabled={saving}><Plus size={16} /> {saving ? "Saving…" : "Add Location"}</Button></form>
        {error && <p className="form-error" role="alert">{error}</p>}
      </Panel>
      <Panel title="Factory & Branches" description={`${items.length} saved locations`}>
        <DataTable headers={['Location', 'Area', 'Code', 'Status']} emptyText="No factory or branches added yet.">
          {items.map((item) => <tr key={item.id}><td><strong>{item.name}</strong></td><td>{item.location}</td><td>{item.code}</td><td><StatusBadge status={item.status} /></td></tr>)}
        </DataTable>
      </Panel>
    </div>
    <div className="setup-columns setup-secondary-grid">
      <Panel title="Production Lines" description="Configured manufacturing lines shown in the setup preview.">
        <DataTable headers={['Production Line', 'Product Type', 'Status']}>
          {productionLines.map((line) => <tr key={line.id}><td><strong>{line.name}</strong></td><td>{line.productType}</td><td><StatusBadge status={line.status} /></td></tr>)}
        </DataTable>
      </Panel>
      <Panel title="Packaging & Units" description="Packaging formats shown in the setup preview.">
        <DataTable headers={['Packaging Type', 'Unit', 'Description']}>
          {packagingUnits.map((item) => <tr key={item.id}><td><strong>{item.type}</strong></td><td>{item.unit}</td><td>{item.description}</td></tr>)}
        </DataTable>
      </Panel>
    </div>
  </SetupPageFrame>;
}

export function OwnerSetupPage({ service, navigate, notify }: PageProps) {
  const [draft, setDraft] = useState<SetupDraft>({});
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('owner');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { service.getSetupDraft().then(setDraft); }, [service]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < 8) { setError('Use at least 8 characters in the password preview.'); return; }
    if (password !== confirmPassword) { setError('The password entries do not match.'); return; }
    try {
      const status = await suiteSetup.status();
      if (!status.ownerConfigured) {
        await suiteSetup.saveOwner({ fullName, role: 'Business Owner', phone, email });
        const security = await suiteSetup.saveOwnerSecurity({ username, email, password }) as { recoveryCodes?: string[] };
        if (security.recoveryCodes?.length) {
          setRecoveryCodes(security.recoveryCodes);
        }
      }
      await suiteSetup.login(username, password);
      setPassword(''); setConfirmPassword(''); setError('');
      setAuthenticated(true);
      notify({ tone: 'info', text: 'Owner authenticated.' });
    } catch (e) { setError(e instanceof Error ? e.message : 'Owner setup failed'); }
  };
  return <SetupPageFrame active="setup-owner" title="Owner Account Setup" description="Create or authenticate the business owner." navigate={navigate} onBack={() => navigate('setup-profile')} onContinue={() => authenticated ? navigate('setup-factory') : document.getElementById('owner-preview-submit')?.click()}>
    <form id="owner-form" onSubmit={submit} className="setup-columns">
      <Panel title="Account Information" description="Enter the owner account details.">
        <div className="setup-form-grid"><TextField label="Full Name" value={fullName} onChange={setFullName} required /><TextField label="Username" value={username} onChange={setUsername} required /><TextField label="Email Address" type="email" value={email} onChange={setEmail} required /><TextField label="Phone Number" type="tel" value={phone} onChange={setPhone} required /><TextField label="Password" type="password" value={password} onChange={setPassword} placeholder="At least 8 characters" /><TextField label="Confirm Password" type="password" value={confirmPassword} onChange={setConfirmPassword} placeholder="Re-enter password" /></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {recoveryCodes.length > 0 && <div role="alert"><strong>Save these recovery codes securely before continuing.</strong><pre>{recoveryCodes.join('\n')}</pre></div>}
        <button id="owner-preview-submit" className="visually-hidden" type="submit">Continue</button>
      </Panel>
      <div className="setup-aside-stack">
        <Panel title="Profile Photo" description="Photo upload is not connected in this preview."><div className="profile-placeholder"><UserRound size={52} /></div><Button variant="secondary" disabled>Upload Photo</Button><p className="muted-caption">PNG or JPG · up to 2 MB</p></Panel>
        <Panel title="Security Options"><div className="setting-row"><Shield size={17} /><span>Require a strong password</span><input aria-label="Require a strong password" type="checkbox" checked readOnly /></div><div className="setting-row"><CircleHelp size={17} /><span>Automatic logout</span><select aria-label="Automatic logout" defaultValue="30 minutes"><option>15 minutes</option><option>30 minutes</option><option>1 hour</option></select></div><p className="muted-caption">Preview settings only. Authentication is not enabled.</p></Panel>
        {draft.ownerName && <p className="muted-caption">Current draft: {draft.ownerName}</p>}
      </div>
    </form>
  </SetupPageFrame>;
}

export function RolesSetupPage({ service, navigate, notify }: PageProps) {
  const [selected, setSelected] = useState<string[]>(['Owner', 'Production Manager', 'Quality Control Officer', 'Stock Manager', 'Sales Cashier', 'Dispatch Officer']);
  const [busy, setBusy] = useState(false);
  const toggle = (role: string) => setSelected((current) => current.includes(role) ? current.filter((item) => item !== role) : [...current, role]);
  const save = async () => { setBusy(true); try { await service.saveSetupDraft({ roles: selected }); notify({ tone: 'info', text: 'Role selections are a preview draft only.' }); navigate('setup-device'); } finally { setBusy(false); } };
  return <SetupPageFrame active="setup-roles" title="Roles & Permissions" description="Review the staff roles planned for the business." navigate={navigate} onBack={() => navigate('setup-owner')} onContinue={() => void save()} continueLabel={busy ? 'Updating…' : 'Continue'}>
    <Panel title="Business Roles" description="Role permissions are not active in this frontend preview.">
      <div className="role-list">{roleOptions.map((role) => <label className="role-option" key={role}><span className="role-check"><input type="checkbox" checked={selected.includes(role)} onChange={() => toggle(role)} />{selected.includes(role) && <Check size={14} />}</span><span><strong>{role}</strong><small>{role === 'Owner' ? 'Workspace settings and business overview' : `Access for ${role.toLowerCase()} tasks`}</small></span></label>)}</div>
    </Panel>
  </SetupPageFrame>;
}

export function DeviceActivationPage({ service, navigate, notify }: PageProps) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState('BR-001');
  const [activationScope, setActivationScope] = useState<'branch' | 'all'>('branch');
  useEffect(() => { service.getBranches().then((rows) => { setBranches(rows); if (rows[0]) setBranchId(rows[0].id); }); }, [service]);
  const continuePreview = async () => { await service.saveSetupDraft({ branches }); notify({ tone: 'info', text: 'Device activation is not connected; this is a navigation preview.' }); navigate('setup-finish'); };
  return <SetupPageFrame active="setup-device" title="Device Activation" description="This screen previews the activation step in the setup flow." navigate={navigate} onBack={() => navigate('setup-roles')} onContinue={() => void continuePreview()} continueLabel="Review Finish Setup">
    <div className="setup-columns">
      <Panel title="Device Information" description="Information shown by the desktop application after integration.">
        <dl className="device-details"><div><dt>Device Name</dt><dd>Local Preview Device</dd></div><div><dt>Device ID</dt><dd>Not connected</dd></div><div><dt>Operating System</dt><dd>Browser preview</dd></div><div><dt>Activation Status</dt><dd><StatusBadge status="Not Activated" /></dd></div></dl>
      </Panel>
      <Panel title="Activation Preview" description="No activation request will be sent.">
        <label className="radio-row"><input type="radio" name="activation" checked={activationScope === 'branch'} onChange={() => setActivationScope('branch')} /> Activate for a branch</label>
        {activationScope === 'branch' && <SelectField label="Select branch" value={branchId} onChange={setBranchId} options={branches.map((item) => item.id)} />}
        <label className="radio-row"><input type="radio" name="activation" checked={activationScope === 'all'} onChange={() => setActivationScope('all')} /> Preview all branches selection</label>
        <Button className="full-button" disabled>Activate Device</Button>
        <p className="muted-caption">Activation remains unavailable until the Business Suite core is connected.</p>
      </Panel>
    </div>
  </SetupPageFrame>;
}

export function FinishSetupPage({ service, navigate }: PageProps) {
  const [draft, setDraft] = useState<SetupDraft>({});
  const [branches, setBranches] = useState<Branch[]>([]);
  useEffect(() => { Promise.all([service.getSetupDraft(), service.getBranches()]).then(([savedDraft, savedBranches]) => { setDraft(savedDraft); setBranches(savedBranches); }); }, [service]);
  return <SetupPageFrame active="setup-finish" title="Finish Setup" description="Review the sample business details before opening the workspace preview." navigate={navigate} onBack={() => navigate('setup-device')} onContinue={() => navigate('dashboard')} continueLabel="Open Dashboard Preview">
    <div className="setup-columns finish-columns">
      <div className="setup-aside-stack">
        <Panel title="Setup Summary" description="Progress shown here is not persisted.">
          <div className="summary-list">{['Business Profile & Branding', 'Factory & Branch Setup', 'Owner Account', 'Roles & Permissions', 'Device Activation'].map((label, index) => <div className="summary-row" key={label}><span className="summary-icon">{index < 4 ? <CheckCircle2 size={18} /> : <Laptop size={18} />}</span><strong>{label}</strong><StatusBadge status={index < 4 ? 'Preview Ready' : 'Not Activated'} /></div>)}</div>
        </Panel>
        <Panel title="Business Details"><div className="summary-details"><div><span>Business Name</span><strong>{draft.profile?.tradingName ?? 'Denarius Drinks & Water'}</strong></div><div><span>Main Plant</span><strong>{draft.profile?.mainPlant ?? 'Oyarifa, Accra, Ghana'}</strong></div><div><span>Branches</span><strong>{branches.length} preview locations</strong></div><div><span>Owner</span><strong>{draft.ownerName ?? 'Owner details not entered'}</strong></div></div></Panel>
      </div>
      <Panel className="finish-preview" title="Preview Ready" description="The sample workspace can be reviewed in the browser.">
        <div className="finish-symbol"><Factory size={33} /></div>
        <p className="finish-copy">Drinks &amp; Water Manufacturing frontend preview</p>
        <div className="setup-note-box">No business profile is saved, no device is activated, and no account is created in this frontend phase.</div>
        <Button onClick={() => navigate('dashboard')}><Users size={16} /> Open Dashboard Preview</Button>
      </Panel>
    </div>
  </SetupPageFrame>;
}
