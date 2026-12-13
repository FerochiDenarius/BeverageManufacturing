export type AppRoute =
  | 'setup-profile' | 'setup-factory' | 'setup-owner' | 'setup-roles' | 'setup-device' | 'setup-finish'
  | 'branch-login' | 'owner-login'
  | 'dashboard' | 'products' | 'raw-materials' | 'production' | 'quality' | 'inventory'
  | 'purchasing' | 'sales' | 'cashier' | 'distribution' | 'customers' | 'suppliers'
  | 'expenses' | 'finance' | 'staff' | 'reports' | 'settings';

export const routePaths: Record<AppRoute, string> = {
  'setup-profile': '/setup/profile', 'setup-factory': '/setup/factory', 'setup-owner': '/setup/owner',
  'setup-roles': '/setup/roles', 'setup-device': '/setup/device', 'setup-finish': '/setup/finish',
  'branch-login': '/login/branch', 'owner-login': '/login/owner',
  dashboard: '/dashboard', products: '/products', 'raw-materials': '/raw-materials', production: '/production',
  quality: '/quality', inventory: '/inventory', purchasing: '/purchasing', sales: '/sales', cashier: '/cashier',
  distribution: '/distribution', customers: '/customers', suppliers: '/suppliers', expenses: '/expenses',
  finance: '/finance', staff: '/staff', reports: '/reports', settings: '/settings',
};

export function routeFromHash(hash: string): AppRoute {
  const path = hash.replace(/^#/, '') || routePaths['setup-profile'];
  return (Object.entries(routePaths).find(([, value]) => value === path)?.[0] as AppRoute | undefined) ?? 'dashboard';
}

export type ToastMessage = { tone: 'success' | 'error' | 'info'; text: string };
export type PageProps = {
  service: import('../services/industryService').DrinksIndustryService;
  navigate: (route: AppRoute) => void;
  notify: (message: ToastMessage) => void;
  onBrandChange?: (color: string) => void;
  recordsUnavailable?: boolean;
};
