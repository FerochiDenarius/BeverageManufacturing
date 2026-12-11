import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, CircleHelp, Factory, Laptop, Plus, Shield, UserRound, Users } from 'lucide-react';
import type { PageProps } from '../../domain/navigation';
import type { Branch, SetupDraft } from '../../domain/models';
import { packagingUnits, productionLines } from '../../data/mockData';
import { SetupPageFrame } from '../BusinessProfilePage';
import { Button, DataTable, Panel, StatusBadge, TextField } from '../../components/ui';

import { suiteSetup, type CatalogSession, type SetupStatus, type SubscriptionStatus, type SuiteStaff } from '../../services/suiteSetupBridge';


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
    {!suiteSetup.isAvailable() && <div className="setup-columns setup-secondary-grid">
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
    </div>}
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
  const [status, setStatus] = useState<SetupStatus>();
  const [busy, setBusy] = useState(false);
  useEffect(() => { service.getSetupDraft().then(setDraft); }, [service]);
  useEffect(() => {
    let active = true;
    void suiteSetup.status().then(value => { if (active) setStatus(value); }).catch(() => {
      if (active) setError('Business Suite setup status is unavailable.');
    });
    return () => { active = false; };
  }, []);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || authenticated || !status?.organisationConfigured) return;
    if (!status.ownerConfigured && password.length < 8) { setError('Use at least 8 characters.'); return; }
    if (!status.ownerConfigured && password !== confirmPassword) { setError('The password entries do not match.'); return; }
    setBusy(true);
    try {
      if (!status.ownerConfigured) {
        await suiteSetup.saveOwner({ fullName, role: 'Business Owner', phone, email });
        const security = await suiteSetup.saveOwnerSecurity({ username, email, password }) as { recoveryCodes?: string[] };
        if (security.recoveryCodes?.length) {
          setRecoveryCodes(security.recoveryCodes);
        }
        setStatus({ ...status, ownerConfigured: true });
      }
      await suiteSetup.login(username, password);
      setPassword(''); setConfirmPassword(''); setError('');
      setAuthenticated(true);
      notify({ tone: 'info', text: 'Owner authenticated.' });
    } catch (e) { setError(e instanceof Error ? e.message : 'Owner setup failed'); }
    finally { setBusy(false); }
  };
  const canSubmit = status?.organisationConfigured && !busy;
  return <SetupPageFrame active="setup-owner" title={status?.ownerConfigured ? 'Owner Sign In' : 'Owner Account Setup'} description={status?.ownerConfigured ? 'Sign in with your Suite owner credentials.' : 'Set up the business owner account.'} navigate={navigate} onBack={() => navigate('setup-profile')} onContinue={canSubmit ? () => authenticated ? navigate('setup-factory') : document.getElementById('owner-submit')?.click() : undefined} continueLabel={status?.ownerConfigured && !authenticated ? 'Sign In' : 'Continue'}>
    <form id="owner-form" onSubmit={submit} className="setup-columns">
      <Panel title="Account Information" description="Enter the owner account details.">
        <div className="setup-form-grid">
          {status && !status.ownerConfigured && <>
            <TextField label="Full Name" value={fullName} onChange={setFullName} required />
            <TextField label="Email Address" type="email" value={email} onChange={setEmail} required />
            <TextField label="Phone Number" type="tel" value={phone} onChange={setPhone} required />
          </>}
          <TextField label={status?.ownerConfigured ? 'Username or Email' : 'Username'} value={username} onChange={setUsername} required disabled={!canSubmit || authenticated} />
          <TextField label="Password" type="password" value={password} onChange={setPassword} required disabled={!canSubmit || authenticated} />
          {status && !status.ownerConfigured && <TextField label="Confirm Password" type="password" value={confirmPassword} onChange={setConfirmPassword} required />}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {recoveryCodes.length > 0 && <div role="alert"><strong>Save these recovery codes securely before continuing.</strong><pre>{recoveryCodes.join('\n')}</pre></div>}
        <button id="owner-submit" className="visually-hidden" type="submit" disabled={!canSubmit || authenticated}>Submit owner credentials</button>
      </Panel>
      <div className="setup-aside-stack">
        <Panel title="Profile Photo" description="Photo upload is not connected in this preview."><div className="profile-placeholder"><UserRound size={52} /></div><Button variant="secondary" disabled>Upload Photo</Button><p className="muted-caption">PNG or JPG · up to 2 MB</p></Panel>
        <Panel title="Account Security"><div className="setting-row"><Shield size={17} /><span>Business Suite verifies owner credentials.</span></div><div className="setting-row"><CircleHelp size={17} /><span>Keep the recovery codes issued during account creation.</span></div></Panel>
        {draft.ownerName && <p className="muted-caption">Current draft: {draft.ownerName}</p>}
      </div>
    </form>
  </SetupPageFrame>;
}

