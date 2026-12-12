import './beverage-login.css';
import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, CircleHelp, Eye, EyeOff, Factory, Laptop, Plus, Shield, ShieldCheck, UserRound, Users } from 'lucide-react';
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
    if (!name.trim() || !location.trim() || !code.trim() || !manager.trim()) { setError('Enter a factory or branch name, location, code and manager.'); return; }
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
        {status?.ownerConfigured && <Button variant="secondary" onClick={() => navigate('branch-login')}>Branch Manager / Employee Login</Button>}
        {draft.ownerName && <p className="muted-caption">Current draft: {draft.ownerName}</p>}
      </div>
    </form>
  </SetupPageFrame>;
}

type BranchLoginSession = {
  token: string;
  branchId?: string;
  branchName?: string;
  deviceScope?: string;
  authorizedBranches?: Branch[];
  role?: string;
  activationRequired: boolean;
};

function BeverageLoginCard({owner,username,password,setUsername,setPassword,showPassword,togglePassword,busy,error,login,switchMode}:{owner:boolean;username:string;password:string;setUsername:(v:string)=>void;setPassword:(v:string)=>void;showPassword:boolean;togglePassword:()=>void;busy:boolean;error:string;login:(e:FormEvent)=>void;switchMode:()=>void}) {
  return <main className="beverage-login-page">
    <div className="beverage-login-options">
      <nav className="beverage-login-tabs" aria-label="Account type">
        <button type="button" aria-pressed={owner} disabled={busy} onClick={()=>{if(!owner)switchMode();}}>Owner Login</button>
        <button type="button" aria-pressed={!owner} disabled={busy} onClick={()=>{if(owner)switchMode();}}>Staff Login</button>
      </nav>
      <section className="beverage-login-card">
        <div className="beverage-login-brand"><Factory size={30}/><span>Yenkasa Business Suite<small>Drinks &amp; Water Manufacturing</small></span></div>
        <h2>{owner?'Headquarters Owner Login':'Manager / Employee Login'}</h2>
        <p>{owner?'Sign in to manage your manufacturing business.':'Sign in to access your assigned branch.'}</p>
        <form onSubmit={login}>
          <label>Username or Email<input autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} required disabled={busy}/></label>
          <label>Password<span className="beverage-password"><Shield size={17}/><input type={showPassword?'text':'password'} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required disabled={busy}/><button type="button" aria-label={showPassword?'Hide password':'Show password'} disabled={busy} onClick={togglePassword}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>
          {error&&<p role="alert" className="form-error">{error}</p>}
          <Button type="submit" disabled={busy||!username.trim()||!password}>{busy?'Signing in…':'Sign in to Beverage Manufacturing'}</Button>
        </form>
      </section>
    </div>
  </main>;
}

