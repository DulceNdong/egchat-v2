import * as Contacts from 'expo-contacts';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { authAPI, contactsAPI, getToken } from '../api';
import { t as tr, getLanguage } from '../translations';
import { normalizeContactPhone } from '../utils/phonePlan';

const LAST_SYNC_KEY = 'egchat_contacts_last_sync';
const SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;
const PAGE_SIZE = 500;
const BATCH_SIZE = 200;
const inFlight = new Map<string, { forced: boolean; promise: Promise<SyncResult> }>();

export interface SyncResult {
  newContacts: number;
  totalFound: number;
  /** Contactos leídos sólo para ofrecer una invitación; nunca se almacenan. */
  invitableContacts: Array<{ name: string; phone: string }>;
  permissionDenied: boolean;
  permissionLimited: boolean;
  unsupported: boolean;
}

const emptyResult = (): SyncResult => ({
  newContacts: 0,
  totalFound: 0,
  invitableContacts: [],
  permissionDenied: false,
  permissionLimited: false,
  unsupported: false,
});

const lastSyncKey = (userId: string) => `${LAST_SYNC_KEY}:${userId}`;

async function currentUserId(): Promise<string | null> {
  const user = await authAPI.me();
  return user?.id == null || String(user.id).trim() === '' ? null : String(user.id);
}

async function readLastSyncTime(userId: string): Promise<Date | null> {
  try {
    // Nunca se lee ni se migra la clave global antigua: no tiene propietario.
    const ts = await AsyncStorage.getItem(lastSyncKey(userId));
    if (!ts || !/^\d+$/.test(ts)) return null;
    const date = new Date(Number(ts));
    return Number.isFinite(date.getTime()) ? date : null;
  } catch {
    // Un fallo de lectura de caché permite reintentar; los errores API se lanzan.
    return null;
  }
}

const isDue = (last: Date | null) => !last || Date.now() - last.getTime() >= SYNC_INTERVAL_MS;

/** Última sincronización completa del usuario actual; sin sesión/caché, null. */
export async function getLastSyncTime(): Promise<Date | null> {
  if (Platform.OS === 'web') return null;
  const userId = await currentUserId();
  return userId ? readLastSyncTime(userId) : null;
}

/** Sin sesión o en web, false. Los fallos de authAPI.me se propagan. */
export async function shouldSync(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const userId = await currentUserId();
  return userId ? isDue(await readLastSyncTime(userId)) : false;
}

function canReadContacts(permission: Contacts.ContactsPermissionResponse): boolean {
  return permission.accessPrivileges !== 'none'
    && (permission.status === 'granted' || permission.accessPrivileges === 'limited');
}

