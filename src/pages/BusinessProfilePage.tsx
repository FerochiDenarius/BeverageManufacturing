import { useEffect, useState, type ChangeEvent, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Building2, Check, Droplets, ImagePlus, Info, Mail, MapPin, Palette, Phone, ShieldCheck, Upload } from 'lucide-react';
import type { AppRoute, PageProps } from '../domain/navigation';
import type { BusinessProfile } from '../domain/models';
import { industryIdentity, sampleBusinessProfile } from '../data/businessProfile';
import { Button, LoadingState, PreviewNote } from '../components/ui';

import { suiteSetup } from '../services/suiteSetupBridge';

const colorOptions = ['#1458c8', '#087e67', '#673ab7', '#c34c22', '#0b2c58'];

export function BusinessProfilePage({ service, navigate, notify, onBrandChange }: PageProps) {
  const inSuite = suiteSetup.isAvailable();
  const [profile, setProfile] = useState<BusinessProfile>(() => inSuite ? {
    registeredName: '', tradingName: '', businessType: sampleBusinessProfile.businessType,
    email: '', phone: '', mainPlant: '', tagline: '', brandColor: sampleBusinessProfile.brandColor,
  } : sampleBusinessProfile);
  const [logoPreview, setLogoPreview] = useState('');
  const [logoFile, setLogoFile] = useState<File>();
  const [logoError, setLogoError] = useState('');
  const [loading, setLoading] = useState(!inSuite);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (inSuite) return;
    let active = true;
    service.getBusinessProfile().then((data) => { if (active) setProfile(data); }).catch(() => {
      if (active) notify({ tone: 'error', text: 'Could not load the sample profile. The example values are shown instead.' });
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [service, notify, inSuite]);

  useEffect(() => () => { if (logoPreview) URL.revokeObjectURL(logoPreview); }, [logoPreview]);

  const update = (field: keyof BusinessProfile, value: string) => { setProfile((current) => ({ ...current, [field]: value })); if (field === 'brandColor') onBrandChange?.(value); };
  const chooseLogo = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024 || !/^image\/(png|jpeg|webp)$/.test(file.type)) {
      setLogoError('Choose a PNG, JPG or WebP image up to 2 MB.');
      event.target.value = '';
      return;
    }
    setLogoError('');
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (!profile.registeredName.trim() || !profile.tradingName.trim()) { notify({tone:'error',text:'Enter the registered and trading names.'}); return; }
    setBusy(true);
    try {
      if (inSuite) {
        const logoRef = logoFile ? await readLogo(logoFile) : '';
        await suiteSetup.saveCompany({ registeredName: profile.registeredName, tradingName: profile.tradingName, category: profile.businessType, email: profile.email, phone: profile.phone, address: profile.mainPlant, country: 'Ghana', currency: 'GHS', timezone: 'Africa/Accra', brandColor: profile.brandColor, tagline: profile.tagline, logoRef, industryProfile: industryIdentity.id });
      } else await service.saveBusinessProfile(profile);
      notify({ tone: 'info', text: 'Business profile saved.' });
      navigate('setup-owner');
    } catch (error) {
      notify({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to save the business profile.' });
    } finally { setBusy(false); }
  };

  return <div className="setup-shell" style={{ '--brand-color': profile.brandColor } as CSSProperties}>
    <SetupRail active="setup-profile" navigate={navigate} />
    <main className="setup-main">
      <header className="page-heading">
        <div className="heading-icon"><Building2 size={27} /></div>
        <div className="heading-copy"><div className="eyebrow">BUSINESS SETUP · STEP 1 OF 6</div><h1>Business Profile &amp; Branding</h1><p>Add the business details and brand identity shown across your workspace.</p></div>
        <div className="suite-badge"><ShieldCheck size={17} /> Yenkasa Business Suite</div>
      </header>
      {!inSuite && <PreviewNote><Info size={16} /><span><strong>Preview mode.</strong> Sample values are editable and kept in memory only.</span></PreviewNote>}
      {loading ? <LoadingState label="Loading sample profile…" /> : <form onSubmit={submit}>
        <div className="profile-layout">
          <section className="panel business-panel" aria-labelledby="business-details-title">
            <div className="panel-heading"><span className="panel-icon"><Building2 size={19} /></span><div><h2 id="business-details-title">Business Details</h2><p>Enter your registered and day-to-day business information.</p></div></div>
            <div className="form-grid">
              <ProfileField label="Registered Business Name" value={profile.registeredName} onChange={(value) => update('registeredName', value)} required wide />
              <ProfileField label="Trading Name" value={profile.tradingName} onChange={(value) => update('tradingName', value)} required />
              <label className="form-field"><span>Business Type <i>*</i></span><select value={profile.businessType} required onChange={(event) => update('businessType', event.target.value)}><option>Bottled water and beverages</option><option>Sachet water</option><option>Soft drinks</option><option>Juice and other beverages</option></select></label>
              <ProfileField label="Business Email" value={profile.email} onChange={(value) => update('email', value)} type="email" icon={<Mail size={16} />} required={inSuite} />
              <ProfileField label="Phone Number" value={profile.phone} onChange={(value) => update('phone', value)} icon={<Phone size={16} />} required={inSuite} />
              <ProfileField label="Main Plant Location" value={profile.mainPlant} onChange={(value) => update('mainPlant', value)} icon={<MapPin size={16} />} wide required={inSuite} />
              <ProfileField label="Short Tagline" value={profile.tagline} onChange={(value) => update('tagline', value)} wide />
            </div>
          </section>
          <aside className="brand-column">
            <section className="panel logo-panel" aria-labelledby="logo-title">
              <div className="panel-heading compact-heading"><span className="panel-icon"><ImagePlus size={19} /></span><div><h2 id="logo-title">Business Logo</h2><p>Shown on your workspace and documents.</p></div></div>
              <div className="logo-preview" aria-label="Business logo preview">{logoPreview ? <img src={logoPreview} alt="Selected business logo preview" /> : <Droplets size={46} strokeWidth={1.8} />}</div>
              <label className="upload-button"><Upload size={16} /> Choose Logo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseLogo} /></label>
              {logoPreview && <Button variant="secondary" disabled={busy} onClick={()=>{setLogoFile(undefined);setLogoPreview("");setLogoError("");}}>Remove selected logo</Button>}<p className="file-hint">PNG, JPG or WebP · up to 2 MB</p>{logoError && <p className="field-error">{logoError}</p>}
            </section>
            <section className="panel brand-panel" aria-labelledby="brand-color-title">
              <div className="panel-heading compact-heading"><span className="panel-icon"><Palette size={19} /></span><div><h2 id="brand-color-title">Brand Colour</h2><p>Choose a primary accent for the workspace.</p></div></div>
              <div className="swatches" role="group" aria-label="Choose a brand colour">{colorOptions.map((color) => <button className={`color-swatch${profile.brandColor === color ? ' selected' : ''}`} key={color} type="button" style={{ backgroundColor: color }} aria-label={`Use ${color} as brand colour`} aria-pressed={profile.brandColor === color} onClick={() => update('brandColor', color)}>{profile.brandColor === color && <Check size={17} />}</button>)}<label className="custom-color" title="Choose a custom brand colour"><input type="color" value={profile.brandColor} onChange={(event) => update('brandColor', event.target.value)} aria-label="Choose a custom brand colour" /><span>Custom</span></label></div>
              <div className="color-value"><span style={{ backgroundColor: profile.brandColor }} />{profile.brandColor.toUpperCase()}</div>
            </section>
            <section className="brand-card" aria-label="Brand preview"><div className="brand-card-label">BRAND PREVIEW</div><div className="preview-brand-row"><span className="preview-mark" style={{ backgroundColor: profile.brandColor, overflow:"hidden" }}>{logoPreview ? <img src={logoPreview} alt="" style={{width:"100%",height:"100%",objectFit:"contain"}}/> : <Droplets size={19} />}</span><span className="preview-business-name">{profile.tradingName || 'Your Business Name'}<small>{profile.businessType}</small></span></div>{profile.tagline && <p className="preview-tagline">{profile.tagline}</p>}</section>
          </aside>
        </div>
        <footer className="page-actions"><Button variant="secondary" disabled><ArrowLeft size={16} /> Back</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Continue'} <ArrowRight size={16} /></Button></footer>
      </form>}
    </main>
  </div>;
}

function readLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the logo.'));
    reader.onerror = () => reject(new Error('Could not read the logo.'));
    reader.readAsDataURL(file);
  });
}

function SetupRail({ active, navigate }: { active: AppRoute; navigate: PageProps['navigate'] }) {
  const steps: Array<{ title: string; route: AppRoute }> = [
    { title: 'Business Profile & Branding', route: 'setup-profile' }, { title: 'Owner Account', route: 'setup-owner' },
    { title: 'Factory & Branch Setup', route: 'setup-factory' }, { title: 'Roles & Permissions', route: 'setup-roles' },
    { title: 'Device Activation', route: 'setup-device' }, { title: 'Finish Setup', route: 'setup-finish' },
  ];
  const activeIndex = steps.findIndex((step) => step.route === active);
  return <aside className="setup-rail" aria-label="Business setup progress">
    <div className="brand-lockup"><span className="brand-mark"><Droplets size={27} strokeWidth={2.3} /></span><span>{industryIdentity.displayName}</span></div>
    <div className="rail-progress-label">Business Setup <span>(Step {activeIndex + 1} of 6)</span></div>
    <nav className="setup-steps">{steps.map((step, index) => <button type="button" className={`setup-step${index === activeIndex ? ' active' : ''}${''}`} key={step.route} onClick={() => navigate(step.route)} aria-current={index === activeIndex ? 'step' : undefined}><span className="step-number">{index + 1}</span><span>{step.title}</span></button>)}</nav>
    <div className="rail-note"><Droplets size={48} strokeWidth={1.4} /><span>Drinks &amp; Water<br />Manufacturing</span></div>
  </aside>;
}