export function OwnerLoginPage({ navigate, onOpenCatalog }: PageProps & { onOpenCatalog: (session: CatalogSession) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const login = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !username.trim() || !password) return;
    setBusy(true); setError('');
    try { onOpenCatalog(await suiteSetup.openCatalog(username.trim(), password)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Owner login failed.'); }
    finally { setPassword(''); setBusy(false); }
  };
  return <BeverageLoginCard owner username={username} password={password} setUsername={setUsername} setPassword={setPassword} showPassword={showPassword} togglePassword={()=>setShowPassword(v=>!v)} busy={busy} error={error} login={login} switchMode={()=>navigate('branch-login')}/>;
}

export function BranchLoginPage({ navigate, notify, onOpenCatalog }: PageProps & {
  onOpenCatalog: (session: CatalogSession) => void;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [session, setSession] = useState<BranchLoginSession>();
  const [activation, setActivation] = useState<Awaited<ReturnType<typeof suiteSetup.activationStatus>>>();
  const [enrollmentToken, setEnrollmentToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const openBranch = async (token: string, branchId: string, branchName: string) => {
    onOpenCatalog(await suiteSetup.openBranchCatalog(token, branchId, branchName));
  };
  const openHeadquarters = async (token: string, branches: Branch[]) => {
    onOpenCatalog(await suiteSetup.openHeadquartersCatalog(token, branches));
  };

  const login = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !username.trim() || !password) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await suiteSetup.loginBranch(username.trim(), password);
      setPassword('');
      if (result.activationRequired) {
        setSession(result);
        setActivation(await suiteSetup.activationStatus(result.token));
      } else if (result.deviceScope === 'HEADQUARTERS') {
        await openHeadquarters(result.token, result.authorizedBranches || []);
      } else {
        await openBranch(result.token, result.branchId || '', result.branchName || 'Assigned Branch');
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Branch login failed.'); }
    finally { setPassword(''); setBusy(false); }
  };

  const activate = async () => {
    if (!session || !activation || busy || activation.revoked) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await suiteSetup.activateBranchDevice(session.token, enrollmentToken.trim());
      if (!result.dashboardAllowed || !result.token) {
        setMessage(result.message || 'Registration is pending. Connect to the Developer Console and retry.');
        return;
      }
      setEnrollmentToken(''); setShowToken(false);
      if (activation.deviceScope === 'HEADQUARTERS') {
        await openHeadquarters(result.token, activation.authorizedBranches);
        notify({ tone: 'success', text: 'This device is activated for Headquarters.' });
      } else {
        await openBranch(result.token, activation.branchId, activation.branchName);
        notify({ tone: 'success', text: `This device is activated for ${activation.branchName}.` });
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Device activation failed.'); }
    finally { setBusy(false); }
  };

  const cancel = async () => {
    if (session?.token) await suiteSetup.logoutIndustry(session.token).catch(() => undefined);
    setSession(undefined); setActivation(undefined); setPassword(''); setEnrollmentToken('');
    navigate('branch-login');
  };

  if (!session || !activation) return <BeverageLoginCard owner={false} username={username} password={password} setUsername={setUsername} setPassword={setPassword} showPassword={showPassword} togglePassword={()=>setShowPassword(v=>!v)} busy={busy} error={error} login={login} switchMode={()=>navigate('owner-login')}/>;

  const info = activation.deviceInformation;
  const headquarters = activation.deviceScope === 'HEADQUARTERS';
  const locationLabel = headquarters ? 'Headquarters' : 'Assigned Branch';
  return <SetupPageFrame active="setup-device" title={`Activate ${headquarters ? 'Headquarters' : 'Branch'} Workstation`} description={headquarters ? 'Your authenticated account is associated with Headquarters.' : 'Your authenticated account is restricted to its assigned branch.'} navigate={navigate} onBack={() => void cancel()}>
    <div className="setup-columns">
      <Panel title={`Authenticated ${headquarters ? 'Headquarters' : 'Branch'} and Device`} description="Location is read from your authenticated account and cannot be changed here.">
        <dl className="device-details">
          <div><dt>Organization</dt><dd>{activation.organizationName}</dd></div>
          <div><dt>{locationLabel}</dt><dd>{headquarters ? activation.registeredLocation || 'Headquarters' : activation.branchName}</dd></div>
          <div><dt>Workstation Role</dt><dd>{activation.role.replace(/_/g, ' ')}</dd></div>
          <div><dt>Device Name</dt><dd>{info.hostname || 'Unavailable'}</dd></div>
          <div><dt>Installation ID</dt><dd>{activation.installationId}</dd></div>
          <div><dt>Operating System</dt><dd>{info.operating_system} {info.operating_system_version}</dd></div>
          <div><dt>Architecture</dt><dd>{info.architecture}</dd></div>
          <div><dt>MAC Address</dt><dd>{info.mac_address || 'Unavailable'}</dd></div>
          <div><dt>Local IP Address</dt><dd>{info.local_ip_address || 'Unavailable'}</dd></div>
          <div><dt>Application Version</dt><dd>{info.application_version || 'Unavailable'}</dd></div>
          <div><dt>Developer Console</dt><dd><StatusBadge status={activation.revoked ? 'REVOKED' : activation.registered ? activation.accountAuthorized ? 'REGISTERED' : 'ACCOUNT NOT AUTHORIZED' : 'NOT REGISTERED'} /></dd></div>
        </dl>
      </Panel>
      <Panel title={`${headquarters ? 'Headquarters' : 'Branch'} Device Activation`} description="Dashboard access remains blocked until device and account authorization succeed.">
        {activation.revoked && <p className="form-error" role="alert">This installation was revoked. Contact an authorized company administrator.</p>}
        {!activation.registered && <>
          <label className="field" htmlFor="branch-enrollment-token"><span>Enrollment Token</span></label>
          <div className="enrollment-token-row">
            <input id="branch-enrollment-token" aria-label="Enrollment token" type={showToken ? 'text' : 'password'} autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={busy} value={enrollmentToken} onChange={event => setEnrollmentToken(event.target.value)} placeholder="Enter the token issued by Yenkasa" />
            <button type="button" className="button secondary" aria-label={showToken ? 'Hide enrollment token' : 'Show enrollment token'} onClick={() => setShowToken(value => !value)}>{showToken ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
          <p className="muted-caption">This token registers the installation for {headquarters ? 'Headquarters' : 'your assigned branch'}. Existing secure installation credentials may be reused.</p>
        </>}
        {activation.registered && !activation.accountAuthorized && <p>This device is already registered. Confirm this account’s authorization for {headquarters ? 'Headquarters' : 'the assigned branch'}.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p role="status" className="activation-message">{message}</p>}
        <div className="setup-actions device-activation-actions">
          <Button variant="secondary" disabled={busy} onClick={() => void cancel()}>Cancel &amp; Logout</Button>
          <Button disabled={busy || activation.revoked} onClick={() => void activate()}>{busy ? 'Activating…' : activation.registered ? 'Activate My Account' : 'Save & Activate Device'}</Button>
        </div>
      </Panel>
    </div>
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
      setSaveError('Enter the name, username, work location, role and a password of at least 8 characters.');
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      const created = await suiteSetup.createStaff({ branchId: branchId === 'HEADQUARTERS' ? '' : branchId, role, fullName: fullName.trim(), username: username.trim(), password });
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
          <label className="field"><span>Work Location</span><select value={branchId} onChange={event => setBranchId(event.target.value)} required disabled={saving}>
            <option value="">Select an active branch</option>
            <option value="HEADQUARTERS">Headquarters</option>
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
  const [status, setStatus] = useState<SetupStatus>();

  const [activated, setActivated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [enrollmentToken, setEnrollmentToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    suiteSetup.status().then(value => {
      setStatus(value);
      setActivated(value.deviceActivated && value.headquartersAccountAuthorized === true);
    }).catch(reason => setError(reason instanceof Error ? reason.message : 'Unable to retrieve installation status. Sign in as owner first.'))
      .finally(() => setLoading(false));
  }, []);
  const activate = async () => {
    if (busy || !status || activated || status.deviceRegistrationStatus === 'REVOKED') return;
    setBusy(true); setError('');
    try {
      const result = await suiteSetup.activateDevice({
        branchId: '', deviceScope: 'HEADQUARTERS', deviceType: 'Desktop', validity: 'Permanent',
        deviceRole: 'Headquarters Workstation', enrollmentToken: enrollmentToken.trim(),
      }) as { registrationStatus?: string; registrationError?: string; message?: string };
      const refreshed = await suiteSetup.status();
      setStatus(refreshed);
      setActivated(refreshed.deviceActivated && refreshed.headquartersAccountAuthorized === true);
      if (!refreshed.deviceActivated || refreshed.headquartersAccountAuthorized !== true) {
        setMessage(result.message || 'Registration is pending. Connect to the Developer Console and retry.');
        return;
      }
      setEnrollmentToken(''); setShowToken(false);
      setMessage('Headquarters device activation verified.');
      notify({ tone: 'success', text: 'Headquarters device activation verified.' });

    } catch (e) { setError(e instanceof Error ? e.message : 'Device activation failed'); }
    finally { setBusy(false); }
  };
  const info = status?.deviceInformation;
  const registration = status?.deviceRegistrationStatus || 'NOT_REGISTERED';
  const accountOnly = registration === 'REGISTERED' && !activated;
  const operatingSystem = info?.operating_system
    ? `${info.operating_system.toLowerCase() === 'darwin' ? 'macOS' : info.operating_system} ${info.operating_system_version || ''}`.trim()
    : 'Detecting…';
  return <SetupPageFrame active="setup-device" title="Headquarters Device Activation" description="Register this installation as the company Headquarters workstation." navigate={navigate} onBack={() => navigate('setup-roles')} onContinue={activated && !busy ? () => navigate('setup-finish') : undefined} continueLabel="Review Finish Setup">
    <div className="setup-columns">
      <Panel title="Detected Device Information" description="Automatically captured by Business Suite on this installation.">
        <dl className="device-details">
          <div><dt>Device Name</dt><dd>{info?.hostname || 'Detecting…'}</dd></div>
          <div><dt>Installation ID</dt><dd>{info?.installation_id || 'Detecting…'}</dd></div>
          <div><dt>Operating System</dt><dd>{operatingSystem}</dd></div>
          <div><dt>Architecture</dt><dd>{info?.architecture || 'Detecting…'}</dd></div>
          <div><dt>MAC Address</dt><dd>{info?.mac_address || 'Unavailable'}</dd></div>
          <div><dt>Local IP Address</dt><dd>{info?.local_ip_address || 'Unavailable'}</dd></div>
          <div><dt>Application Version</dt><dd>{info?.application_version || 'Unavailable'}</dd></div>
          <div><dt>Organization</dt><dd>{status?.organizationName || 'Loading…'}</dd></div>
          <div><dt>Registered Location</dt><dd>Headquarters</dd></div>
          <div><dt>Workstation Role</dt><dd>Headquarters Workstation</dd></div>
        </dl>
        <div className="device-registration-state"><ShieldCheck size={18} /><span>Developer Console Registration</span><StatusBadge status={registration} /></div>
      </Panel>
      <Panel title="Headquarters Workstation" description="This computer is associated with the company authority, not a branch.">
        {loading && <p role="status">Checking this installation…</p>}
        {registration !== 'REGISTERED' && <>
          <label className="field" htmlFor="beverage-enrollment-token"><span>Enrollment Token</span></label>
          <div className="enrollment-token-row">
            <input id="beverage-enrollment-token" aria-label="Enrollment token" type={showToken ? 'text' : 'password'} autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={busy} value={enrollmentToken} onChange={event => setEnrollmentToken(event.target.value)} placeholder="Enter the token issued by Yenkasa" />
            <button type="button" className="button secondary" aria-label={showToken ? 'Hide enrollment token' : 'Show enrollment token'} onClick={() => setShowToken(value => !value)}>{showToken ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
          <p className="muted-caption">A new installation requires a valid token. A registered installation may reuse its securely stored credentials.</p>
        </>}
        {accountOnly && <p>This Headquarters installation is already registered. Activate the owner account on this device without enrolling a second installation.</p>}
        {registration === 'REVOKED' && <p className="form-error" role="alert">This installation was revoked. Contact an authorized company administrator.</p>}

        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p role="status" className="activation-message">{message}</p>}
        <div className="setup-actions device-activation-actions">
          <Button variant="secondary" disabled={busy} onClick={() => void suiteSetup.logout().finally(() => navigate('setup-owner'))}><Laptop size={16} />Cancel &amp; Logout</Button>
          <Button disabled={loading || busy || activated || registration === 'REVOKED'} onClick={() => void activate()}>
            <ShieldCheck size={17} />{busy ? 'Activating…' : activated ? 'Activated' : accountOnly ? 'Activate My Account' : 'Save & Activate Device'}
          </Button>
        </div>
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

  const readyToContinue = Boolean(status?.organisationConfigured && status.ownerConfigured &&
    status.activeBranchCount > 0 && status.deviceActivated && subscription?.valid);
  const verify = async (open: boolean) => {
    if (!status?.deviceActivated || checking || (open && !readyToContinue)) return;
    if (!username.trim() || !password) { setSubscriptionError('Enter your owner credentials.'); return; }
    setChecking(true);
    if (!open) setSubscription(undefined);
    setSubscriptionError('');
    try {
      if (open && onOpenCatalog) onOpenCatalog(await suiteSetup.openCatalog(username.trim(), password));
      else setSubscription(await suiteSetup.verifySubscription(username.trim(), password));
    }
    catch (error) {
      setSubscription(undefined);
      setPassword('');
      setSubscriptionError(error instanceof Error
        ? error.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
        : 'Could not verify subscription.');
    }
    finally { setChecking(false); }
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
        {onOpenCatalog && <Button variant="secondary" disabled={checking || !readyToContinue} onClick={() => void verify(true)}>Continue</Button>}
        {subscription && <p role="status">{subscription.valid
          ? `${subscription.status === 'TRIAL' ? 'Trial' : subscription.planCode + ' subscription'} verified${subscription.expiresAt ? ' until ' + new Date(subscription.expiresAt).toLocaleDateString() : ''}.`
          : `Subscription status: ${subscription.status}.`}</p>}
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