async function syncForUser(userId: string, force: boolean, token: string): Promise<SyncResult> {
  const result = emptyResult();
  const checkSession = async () => {
    if (await getToken() !== token) throw new Error(tr('ctsFlowSessionRequired'));
  };
  let permission = await Contacts.getPermissionsAsync();
  // Solo una acción explícita puede provocar un prompt nativo.
  if (force && !canReadContacts(permission) && permission.canAskAgain !== false) {
    permission = await Contacts.requestPermissionsAsync();
  }
  result.permissionLimited = permission.accessPrivileges === 'limited';
  if (!canReadContacts(permission)) {
    result.permissionDenied = true;
    return result;
  }

  // Consultar permisos incluso con caché reciente para reflejar revocaciones.
  if (!force && !isDue(await readLastSyncTime(userId))) return result;

  const phoneMap = new Map<string, string>();
  let pageOffset = 0;
  while (true) {
    const page = await Contacts.getContactsAsync({
      fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name],
      pageSize: PAGE_SIZE,
      pageOffset,
    });
    if (!Array.isArray(page.data) || (page.hasNextPage && page.data.length === 0)) {
      throw new Error(tr('ctsFlowSyncError'));
    }
    for (const contact of page.data) {
      const name = contact.name?.trim()
        || [contact.firstName, contact.lastName].filter(Boolean).join(' ').trim()
        || tr('mznNoName');
      for (const phone of contact.phoneNumbers || []) {
        const normalized = normalizeContactPhone(phone.number || '');
        if (normalized && !phoneMap.has(normalized)) phoneMap.set(normalized, name);
      }
    }
    if (!page.hasNextPage) break;
    pageOffset += PAGE_SIZE;
  }

  const phones = Array.from(phoneMap.keys());
  const foundById = new Map<string, { phone: string; nickname: string }>();
  for (let offset = 0; offset < phones.length; offset += BATCH_SIZE) {
    await checkSession();
    const response = await contactsAPI.sync(phones.slice(offset, offset + BATCH_SIZE), token);
    if (!Array.isArray(response?.found)) throw new Error(tr('ctsFlowSyncError'));
    for (const contact of response.found) {
      if (!contact || typeof contact.user_id !== 'string' || !contact.user_id.trim()
        || typeof contact.phone !== 'string') {
        throw new Error(tr('ctsFlowSyncError'));
      }
      const phone = normalizeContactPhone(contact.phone);
      // Coincidencia completa, nunca por los últimos dígitos. No agregar self.
      if (!phone || !phoneMap.has(phone) || contact.user_id === userId) continue;
      if (!foundById.has(contact.user_id)) {
        foundById.set(contact.user_id, { phone, nickname: phoneMap.get(phone)! });
      }
    }
  }
  result.totalFound = foundById.size;
  const registeredPhones = new Set(Array.from(foundById.values(), contact => contact.phone));
  result.invitableContacts = Array.from(phoneMap.entries())
    .filter(([phone]) => !registeredPhones.has(phone))
    .map(([phone, name]) => ({ phone, name }));

  if (foundById.size > 0) {
    await checkSession();
    const existing = await contactsAPI.getAll(token);
    if (!Array.isArray(existing)) throw new Error(tr('ctsFlowSyncError'));
    const existingIds = new Set(existing.map(contact => String(contact.contact_user_id)));
    for (const [id, contact] of foundById) {
      if (existingIds.has(id)) continue;
      await checkSession();
      const added = await contactsAPI.add(id, contact.phone, contact.nickname.slice(0, 100), token);
      if (!added || String(added.contact_user_id) !== id) {
        throw new Error(tr('ctsFlowSyncError'));
      }
      existingIds.add(id);
      result.newContacts++;
    }
  }

  // Un fallo parcial no debe impedir el siguiente reintento.
  await checkSession();
  await AsyncStorage.setItem(lastSyncKey(userId), Date.now().toString());
  return result;
}

// Solo force=true puede solicitar permisos o ignorar la caché diaria.
export async function syncPhoneContacts(force = false): Promise<SyncResult> {
  if (Platform.OS === 'web') return { ...emptyResult(), unsupported: true };
  const token = await getToken();
  const userId = await currentUserId();
  if (!userId || !token || await getToken() !== token) throw new Error(tr('ctsFlowSessionRequired'));

  const active = inFlight.get(userId);
  if (active) {
    if (force && !active.forced) {
      await active.promise;
      if (await getToken() !== token) throw new Error(tr('ctsFlowSessionRequired'));
      return syncPhoneContacts(true);
    }
    return active.promise;
  }
  const pending = syncForUser(userId, force, token).finally(() => inFlight.delete(userId));
  inFlight.set(userId, { forced: force, promise: pending });
  return pending;
}

/** Verifica acceso a contactos (incluido limitado) sin solicitar permisos. */
export async function hasContactsPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return canReadContacts(await Contacts.getPermissionsAsync());
  } catch {
    return false;
  }
}

/**
 * Formatea el tiempo relativo de la última sincronización.
 */
export function formatLastSync(date: Date | null): string {
  if (!date) return tr('ctsFlowNever');
  const ms = Date.now() - date.getTime();
  const h = Math.floor(ms / 3600000);
  const m = Math.floor(ms / 60000);

  if (m < 1) return tr('xtHaceUnMomento');
  if (m < 60) return tr('ctsFlowMinutesAgo').replace('{count}', String(m));
  if (h < 24) return tr('ctsFlowHoursAgo').replace('{count}', String(h));
  const locales = { ES: 'es-ES', FR: 'fr-FR', EN: 'en-US', PT: 'pt-PT' };
  return date.toLocaleDateString(locales[getLanguage()], { day: 'numeric', month: 'short' });
}
