import { normalizeContactPhone } from './phonePlan';

export interface ContactQrUser {
  id: string;
  phone?: string;
  name?: string;
}

export interface ParsedContactQr {
  id?: string;
  phone?: string;
  name?: string;
}

const CONTACT_ORIGIN = 'https://egchat-v2.vercel.app';
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const onlyKeys = (value: Record<string, unknown>, keys: string[]) =>
  Object.keys(value).every(key => keys.includes(key));

function contactFields(id: unknown, phone: unknown, name: unknown): ParsedContactQr | null {
  if ([id, phone, name].some(value => value !== undefined && typeof value !== 'string')) return null;
  const contactId = (id as string | undefined)?.trim() || undefined;
  const contactName = (name as string | undefined)?.trim() || undefined;
  const rawPhone = (phone as string | undefined)?.trim() || undefined;
  if (contactId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(contactId)) return null;
  if (contactName && (contactName.length > 200 || /[\u0000-\u001f\u007f]/.test(contactName))) return null;
  const contactPhone = rawPhone ? normalizeContactPhone(rawPhone) : undefined;
  if (rawPhone && !contactPhone) return null;
  if (!contactId && !contactPhone) return null;
  if (contactName) encodeURIComponent(contactName);
  return { id: contactId?.toLowerCase(), phone: contactPhone || undefined, name: contactName };
}

export function parseContactQr(raw: string): ParsedContactQr | null {
  if (typeof raw !== 'string' || raw.length > 8192) return null;
  const text = raw.trim();
  try {
    if (text.startsWith('{')) {
      const payload: unknown = JSON.parse(text);
      if (!isRecord(payload) || payload.app !== 'EGCHAT') return null;
      if (payload.type === 'contact') {
        if (payload.v !== 1 || !onlyKeys(payload, ['type', 'app', 'v', 'user']) || !isRecord(payload.user)) return null;
        if (!onlyKeys(payload.user, ['id', 'phone', 'name'])) return null;
        return contactFields(payload.user.id, payload.user.phone, payload.user.name);
      }
      if (payload.type === 'egchat_contact' && payload.version === '2.0.0') {
        if (!onlyKeys(payload, ['type', 'app', 'version', 'userId', 'userPhone', 'userName', 'timestamp', 'uniqueId'])) return null;
        if (payload.timestamp !== undefined && (typeof payload.timestamp !== 'string' || !Number.isFinite(Date.parse(payload.timestamp)))) return null;
        if (payload.uniqueId !== undefined && (typeof payload.uniqueId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(payload.uniqueId))) return null;
        return contactFields(payload.userId, payload.userPhone, payload.userName);
      }
      return null;
    }
    if (/[\s\\]/.test(text)) return null;
    const userLink = text.match(/^egchat:\/\/user\/([^/?#]+)$/);
    if (userLink) return contactFields(decodeURIComponent(userLink[1]), undefined, undefined);
    if (!text.startsWith(`${CONTACT_ORIGIN}/add?`) || text.includes('#')) return null;
    const query = text.slice(`${CONTACT_ORIGIN}/add?`.length);
    decodeURIComponent(query.replace(/\+/g, ' '));
    const params = new URLSearchParams(query);
    const seen = new Set<string>();
    let valid = true;
    params.forEach((_, key) => {
      if (!['id', 'phone', 'name'].includes(key) || seen.has(key)) valid = false;
      seen.add(key);
    });
    if (!valid) return null;
    return contactFields(params.get('id') ?? undefined, params.get('phone') ?? undefined, params.get('name') ?? undefined);
  } catch {
    return null;
  }
}

export function buildContactQrPayload(user: ContactQrUser): string {
  return JSON.stringify({
    type: 'contact',
    app: 'EGCHAT',
    v: 1,
    user: {
      id: user.id,
      phone: user.phone || '',
      name: user.name || '',
    },
  });
}

/** Enlace web (paridad App.tsx) para escáneres externos */
export function buildContactQrUrl(user: ContactQrUser): string {
  const phone = encodeURIComponent(user.phone || '');
  const name = encodeURIComponent(user.name || '');
  const id = encodeURIComponent(user.id);
  return `${CONTACT_ORIGIN}/add?phone=${phone}&name=${name}&id=${id}`;
}
