import type { Branch, InventoryAdjustment, InventoryMovement, NewProduct, NewRawMaterial, Product, RawMaterial } from '../domain/models';

type SetupOperation = 'status' | 'company' | 'owner' | 'owner-security' | 'owner-login' | 'create-branch' | 'list-branches' | 'roles' | 'device' | 'list-staff' | 'create-staff';
type AuthOperation = 'login' | 'owner-login' | 'logout' | 'introspect';
interface BeverageBridge {
  setup(operation: SetupOperation, payload: Record<string, unknown>, ownerSession?: string): Promise<unknown>;
  auth(operation: AuthOperation, payload: Record<string, unknown>): Promise<unknown>;
  subscription(operation: 'entitlement', payload: Record<string, unknown>, session: string): Promise<unknown>;
  catalog(operation: string, branchId: string, payload: Record<string, unknown>, session: string): Promise<unknown>;
}
export type SubscriptionStatus = { valid: boolean; status: string; expiresAt: string | null; planCode: string; branchId?: string };
export type SuiteStaff = { id: string; fullName: string; username: string; role: string; branchName: string };
export interface CatalogSession {
  branches: Branch[];
  close(): Promise<unknown>;
  service(branchId: string): {
    getProducts(): Promise<Product[]>;
    createProduct(data: NewProduct): Promise<Product>;
    getRawMaterials(): Promise<RawMaterial[]>;
    createRawMaterial(data: NewRawMaterial): Promise<RawMaterial>;
    getInventoryMovements(): Promise<InventoryMovement[]>;
    adjustInventory(data: InventoryAdjustment): Promise<void>;
  };
}
export interface SetupStatus {
  workspaceId: string;
  industryId: string;
  organisationConfigured: boolean;
  activeBranchCount: number;
  ownerConfigured: boolean;
  deviceActivated: boolean;
  identityConfigured: boolean;
  subscriptionVerified: boolean;
  setupComplete: boolean;
}
function getBridge(): BeverageBridge | undefined {
  return (window as unknown as { desktopBridge?: { beverage?: BeverageBridge } }).desktopBridge?.beverage;
}
function bridge(): BeverageBridge {
  const value = getBridge();
  if (!value) throw new Error('Business Suite setup connection unavailable');
  return value;
}
export class SuiteSetupBridge {
  private ownerSession = '';
  isAvailable() {
    return Boolean(getBridge());
  }
  async status(): Promise<SetupStatus> {
    const result = await bridge().setup('status', {}) as SetupStatus;
    if (!result || result.industryId !== 'BEVERAGE_WATER_MANUFACTURING' ||
        !Number.isSafeInteger(result.activeBranchCount) || result.activeBranchCount < 0 ||
        [result.organisationConfigured, result.ownerConfigured, result.deviceActivated,
          result.identityConfigured, result.subscriptionVerified, result.setupComplete].some(value => typeof value !== 'boolean')) {
      throw new Error('Invalid setup status');
    }
    return result;
  }
  async saveCompany(payload: Record<string, unknown>) { return bridge().setup('company', payload, this.ownerSession); }
  async saveOwner(payload: Record<string, unknown>) { return bridge().setup('owner', payload, this.ownerSession); }
  async saveOwnerSecurity(payload: Record<string, unknown>) { return bridge().setup('owner-security', payload, this.ownerSession); }
  async login(username: string, password: string) {
    const result = await bridge().setup('owner-login', { username, password }) as { token?: string };
    if (!result || typeof result.token !== 'string' || !result.token) throw new Error('Owner authentication failed');
    this.ownerSession = result.token;
  }
  async createBranch(payload: Record<string, unknown>) { return bridge().setup('create-branch', payload, this.ownerSession); }
  async listBranches() { return bridge().setup('list-branches', {}, this.ownerSession); }
  async activateDevice(payload: Record<string, unknown>) { return bridge().setup('device', payload, this.ownerSession); }
  async roles() { return bridge().setup('roles', {}, this.ownerSession) as Promise<Array<{role: string; permissions: string[]}>>; }
  async listStaff() { return bridge().setup('list-staff', {}, this.ownerSession) as Promise<SuiteStaff[]>; }
  async createStaff(payload: { branchId: string; fullName: string; username: string; role: string; password: string }) {
    return bridge().setup('create-staff', payload, this.ownerSession) as Promise<SuiteStaff>;
  }
  private async operationalOwner(username: string, password: string) {
    const desktop = bridge();
    const login = await desktop.auth('owner-login', { username, password }) as { token?: string };
    if (!login || typeof login.token !== 'string' || !login.token) throw new Error('Owner authentication failed');
    return login.token;
  }
  private async subscription(session: string): Promise<SubscriptionStatus> {
    const result = await bridge().subscription('entitlement', {}, session) as SubscriptionStatus;
    if (!result || typeof result.valid !== 'boolean' || typeof result.status !== 'string' ||
        typeof result.planCode !== 'string' || (result.expiresAt !== null && typeof result.expiresAt !== 'string')) {
      throw new Error('Invalid subscription status');
    }
    return result;
  }
  async verifySubscription(username: string, password: string): Promise<SubscriptionStatus> {
    const token = await this.operationalOwner(username, password);
    try { return await this.subscription(token); }
    finally { await bridge().auth('logout', { token }).catch(() => undefined); }
  }
  async openCatalog(username: string, password: string): Promise<CatalogSession> {
    const token = await this.operationalOwner(username, password);
    const desktop = bridge();
    const close = () => desktop.auth('logout', { token });
    try {
      const entitlement = await this.subscription(token);
      if (!entitlement.valid) throw new Error('An active Beverage subscription is required.');
      if (typeof entitlement.branchId !== 'string' || !entitlement.branchId) throw new Error('Subscription branch is unavailable.');
      const principal = await desktop.auth('introspect', { token }) as { branch_ids?: string[] } | null;
      const branches = (await this.listBranches() as Branch[]).filter(branch =>
        branch.id === entitlement.branchId && principal?.branch_ids?.includes(branch.id));
      if (!branches.length) throw new Error('Sign in on the Owner Account page before opening a branch.');
      return { branches, close, service: (branchId) => {
        const call = <T,>(operation: string, payload: Record<string, unknown> = {}) =>
          desktop.catalog(operation, branchId, payload, token) as Promise<T>;
        return {
          getProducts: () => call('list-products'), createProduct: data => call('create-product', data),
          getRawMaterials: () => call('list-materials'), createRawMaterial: data => call('create-material', data),
          getInventoryMovements: () => call('list-movements'),
          adjustInventory: async data => { await call('adjust-stock', data); },
        };
      } };
    } catch (error) {
      await close().catch(() => undefined);
      throw error;
    }
  }
  clearSession() { this.ownerSession = ''; }
}

export const suiteSetup = new SuiteSetupBridge();
