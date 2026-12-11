type SetupOperation = 'status' | 'company' | 'owner' | 'owner-security' | 'owner-login' | 'create-branch' | 'list-branches' | 'roles' | 'device';
type AuthOperation = 'login' | 'owner-login' | 'logout' | 'introspect';
interface BeverageBridge {
  setup(operation: SetupOperation, payload: Record<string, unknown>, ownerSession?: string): Promise<unknown>;
  auth(operation: AuthOperation, payload: Record<string, unknown>): Promise<unknown>;
  subscription(operation: 'entitlement', payload: Record<string, unknown>, session: string): Promise<unknown>;
}
export type SubscriptionStatus = { valid: boolean; status: string; expiresAt: string | null; planCode: string };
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
  async verifySubscription(username: string, password: string): Promise<SubscriptionStatus> {
    const desktop = bridge();
    const login = await desktop.auth('owner-login', { username, password }) as { token?: string };
    if (!login || typeof login.token !== 'string' || !login.token) throw new Error('Owner authentication failed');
    try {
      const result = await desktop.subscription('entitlement', {}, login.token) as SubscriptionStatus;
      if (!result || typeof result.valid !== 'boolean' || typeof result.status !== 'string' ||
          typeof result.planCode !== 'string' || (result.expiresAt !== null && typeof result.expiresAt !== 'string')) {
        throw new Error('Invalid subscription status');
      }
      return result;
    } finally {
      await desktop.auth('logout', { token: login.token }).catch(() => undefined);
    }
  }
  clearSession() { this.ownerSession = ''; }
}

export const suiteSetup = new SuiteSetupBridge();