export function RolesSetupPage({ navigate, notify }: PageProps) {
  const [roles, setRoles] = useState<Array<{role: string; permissions: string[]}>>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [staff, setStaff] = useState<SuiteStaff[]>([]);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [branchId, setBranchId] = useState('');
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([suiteSetup.roles(), suiteSetup.listBranches(), suiteSetup.listStaff()]).then(([availableRoles, branchRows, accounts]) => {
      if (!active) return;
      setRoles(availableRoles);
      setBranches((branchRows as Branch[]).filter(branch => branch.status === 'Active'));
      setStaff(accounts);
    }).catch(() => {
      if (active) setLoadError('Unable to load staff or permissions. Sign in as owner first.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const addStaff = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!fullName.trim() || !username.trim() || password.length < 8 || !branchId || !role) {
      setSaveError('Enter the name, username, branch, role and a password of at least 8 characters.');
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      const created = await suiteSetup.createStaff({ branchId, role, fullName: fullName.trim(), username: username.trim(), password });
      setStaff(accounts => [created, ...accounts]);
      setFullName('');
      setUsername('');
      notify({ tone: 'info', text: 'Staff account created.' });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Staff account could not be created.');
    } finally {
      setPassword('');
      setSaving(false);
    }
  };

  return <SetupPageFrame active="setup-roles" title="Roles & Permissions" description="Assign Business Suite roles to staff accounts." navigate={navigate} onBack={() => navigate('setup-factory')} onContinue={roles.length && !saving ? () => navigate('setup-device') : undefined}>
    {loadError && <p role="alert" className="form-error">{loadError}</p>}
    {loading && <p role="status">Loading staff and permissions…</p>}
    {!loading && !loadError && <div className="setup-columns">
      <Panel title="Staff Accounts">
        <form className="setup-form-grid" onSubmit={addStaff}>
          <TextField label="Staff Name" value={fullName} onChange={setFullName} required disabled={saving} />
          <TextField label="Staff Username" value={username} onChange={setUsername} required disabled={saving} />
          <label className="field"><span>Branch</span><select value={branchId} onChange={event => setBranchId(event.target.value)} required disabled={saving}>
            <option value="">Select an active branch</option>
            {branches.map(branch => <option value={branch.id} key={branch.id}>{branch.name}</option>)}
          </select></label>
          <label className="field"><span>Role</span><select value={role} onChange={event => setRole(event.target.value)} required disabled={saving}>
            <option value="">Select a staff role</option>
            {roles.map(({ role }) => <option value={role} key={role}>{role.replace(/_/g, ' ')}</option>)}
          </select></label>
          <TextField label="Initial Password" type="password" value={password} onChange={setPassword} required disabled={saving} />
          <Button type="submit" disabled={saving || !branches.length}>{saving ? 'Creating…' : 'Create Staff Account'}</Button>
        </form>
        {saveError && <p role="alert" className="form-error">{saveError}</p>}
        <DataTable headers={['Staff', 'Username', 'Branch', 'Role']} emptyText="No staff accounts have been added.">
          {staff.map(account => <tr key={account.id}><td>{account.fullName}</td><td>{account.username}</td><td>{account.branchName}</td><td>{account.role.replace(/_/g, ' ')}</td></tr>)}
        </DataTable>
      </Panel>
    <Panel title="Business Roles" description="Staff permissions are assigned through the Suite authorization system.">
      <div className="role-list">{roles.map(role => <div className="role-option" key={role.role}><span><strong>{role.role.replace(/_/g, ' ')}</strong><small>{role.permissions.join(', ')}</small></span></div>)}</div>
    </Panel>
    </div>}
  </SetupPageFrame>;
}

export function DeviceActivationPage({ navigate, notify }: PageProps) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState('');
  const [enrollmentToken, setEnrollmentToken] = useState('');
  const [activated, setActivated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([suiteSetup.listBranches(), suiteSetup.status()]).then(([rows, status]) => {
      const active = (rows as Branch[]).filter(row => row.status === 'Active');
      setBranches(active);
      setBranchId(active[0]?.id ?? '');
      setActivated(status.deviceActivated);
    }).catch(() => setError('Unable to retrieve installation status. Sign in as owner first.'));
  }, []);
  const activate = async () => {
    if (busy || !branchId || !enrollmentToken.trim() || activated) return;
    setBusy(true); setError('');
    try {
      await suiteSetup.activateDevice({ branchId, deviceType: 'Desktop', validity: 'Permanent', deviceRole: 'Branch Workstation', enrollmentToken: enrollmentToken.trim() });
      const status = await suiteSetup.status();
      setActivated(status.deviceActivated);
      if (!status.deviceActivated) setError('Registration is pending. Check the enrollment token and Developer Console connection, then retry.');
      else { setEnrollmentToken(''); notify({ tone: 'info', text: 'Device activation verified.' }); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Device activation failed'); }
    finally { setBusy(false); }
  };
  return <SetupPageFrame active="setup-device" title="Device Activation" description="Register this installation using the Business Suite." navigate={navigate} onBack={() => navigate('setup-roles')} onContinue={activated && !busy ? () => navigate('setup-finish') : undefined} continueLabel="Review Finish Setup">
    <div className="setup-columns">
      <Panel title="Device Information" description="Activation status verified by the Suite.">
        <dl className="device-details"><div><dt>Device</dt><dd>Current desktop installation</dd></div><div><dt>Activation Status</dt><dd><StatusBadge status={activated ? 'Active' : 'Not Activated'} /></dd></div></dl>
      </Panel>
      <Panel title="Device Registration" description="Register this installation for an active branch.">
        <label className="form-field"><span>Select branch</span><select value={branchId} disabled={busy || activated} onChange={e => setBranchId(e.target.value)}>{branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
        <label className="form-field"><span>Enrollment Token</span><input type="password" autoComplete="off" spellCheck={false} value={enrollmentToken} disabled={busy || activated} required onChange={e => setEnrollmentToken(e.target.value)} placeholder="Paste Developer Console enrollment token" /></label>
        <p>Generate a token for YenkasaBusinessSuite in the Developer Console.</p>
        <Button className="full-button" disabled={busy || activated || !branchId || !enrollmentToken.trim()} onClick={() => void activate()}>{busy ? 'Registering…' : activated ? 'Activated' : 'Activate Device'}</Button>
        {error && <p className="form-error" role="alert">{error}</p>}
      </Panel>
    </div>
  </SetupPageFrame>;
}

type FinishSetupProps = PageProps & { onOpenCatalog?: (session: CatalogSession) => void };

function SuiteSetupSummary({ navigate, onOpenCatalog }: Pick<FinishSetupProps, 'navigate' | 'onOpenCatalog'>) {
  const [status, setStatus] = useState<SetupStatus>();
  const [failed, setFailed] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [subscription, setSubscription] = useState<SubscriptionStatus>();
  const [subscriptionError, setSubscriptionError] = useState('');
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    let active = true;
    void suiteSetup.status().then(value => { if (active) setStatus(value); }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, []);
  const checks = status ? [
    ['Business Profile', status.organisationConfigured],
    ['Owner Account', status.ownerConfigured],
    ['Factory or Branch', status.activeBranchCount > 0],
    ['Device Activation', status.deviceActivated],
    ['Subscription Verification', status.subscriptionVerified || subscription?.valid === true],
  ] as const : [];

  const verify = async (open: boolean) => {
    if (!status?.deviceActivated || checking) return;
    if (!username.trim() || !password) { setSubscriptionError('Enter your owner credentials.'); return; }
    setChecking(true);
    setSubscription(undefined);
    setSubscriptionError('');
    try {
      if (open && onOpenCatalog) onOpenCatalog(await suiteSetup.openCatalog(username.trim(), password));
      else setSubscription(await suiteSetup.verifySubscription(username.trim(), password));
    }
    catch (error) { setSubscriptionError(error instanceof Error ? error.message : 'Could not verify subscription.'); }
    finally { setPassword(''); setChecking(false); }
  };

  return <SetupPageFrame active="setup-finish" title="Review Setup" description="Check the setup information verified by Business Suite." navigate={navigate} onBack={() => navigate('setup-device')}>
    <Panel title="Setup Status">
      {failed && <p role="alert">Business Suite setup status is unavailable.</p>}
      {!failed && !status && <p role="status">Checking setup status…</p>}
      <div className="summary-list">{checks.map(([label, complete]) => <div className="summary-row" key={label}><strong>{label}</strong><StatusBadge status={complete ? 'Verified' : 'Pending'} /></div>)}</div>
      {status?.deviceActivated && <form className="setup-form-grid" onSubmit={event => { event.preventDefault(); void verify(false); }}>
        <TextField label="Owner Username or Email" value={username} onChange={setUsername} required disabled={checking} />
        <TextField label="Owner Password" type="password" value={password} onChange={setPassword} required disabled={checking} />
        <Button type="submit" disabled={checking}>{checking ? 'Checking…' : 'Check Subscription'}</Button>
        {onOpenCatalog && <Button variant="secondary" disabled={checking} onClick={() => void verify(true)}>Open Stock Workspace</Button>}
        {subscription && <p role="status">{subscription.valid ? `Verified ${subscription.planCode} subscription.` : `Subscription status: ${subscription.status}.`}</p>}
        {subscriptionError && <p role="alert" className="form-error">{subscriptionError}</p>}
      </form>}
    </Panel>
  </SetupPageFrame>;
}

export function FinishSetupPage(props: FinishSetupProps) {
  return suiteSetup.isAvailable() ? <SuiteSetupSummary navigate={props.navigate} onOpenCatalog={props.onOpenCatalog} /> : <PreviewSetupSummary {...props} />;
}

function PreviewSetupSummary({ service, navigate }: PageProps) {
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
