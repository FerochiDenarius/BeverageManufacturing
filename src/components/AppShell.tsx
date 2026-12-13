import {
  Archive, BadgeDollarSign, Beaker, Boxes, Building2, CreditCard, Factory,
  FileBarChart, FlaskConical, LayoutDashboard, Moon, Package, PackageSearch,
  Receipt, Settings, ShoppingCart, Sun, Truck, Users, Wallet,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { AppRoute } from '../domain/navigation';
import type { Branch } from '../domain/models';
import { routePaths } from '../domain/navigation';
import { industryIdentity } from '../data/businessProfile';

export type Theme = 'light' | 'dark';

const navigation: Array<{ label: string; route: AppRoute; icon: typeof LayoutDashboard }> = [
  { label: 'Dashboard', route: 'dashboard', icon: LayoutDashboard },
  { label: 'Products', route: 'products', icon: Package },
  { label: 'Raw Materials', route: 'raw-materials', icon: Archive },
  { label: 'Production', route: 'production', icon: Factory },
  { label: 'Quality Control', route: 'quality', icon: FlaskConical },
  { label: 'Inventory', route: 'inventory', icon: Boxes },
  { label: 'Purchasing', route: 'purchasing', icon: ShoppingCart },
  { label: 'Sales', route: 'sales', icon: Receipt },
  { label: 'Cashier', route: 'cashier', icon: CreditCard },
  { label: 'Distribution', route: 'distribution', icon: Truck },
  { label: 'Customers', route: 'customers', icon: Users },
  { label: 'Suppliers', route: 'suppliers', icon: Building2 },
  { label: 'Expenses', route: 'expenses', icon: Wallet },
  { label: 'Financials', route: 'finance', icon: BadgeDollarSign },
  { label: 'Reports', route: 'reports', icon: FileBarChart },
  { label: 'Staff', route: 'staff', icon: Users },
  { label: 'Settings', route: 'settings', icon: Settings },
];

const titles: Record<AppRoute, string> = {
  'setup-profile': 'Business Profile & Branding', 'setup-factory': 'Factory & Branch Setup', 'setup-owner': 'Owner Account Setup',
  'setup-roles': 'Roles & Permissions', 'setup-device': 'Device Activation', 'setup-finish': 'Finish Setup',
  'branch-login': 'Staff Login', 'owner-login': 'Owner Login',
  dashboard: 'Dashboard', products: 'Products', 'raw-materials': 'Raw Materials', production: 'Production',
  quality: 'Quality Control', inventory: 'Inventory', purchasing: 'Purchasing', sales: 'Sales', cashier: 'Cashier',
  distribution: 'Distribution', customers: 'Customers', suppliers: 'Suppliers', expenses: 'Expenses', finance: 'Financials',
  staff: 'Staff Management', reports: 'Reports', settings: 'Settings',
};

export function AppShell({ route, theme, onThemeChange, children, branches, selectedBranchId, onBranchChange, organizationName, onSignOut }: { route: AppRoute; theme: Theme; onThemeChange: (theme: Theme) => void; children: ReactNode; branches?: Branch[]; selectedBranchId?: string; onBranchChange?: (id: string) => void; organizationName?: string; onSignOut?: () => void }) {
  const [branch, setBranch] = useState('Oyarifa Plant');
  return <div className="operations-shell">
    <aside className="operations-sidebar">
      <a className="operations-brand" href={`#${routePaths.dashboard}`}>
        <span className="brand-mark"><Beaker size={23} /></span>
        <span>Drinks &amp; Water<small>Manufacturing</small></span>
      </a>
      <nav className="operations-nav" aria-label="Main navigation">
        {navigation.map(({ label, route: target, icon: Icon }, index) => <a key={target} href={`#${routePaths[target]}`} className={`nav-link${route === target ? ' active' : ''}${index === 1 || index === 6 || index === 10 || index === 14 ? ' nav-break' : ''}`} aria-current={route === target ? 'page' : undefined}>
          <Icon size={17} strokeWidth={1.9} /><span>{label}</span>
        </a>)}
      </nav>
      <div className="sidebar-preview"><span className="preview-dot" /> {onSignOut ? 'Authenticated workspace' : 'Preview data · local only'}</div>
    </aside>

    <div className="operations-main">
      <header className="operations-topbar">
        <div className="topbar-title"><span className="topbar-menu"><PackageSearch size={20} /></span><h1>{titles[route]}</h1></div>
        <div className="topbar-actions">
          <label className="branch-picker"><span>Branch</span>{branches ? <select value={selectedBranchId} onChange={(event) => onBranchChange?.(event.target.value)}>{branches.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select> : <select value={branch} onChange={(event) => setBranch(event.target.value)}><option>Oyarifa Plant</option><option>Dodowa Depot</option><option>All Branches</option></select>}</label>
          <button className="icon-button theme-toggle" type="button" aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`} onClick={() => onThemeChange(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}</button>
          {onSignOut ? <><div className="user-chip"><span className="user-avatar">{organizationName?.slice(0, 1).toUpperCase() || 'B'}</span><span><strong>{organizationName || 'Beverage Manufacturing'}</strong><small>Authorized account</small></span></div><button type="button" className="button secondary" onClick={onSignOut}>Sign Out</button></> : <div className="user-chip"><span className="user-avatar">BK</span><span><strong>Bright Kofi</strong><small>Owner preview</small></span></div>}
        </div>
      </header>
      <main className="operations-content">{children}</main>
      <footer className="operations-footer">{industryIdentity.displayName} <span>·</span> {onSignOut ? 'Authenticated workspace' : 'Frontend preview'}</footer>
    </div>
  </div>;
}
