import { suiteSetup } from './suiteSetupBridge';

const fields: Record<string, readonly string[]> = {
  'setup-profile': ['registeredName','tradingName','businessType','email','phone','mainPlant','tagline','brandColor'],
  'setup-owner': ['fullName','username','email','phone'],
  'setup-factory': ['name','location','code','manager'],
  'setup-roles': ['fullName','username','branchId','role'],
  'setup-device': ['branchId'],
  'setup-finish': [],
};
async function key(stage: string) {
  if (!Object.prototype.hasOwnProperty.call(fields, stage)) throw new Error('Invalid draft stage');
  const status = await suiteSetup.status();
  if (!status.workspaceId) throw new Error('Workspace unavailable');
  return 'beverage.setup.v1.' + encodeURIComponent(status.workspaceId) + '.' + stage;
}
function sanitize(stage: string, input: Record<string, unknown>) {
  return Object.fromEntries(fields[stage].filter(field => typeof input[field] === 'string' && (input[field] as string).length <= 4096).map(field => [field, input[field] as string]));
}
export async function saveSetupDraft(stage: string, input: Record<string, unknown>) {
  localStorage.setItem(await key(stage), JSON.stringify(sanitize(stage, input)));
}
export async function loadSetupDraft(stage: string): Promise<Record<string, string>> {
  const raw = localStorage.getItem(await key(stage));
  return raw ? sanitize(stage, JSON.parse(raw)) : {};
}
export async function clearSetupDraft(stage: string) {
  localStorage.removeItem(await key(stage));
}