export function SetupPageFrame({ active, title, description, children, navigate, onBack, onContinue, continueLabel = 'Continue' }: { active: AppRoute; title: string; description: string; children: ReactNode; navigate: PageProps['navigate']; onBack?: () => void; onContinue?: () => void; continueLabel?: string }) {
  const index = ({ 'setup-profile': 0, 'setup-owner': 1, 'setup-factory': 2, 'setup-roles': 3, 'setup-device': 4, 'setup-finish': 5 } as Record<string, number>)[active] ?? 0;
  return <div className="setup-shell"><SetupRail active={active} navigate={navigate} />
    <main className="setup-main"><header className="page-heading"><div className="heading-icon"><Building2 size={27} /></div><div className="heading-copy"><div className="eyebrow">BUSINESS SETUP · STEP {index + 1} OF 6</div><h1>{title}</h1><p>{description}</p></div><div className="suite-badge"><ShieldCheck size={17} /> Yenkasa Business Suite</div></header>{!suiteSetup.isAvailable() && <PreviewNote />}
      <div className="setup-page-content">{children}</div>
      {(onBack || onContinue) && <footer className="page-actions"><Button variant="secondary" onClick={onBack} disabled={!onBack}><ArrowLeft size={16} /> Back</Button><Button onClick={onContinue} disabled={!onContinue}>{continueLabel} <ArrowRight size={16} /></Button></footer>}
    </main>
  </div>;
}

function ProfileField({ label, value, onChange, required, wide, icon, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; wide?: boolean; icon?: ReactNode; type?: string }) {
  return <label className={`form-field${wide ? ' wide' : ''}`}><span>{label}{required && <i> *</i>}</span><span className={`input-wrap${icon ? ' has-icon' : ''}`}>{icon}<input type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} /></span></label>;
}
