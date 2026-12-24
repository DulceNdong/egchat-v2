// ══════════════════════════════════════════════════════════════════
// EGCHAT Mobile API Client
// Idéntico al web pero adaptado a React Native
// ══════════════════════════════════════════════════════════════════
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import SessionManager from './sessionManager';
import { saveLocalProfile, getLocalProfile } from './utils/profileEvents';
import { t as tr } from './translations';
import { assertMoneyOperationAllowed } from './config/walletConfig';

const PRODUCTION_API_URL = 'https://egchat-api-xlxj.onrender.com';

const BASE = (() => {
  const url = (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/$/, '');
  // `.env.local` se usa para desarrollo en el Mac, pero una OTA publicada
  // desde ese equipo puede llevar localhost incrustado. En un teléfono,
  // localhost es el propio dispositivo y el inicio de sesión nunca alcanza
  // el backend. Una build de producción siempre debe usar la API pública.
  const pointsToLocalMachine = /^https?:\/\/(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0)(?::\d+)?(?:\/|$)/i.test(url);
  if (!url || (!__DEV__ && pointsToLocalMachine)) return PRODUCTION_API_URL;
  return url;
})();

// ── Token seguro (SecureStore en nativo, localStorage en web) ──────
const TOKEN_KEY = 'egchat_token';
const sessionManager = SessionManager.getInstance();
let djangueChatIdsCache: { token: string | null; expiresAt: number; ids: Set<string> } | null = null;

export const getToken = async (): Promise<string | null> => {
  if (Platform.OS === 'web') {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  }
  try { return await SecureStore.getItemAsync(TOKEN_KEY); } catch { return null; }
};

export const setToken = async (t: string): Promise<void> => {
  djangueChatIdsCache = null;
  if (Platform.OS === 'web') {
    try { localStorage.setItem(TOKEN_KEY, t); return; } catch {}
  }
  try { await SecureStore.setItemAsync(TOKEN_KEY, t); } catch {}
  // Guardar en UserDefaults nativo para que Swift (PushKit) pueda registrar el token VoIP
  if (Platform.OS === 'ios') {
    try {
      const { PushKit } = require('./native/PushKit');
      // Register again immediately after login. A VoIP token belongs to the
      // device, but it must be associated with the *current* EGCHAT account
      // on the server. If this is delayed until the root layout settles, an
      // incoming call falls back to a normal notification instead of CallKit.
      PushKit.setAuthToken(t);
      PushKit.register();
      const registerVoipToken = async () => {
        const voipToken = await PushKit.getCurrentVoIPToken();
        if (!voipToken) return false;
        const { syncVoIPTokenWithServer } = await import('./notifications');
        await syncVoIPTokenWithServer(voipToken);
        return true;
      };
      // iOS can deliver the PushKit token a little after the login response.
      // Retry in the background; every successful registration is idempotent.
      void registerVoipToken().then(registered => {
        if (!registered) setTimeout(() => { void registerVoipToken(); }, 2500);
      }).catch(() => {});
    } catch {}
    // Guardar en App Group para que la Share Extension pueda cargar los chats
    // (EGChatShareModule se habilitará en un build futuro)
    // try {
    //   const { EGChatShareModule } = require('react-native').NativeModules;
    //   if (EGChatShareModule?.saveAuthToken) EGChatShareModule.saveAuthToken(t);
    // } catch {}
  }
};

export const clearToken = async (): Promise<void> => {
  djangueChatIdsCache = null;
  // Limpiar en todos los storages posibles
  if (Platform.OS === 'web') {
    try { localStorage.removeItem(TOKEN_KEY); } catch {}
    try { localStorage.removeItem('egchat_session'); } catch {}
    try { sessionStorage.clear(); } catch {}
  } else {
    try { await SecureStore.deleteItemAsync(TOKEN_KEY); } catch {}
  }
  try { await AsyncStorage.removeItem(TOKEN_KEY); } catch {}
  try { await AsyncStorage.removeItem('egchat_token'); } catch {}
  try { await AsyncStorage.removeItem('egchat_session'); } catch {}
  try { await AsyncStorage.removeItem('token'); } catch {}
  try { await AsyncStorage.removeItem('user'); } catch {}
  await sessionManager.clearSession();
};

// ── Callback global para manejar 401 (se setea desde _layout.tsx) ─
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

export const getApiBase = () => BASE;

/** Rutas de auth: un 401 es credencial incorrecta, no sesión expirada */
const AUTH_PUBLIC_PATHS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/check-phone',
  '/api/auth/reset-password',
  '/api/auth/verify-code',
  '/api/auth/send-verification',
];

const isAuthPublicPath = (path: string) =>
  AUTH_PUBLIC_PATHS.some(p => path.startsWith(p));

const isBlockedMoneyRequest = (path: string, method: string, body?: BodyInit | null) => {
  if (method === 'GET') return false;
  const pathname = path.split('?')[0].replace(/\/+$/, '');
  if (/^\/api\/wallet\/(?:deposit|withdraw|recharge-code|transfer(?:\/(?:pending|accept\/[^/]+|cancel\/[^/]+))?)$/.test(pathname)) return true;
  if (/^\/api\/cemac\/transfers$/.test(pathname)) return true;
  if (/^\/api\/payments\/(?:deposit|withdraw)\//.test(pathname)) return true;
  if (/^\/api\/djangue\/[^/]+\/(?:pay|manual-payout|exit|remove-member)$/.test(pathname)) return true;
  if (/^\/api\/djangue\/[^/]+\/cycle-decision$/.test(pathname)) {
    try {
      return JSON.parse(typeof body === 'string' ? body : '{}').decision === 'leave';
    } catch {
      return false;
    }
  }
  if (/^\/api\/servicios\/(?:segesa|snge|dgi)\/pagar$/.test(pathname)) return true;
  if (/^\/api\/servicios\/correos\/enviar$/.test(pathname)) return true;
  if (/^\/api\/supermarkets\/orders$/.test(pathname)) return true;
  if (/^\/api\/salud\/medicamentos\/pedido$/.test(pathname)) return true;
  if (/^\/api\/seguros\/solicitar$/.test(pathname)) return true;
  if (/^\/api\/taxi\/request$/.test(pathname)) return true;
  if (/^\/api\/taxi\/[^/]+\/cancel$/.test(pathname)) return true;
  return false;
};

const CONNECTION_ERROR =
  tr('xtNoSePudoConectarAlServidorVerificaTuConexionEInten');

function toFriendlyNetworkError(err: any): Error {
  if (
    err?.name === 'AbortError'
    || err?.name === 'TypeError'
    || String(err?.message || '').toLowerCase().includes('network')
    || String(err?.message || '').toLowerCase().includes('fetch')
  ) {
    return new Error(CONNECTION_ERROR);
  }
  return err instanceof Error ? err : new Error(String(err?.message || CONNECTION_ERROR));
}

/** Despierta Render (plan gratis) antes de login — evita timeout en el primer intento */
export async function wakeServer(maxAttempts = 3): Promise<boolean> {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 45000);
      const res = await fetch(`${BASE}/health`, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) return true;
    } catch {}
    await new Promise(r => setTimeout(r, 2000 * (i + 1)));
  }
  return false;
}

const STORIES_STORAGE_KEY = 'egchat_local_stories_v1';

async function readLocalStories(): Promise<any[]> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || !window.localStorage) return [];
      const raw = window.localStorage.getItem(STORIES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    }
    const raw = await AsyncStorage.getItem(STORIES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function writeLocalStories(stories: any[]): Promise<void> {
  try {
    const payload = JSON.stringify(stories);
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORIES_STORAGE_KEY, payload);
      }
      return;
    }
    await AsyncStorage.setItem(STORIES_STORAGE_KEY, payload);
  } catch {}
}

async function getLocalUser() {
  try {
    const cached = await sessionManager.getUser();
    if (cached?.id) return cached;
  } catch {}
  return { id: 'local-user', full_name: 'Yo', avatar_url: '' };
}

const getRequestBases = () => {
  const bases = [BASE];
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      bases.push(`http://${host}:5000`);
    }
  }
  return Array.from(new Set(bases.map(base => base.replace(/\/$/, '')).filter(Boolean)));
};

// ── Cliente HTTP base con timeout y reintentos ────────────────────
type ApiRequestInit = RequestInit & { moneyOperation?: boolean };

async function request<T>(
  path: string,
  options: ApiRequestInit = {},
  retries = 3
): Promise<T> {
  const token = await getToken();
  const method = (options.method || 'GET').toUpperCase();
  if (options.moneyOperation || isBlockedMoneyRequest(path, method, options.body)) assertMoneyOperationAllowed();

  const isNgrok = BASE.includes('ngrok');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(isNgrok ? { 'ngrok-skip-browser-warning': 'true' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string> || {}),
  };

  // Render gratis puede tardar ~30–50 s al despertar
  const timeoutMs = method === 'GET' ? 60000 : 60000;
  try {
    let res: Response | null = null;
    let lastNetworkError: any = null;
    for (const base of getRequestBases()) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      try {
        res = await fetch(`${base}${path}`, {
          ...options,
          headers,
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        break;
      } catch (e: any) {
        clearTimeout(timeoutId);
        lastNetworkError = e;
        res = null;
      }
    }

    if (!res) throw lastNetworkError || new Error(CONNECTION_ERROR);

    if (res.status === 401) {
      const err = await res.json().catch(() => ({ message: 'No autorizado' }));
      const message = err.message || 'No autorizado';
      // Login/registro: devolver mensaje real (ej. credenciales incorrectas)
      if (isAuthPublicPath(path)) {
        throw new Error(message);
      }
      // Para rutas protegidas, verificar que el token realmente es inválido
      // antes de desconectar. Render en plan gratis puede devolver 401 transitorio
      // mientras el servidor se despierta (cold start). Solo desconectar si el
      // mensaje indica explícitamente que el token es inválido o no existe.
      const isReallyInvalid =
        message.toLowerCase().includes('inválido') ||
        message.toLowerCase().includes('invalido') ||
        message.toLowerCase().includes('expirado') ||
        message.toLowerCase().includes('expired') ||
        message.toLowerCase().includes('invalid') ||
        message.toLowerCase().includes('no token') ||
        message.toLowerCase().includes('token not') ||
        message.toLowerCase().includes('unauthorized');

      if (isReallyInvalid) {
        if (headers.Authorization === `Bearer ${await getToken()}`) {
          await clearToken();
          onUnauthorized?.();
        }
        throw new Error(tr('xtSesionExpiradaIniciaSesionDeNuevo'));
      }

      // 401 ambiguo (servidor Render despertando, etc.) → lanzar error sin desconectar
      throw new Error(message || 'No autorizado');
    }

    // Si la respuesta es 403 con código ACCOUNT_SUSPENDED, lanzar error especial
    if (res.status === 403) {
      let errBody: any = {};
      try { errBody = await res.clone().json(); } catch {}
      if (errBody.code === 'ACCOUNT_SUSPENDED') {
        const suspErr: any = new Error('ACCOUNT_SUSPENDED');
        suspErr.isSuspension = true;
        suspErr.reason = errBody.reason;
        suspErr.requirements = errBody.requirements || [];
        throw suspErr;
      }
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      // El estado HTTP viaja en el error: hay rutas donde un 404 significa
      // «el recurso ya no existe» (fin de una llamada) y no «reintenta».
      const e = new Error(err.message || `Error ${res.status}`) as Error & { status?: number };
      e.status = res.status;
      throw e;
    }

    // 204 No Content y respuestas vacías (típico en DELETE) — no intentar parsear JSON
    if (res.status === 204) return {} as T;
    const text = await res.text();
    if (!text || text.trim() === '') return {} as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      // Respuesta no-JSON pero OK (ej. "OK" plano) — devolver vacío
      return {} as T;
    }
  } catch (err: any) {
    const isNetwork = err.name === 'AbortError'
      || err.name === 'TypeError'
      || err.message?.includes('fetch')
      || err.message?.includes('Network');
    if (isNetwork && retries > 0) {
      await new Promise(r => setTimeout(r, (4 - retries) * 2000));
      return request<T>(path, options, retries - 1);
    }
    throw toFriendlyNetworkError(err);
  }
}

const get  = <T>(path: string) => request<T>(path, { method: 'GET' });
const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body) });
const put  = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'PUT', body: JSON.stringify(body) });
const del  = <T>(path: string) => request<T>(path, { method: 'DELETE' });

async function loadDjangueChatIds(): Promise<Set<string>> {
  const token = await getToken();
  if (djangueChatIdsCache?.token === token && djangueChatIdsCache.expiresAt > Date.now()) {
    return djangueChatIdsCache.ids;
  }
  const groups = await get<any[]>('/api/djangue');
  if (!Array.isArray(groups)) throw new Error('Respuesta Djangue inválida');
  if (await getToken() !== token) throw new Error('La sesión cambió durante la verificación Djangue');
  const chatIds = await Promise.all(groups.map(async group => {
    if (group?.chat_group_id != null && String(group.chat_group_id).trim()) {
      return String(group.chat_group_id);
    }
    if (group?.id == null) throw new Error('No se pudo verificar el chat Djangue');
    const detail = await get<any>(`/api/djangue/${encodeURIComponent(group.id)}`);
    if (await getToken() !== token) throw new Error('La sesión cambió durante la verificación Djangue');
    if (detail?.chat_group_id == null || !String(detail.chat_group_id).trim()) {
      throw new Error('No se pudo verificar el chat Djangue');
    }
    return String(detail.chat_group_id);
  }));
  if (await getToken() !== token) throw new Error('La sesión cambió durante la verificación Djangue');
  const ids = new Set(chatIds);
  djangueChatIdsCache = { token, expiresAt: Date.now() + 60000, ids };
  return ids;
}

// ── apiFetch: acceso público a request() para pantallas nativas ───
export const apiFetch = <T = any>(path: string, options: ApiRequestInit = {}): Promise<T> =>
  request<T>(path, options);

// ══════════════════════════════════════════════════════════════════
// AUTH — idéntico al web
// ══════════════════════════════════════════════════════════════════
export const authAPI = {
  login: async (phone: string, password: string) => {
    const res = await post<{ token: string; user: any }>('/api/auth/login', { phone, password });
    if (res.token) {
      await setToken(res.token);
      const user = { ...res.user };
      const isGeneric = !user.full_name || user.full_name === 'Usuario EGCHAT' || user.full_name.startsWith('Usuario ');
      if (!isGeneric) {
        // Nombre real recibido del servidor → persistirlo para uso offline futuro
        await saveLocalProfile(user.id, user.full_name);
      } else {
        // Nombre genérico → intentar recuperar el nombre real guardado previamente
        const cachedName = await getLocalProfile(user.id);
        if (cachedName) {
          user.full_name = cachedName;
        } else {
          // Último recurso: recuperar de sessionManager
          const cachedUser = await sessionManager.getUser();
          const prevName = cachedUser?.full_name;
          if (prevName && prevName !== 'Usuario EGCHAT' && !prevName.startsWith('Usuario ')) {
            user.full_name = prevName;
            user.avatar_url = user.avatar_url || cachedUser?.avatar_url;
          }
        }
      }
      await sessionManager.saveSession(user, res.token);
      res.user = user;
    }
    return res;
  },

  register: async (data: {
    full_name: string;
    phone: string;
    password: string;
    avatar_url?: string;
  }) => {
    const res = await post<{ token: string; user: any }>('/api/auth/register', data);
    if (res.token) {
      await setToken(res.token);
      await sessionManager.saveSession(res.user, res.token);
    }
    return res;
  },

  logout: async () => {
    try { await post('/api/auth/logout', {}); } catch {}
    await clearToken();
  },

  me: async () => {
    try {
      const serverUser = await get<any>('/api/auth/me');
      const token = await getToken();

      // Siempre intentar recuperar nombre y avatar reales de la caché local
      // si el servidor devuelve nombre genérico (Supabase sin cuota, usuario nuevo, etc.)
      const isGenericName = !serverUser?.full_name || 
        serverUser.full_name === 'Usuario EGCHAT' || 
        serverUser.full_name.startsWith('Usuario +') ||
        serverUser.full_name.startsWith('Usuario ');

      if (isGenericName || serverUser?._offline) {
        const cached = await sessionManager.getUser();
        const cachedNameFromProfile = serverUser?.id ? await getLocalProfile(serverUser.id) : null;

        const isRealName = (n?: string | null) =>
          !!n && n !== 'Usuario EGCHAT' && !n.startsWith('Usuario +') && !n.startsWith('Usuario ');

        // Prioridad: 1) perfil local (AsyncStorage), 2) sesión guardada, 3) nombre del servidor (genérico)
        const realName =
          (isRealName(cachedNameFromProfile) ? cachedNameFromProfile : null) ||
          (isRealName(cached?.full_name) ? cached!.full_name : null) ||
          serverUser.full_name;

        const merged = {
          ...cached,
          ...serverUser,
          full_name: realName,
          // Siempre usar phone e id del servidor si están disponibles
          phone: serverUser.phone || cached?.phone,
          id: serverUser.id || cached?.id,
          // Preferir avatar del servidor si es válido, si no usar el cacheado
          avatar_url: serverUser.avatar_url || cached?.avatar_url,
        };

        if (token) await sessionManager.saveSession(merged, token);
        return merged;
      }

      // Si recibimos nombre real del servidor, guardarlo en caché local
      if (serverUser?.id && serverUser.full_name) {
        await saveLocalProfile(serverUser.id, serverUser.full_name);
      }

      // Siempre fusionar con caché para preservar campos que el servidor podría omitir
      const cachedSession = await sessionManager.getUser();
      const finalUser = {
        ...cachedSession,
        ...serverUser,
        phone: serverUser.phone || cachedSession?.phone,
        id: serverUser.id || cachedSession?.id,
      };

      if (token) await sessionManager.saveSession(finalUser, token);
      return finalUser;
    } catch (err: any) {
      const msg = String(err?.message || '').toLowerCase();

      // Solo desconectar si el servidor devolvió explícitamente que el usuario
      // no existe Y el token es inválido — no por errores de red o Supabase caído
      const isHardAuthError =
        (msg.includes('usuario no encontrado') || msg.includes('user not found')) &&
        !msg.includes('network') &&
        !msg.includes('fetch') &&
        !msg.includes('conexión') &&
        !msg.includes('timeout') &&
        !msg.includes('abort');

      if (isHardAuthError) {
        // Antes de desconectar, comprobar si tenemos sesión en caché válida
        const cached = await sessionManager.getUser();
        if (cached?.id) {
          console.warn('[authAPI.me] Usuario no encontrado en servidor pero hay caché válida — usando caché');
          return cached;
        }
        await clearToken();
        onUnauthorized?.();
        throw err;
      }

      // Cualquier otro error (red, Supabase caído, timeout) → usar caché
      const cached = await sessionManager.getUser();
      if (cached) return cached;
      throw err;
    }
  },

  updateProfile: (data: { full_name?: string; avatar_url?: string; banner_url?: string }) =>
    put<any>('/api/auth/profile', data),

  sendVerification: (phone: string) =>
    post<{ sent: boolean; message?: string }>('/api/auth/send-verification', { phone }),

  verifyCode: (phone: string, code: string) =>
    post<{ verified: boolean; message?: string }>('/api/auth/verify-code', { phone, code }),

  resetPassword: (phone: string, code: string, newPassword: string) =>
    post<{ success: boolean; message?: string }>('/api/auth/reset-password', { phone, code, newPassword }),

  verifyPin: (pin: string) =>
    post<{ valid: boolean; message?: string }>('/api/auth/verify-pin', { pin }),

  setupPin: (pin: string, currentPin?: string) =>
    post<{ success: boolean; message?: string }>('/api/auth/setup-pin', { pin, currentPin }),

  hasPinConfigured: () =>
    get<{ hasPin: boolean }>('/api/auth/has-pin'),

  checkPhone: (phone: string) =>
    post<{ exists: boolean }>('/api/auth/check-phone', { phone }),

  isAuthenticated: async () => !!(await getToken()),
};

// ══════════════════════════════════════════════════════════════════
// CHAT
// ══════════════════════════════════════════════════════════════════
export const chatAPI = {
  getChats: () => get<any[]>('/api/chats'),
  isDjangue: async (chatId: string) => (await loadDjangueChatIds()).has(String(chatId)),
  getMessages: (chatId: string, page = 1, limit = 50) =>
    get<any[]>(`/api/chats/${chatId}/messages?page=${page}&limit=${limit}`),
  sendMessage: (chatId: string, data: {
    text?: string;
    type?: string;
    reply_to?: string;
    file_url?: string;
    album_urls?: string[];
    forwarded_from?: string;
  }) => post<any>(`/api/chats/${chatId}/messages`, data),
  createPrivate: (participant_id?: string, phone?: string) =>
    post<any>('/api/chats/private', { participant_id, phone }),
  createGroup: (name: string, participant_ids: string[], avatar_url?: string) =>
    post<any>('/api/chats/group', { name, participant_ids, avatar_url }),
  markAsRead: (chatId: string, message_id: string) =>
    post<any>(`/api/chats/${chatId}/read`, { message_id }),
  /** minutes = 0 reactiva las notificaciones del chat */
  muteChat: (chatId: string, minutes: number) =>
    post<{ muted: boolean; muted_until?: string }>(`/api/chats/${chatId}/mute`, { minutes }),
  searchUsers: (query: string) =>
    get<any[]>(`/api/contacts/search?q=${encodeURIComponent(query)}`),
  deleteMessage: (messageId: string) => del<void>(`/api/messages/${messageId}`),
  deleteMessageForMe: (messageId: string) => del<void>(`/api/messages/${messageId}/for-me`),
  /** Elimina el chat + mensajes + contacto asociado permanentemente */
  deleteChat: (chatId: string) => del<void>(`/api/chats/${chatId}`),
  sendTyping: (chatId: string) => post<void>(`/api/chats/${chatId}/typing`, {}),
  stopTyping: (chatId: string) => del<void>(`/api/chats/${chatId}/typing`),

  uploadFile: async (chatId: string, uri: string, fileName: string, mimeType: string) => {
    const token = await getToken();
    const formData = new FormData();

    // En web (blob: o http: local), necesitamos obtener el blob real
    if (Platform.OS === 'web' || uri.startsWith('blob:') || uri.startsWith('data:')) {
      try {
        const response = await fetch(uri);
        const blob = await response.blob();
        const file = new File([blob], fileName, { type: mimeType });
        formData.append('file', file, fileName);
      } catch {
        // Fallback: adjuntar como blob directo
        formData.append('file', { uri, name: fileName, type: mimeType } as unknown as Blob);
      }
    } else {
      // Nativo: usar el objeto {uri, name, type} que React Native entiende
      formData.append('file', { uri, name: fileName, type: mimeType } as unknown as Blob);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);
    try {
      const res = await fetch(`${BASE}/api/chats/${chatId}/upload`, {
        method: 'POST',
        body: formData,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.status === 401) {
        await clearToken();
        onUnauthorized?.();
        throw new Error(tr('xtSesionExpirada'));
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(err.message || `Error ${res.status}`);
      }
      return res.json() as Promise<{ file_url: string }>;
    } catch (e) {
      clearTimeout(timeoutId);
      throw e;
    }
  },
};

// ══════════════════════════════════════════════════════════════════
// WALLET
// ══════════════════════════════════════════════════════════════════
export const walletAPI = {
  getBalance: () => get<{ balance: number; currency: string }>('/api/wallet/balance'),
  getTransactions: (page = 1) =>
    get<{ transactions: any[]; total: number }>(`/api/wallet/transactions?page=${page}&limit=20`),
  deposit: (amount: number, method: string, reference: string) =>
    post<any>('/api/wallet/deposit', { amount, method, reference }),
  withdraw: (amount: number, method: string, destination: string, pin?: string) =>
    post<any>('/api/wallet/withdraw', { amount, method, destination, pin }),
  /** Transferencia directa (legacy, sin confirmación del receptor) */
  transfer: (to: string, amount: number, concept?: string, pin?: string) =>
    post<any>('/api/wallet/transfer', { to, amount, concept, pin }),
  /** Transferencia pendiente — el receptor debe aceptar antes de recibir */
  transferPending: (to: string, amount: number, concept?: string, pin?: string) =>
    post<{ success: boolean; transferId: string; balance: number; recipient: string; message: string }>(
      '/api/wallet/transfer/pending', { to, amount, concept, pin }),
  acceptTransfer: (transferId: string) =>
    post<{ success: boolean; balance: number; message: string }>(
      `/api/wallet/transfer/accept/${transferId}`, {}),
  cancelTransfer: (transferId: string) =>
    post<{ success: boolean; message: string }>(
      `/api/wallet/transfer/cancel/${transferId}`, {}),
  getPendingTransfers: () =>
    get<{ transfers: Array<{
      id: string; direction: 'incoming' | 'outgoing'; amount: number; concept?: string | null;
      status: string; expiresAt: string; createdAt: string; isExpired: boolean;
      senderName: string; senderAvatar?: string | null;
      recipientName: string; recipientAvatar?: string | null;
    }> }>('/api/wallet/pending-transfers'),
  redeemCode: (code: string) =>
    post<any>('/api/wallet/recharge-code', { code }),
};

// ══════════════════════════════════════════════════════════════════
// CONTACTOS
// ══════════════════════════════════════════════════════════════════
export const contactsAPI = {
  getAll: (sessionToken?: string) => request<any[]>('/api/contacts', {
    ...(sessionToken ? { headers: { Authorization: `Bearer ${sessionToken}` } } : {}),
  }),
  sync: (phones: string[], sessionToken?: string) =>
    request<{ found: Array<{ user_id: string; phone: string; full_name: string }> }>(
      '/api/contacts/sync', { method: 'POST', body: JSON.stringify({ phones }),
        ...(sessionToken ? { headers: { Authorization: `Bearer ${sessionToken}` } } : {}),
      }),
  getFavorites: () => get<any[]>('/api/contacts/favorites'),
  favorite: (contactId: string) => post<any>(`/api/contacts/${contactId}/favorite`, {}),
  unfavorite: (contactId: string) => del<void>(`/api/contacts/${contactId}/favorite`),
  add: (contact_user_id?: string, phone?: string, name?: string, sessionToken?: string) =>
    request<any>('/api/contacts', { method: 'POST', body: JSON.stringify({ contact_user_id, phone, nickname: name }),
      ...(sessionToken ? { headers: { Authorization: `Bearer ${sessionToken}` } } : {}),
    }),
  /** Eliminar por ID de fila (tabla contacts) */
  remove: (id: string) => del<void>(`/api/contacts/${id}`),
  /**
   * Eliminar contacto desde el chat usando el user_id del otro participante.
   * Primero busca el registro en contacts y luego lo elimina.
   * Devuelve true si se eliminó, false si no estaba en contactos.
   */
  removeByUserId: async (targetUserId: string): Promise<boolean> => {
    try {
      const contacts = await get<any[]>('/api/contacts');
      // Buscar por todos los campos posibles donde puede estar el user_id del contacto
      const entry = contacts?.find(
        (c: any) =>
          String(c.contact_user_id) === String(targetUserId) ||
          String(c.user?.id)        === String(targetUserId) ||
          String(c.user_id)         === String(targetUserId)
      );
      if (!entry) return false;
      await del<void>(`/api/contacts/${entry.id}`);
      return true;
    } catch {
      return false;
    }
  },
};

// ══════════════════════════════════════════════════════════════════
// BLOQUEOS DE USUARIO
// ══════════════════════════════════════════════════════════════════
export const blockAPI = {
  /** Bloquear a un usuario por su user_id */
  block: (blockedUserId: string) =>
    post<{ ok: boolean }>('/api/users/block', { blocked_user_id: blockedUserId }),
  /** Desbloquear a un usuario por su user_id */
  unblock: (blockedUserId: string) =>
    del<{ ok: boolean }>(`/api/users/block/${blockedUserId}`),
  /** Listar usuarios bloqueados por el usuario actual */
  list: () => get<{ blocked_user_id: string }[]>('/api/users/blocked'),
};

// ══════════════════════════════════════════════════════════════════
// REPORTES
// ══════════════════════════════════════════════════════════════════
export const reportAPI = {
  /** Reportar a un usuario */
  reportChat: (chatId: string, data: { reported_user_id?: string; reason: 'spam'|'inappropriate'|'scam'|'harassment'|'other'; details?: string; message_id?: string }) =>
    post<{ ok: boolean }>(`/api/chats/${chatId}/reports`, data),
  /** Reportar directamente a un usuario (fuera del contexto de un chat) */
  reportUser: (userId: string, reason: 'spam'|'inappropriate'|'scam'|'harassment'|'other'|'comportamiento_inapropiado', details?: string) =>
    post<{ ok: boolean }>(`/api/users/${userId}/report`, { reason, details }),
};

// ══════════════════════════════════════════════════════════════════
// LLAMADAS (señalización WebRTC)
// ══════════════════════════════════════════════════════════════════
export const callAPI = {
  offer: (data: { callId: string; offer: object; targetUserId: string; type: string; groupId?: string; chatId?: string }) =>
    post<{ ok: boolean; idempotent?: boolean }>('/api/call/offer', data),
  // `null` es un ACK temprano: detiene el timbre remoto antes de que cámara y
  // micrófono terminen de generar el SDP de una videollamada.
  answer: (data: { callId: string; answer: object | null }) =>
    post<{ ok: boolean; idempotent?: boolean }>('/api/call/answer', data),
  get:    (callId: string) => get<any>(`/api/call/${callId}`),
  end:    (callId: string, reason?: string) =>
    del<{ ok: boolean; idempotent?: boolean; duration_seconds?: number }>(
      `/api/call/${callId}${reason ? '?reason=' + reason : ''}`
    ),
  /** Rechazar llamada (callee, antes de aceptar) */
  reject: (callId: string) =>
    post<{ ok: boolean; idempotent?: boolean }>('/api/call/reject', { callId }),
  /** Cancelar llamada (caller, antes de que contesten) */
  cancel: (callId: string) =>
    post<{ ok: boolean; idempotent?: boolean }>('/api/call/cancel', { callId }),
  /** Marcar ICE como connected en la fuente de verdad */
  markConnected: (callId: string) =>
    post<{ ok: boolean; idempotent?: boolean }>('/api/call/connected', { callId }),
  incoming: (userId: string) => get<any[]>(`/api/call/incoming/${userId}`),
  ice: (data: { callId: string; candidate: object; role: string; targetUserId?: string }) =>
    post<{ ok: boolean }>('/api/call/ice', data),
  /** Credenciales TURN temporales (TTL 24h via Twilio) */
  getTurnToken: () => get<{ iceServers: object[] }>('/api/turn-token'),
  /** VoIP push al destinatario para activar CallKit/FCM */
  sendVoipPush: (data: {
    targetUserId: string;
    callId: string;
    callerName?: string;
    callType: 'audio' | 'video';
    offer?: object;
  }) => post<{ voipPushSent: boolean; expoPushSent: boolean }>('/api/push/voip-call', data),
  /** Reclamar llamada de forma atómica — evita doble-aceptación entre dispositivos */
  claimCall: (callId: string) =>
    post<{ alreadyAccepted?: boolean }>('/api/calls/claim', { callId }),
};

// ══════════════════════════════════════════════════════════════════
// LIA-25
// ══════════════════════════════════════════════════════════════════
export const liaAPI = {
  chat: (message: string, history?: any[], lang?: string) =>
    post<{
      reply: string;
      action?: string;
      lang?: string;
      nav?: string | null;
      transfer?: { destinatario: string; telefono?: string | null; importe: number; concepto?: string | null } | null;
    }>('/api/lia/chat', { message, history, lang }),
  history: (limit = 30) =>
    get<{ messages: Array<{ role: 'user' | 'assistant'; content: string; time?: string }> }>(
      `/api/lia/history?limit=${limit}`,
    ),
  status: () =>
    get<{ engine: string; model: string | null; dictation: boolean }>('/api/lia/status'),
  transcribe: async (uri: string, lang: string): Promise<{ text: string }> => {
    const token = await getToken();
    const fileName = uri.split('/').pop() || 'audio.m4a';
    const ext = (fileName.split('.').pop() || '').toLowerCase();
    const mimeType = ext === 'wav' ? 'audio/wav' : ext === 'caf' ? 'audio/x-caf' : 'audio/m4a';
    const formData = new FormData();
    formData.append('file', { uri, name: fileName, type: mimeType } as unknown as Blob);
    formData.append('lang', lang);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);
    try {
      const res = await fetch(`${BASE}/api/lia/transcribe`, {
        method: 'POST',
        body: formData,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as any)?.message || `Error ${res.status}`);
      return data as { text: string };
    } catch (e) {
      clearTimeout(timeoutId);
      throw e;
    }
  },
  attach: async (
    uri: string,
    name: string,
    mimeType: string | undefined,
    prompt: string,
    lang: string,
  ): Promise<{ reply: string; action?: string; attachment?: { name: string; kind: string } }> => {
    const token = await getToken();
    const formData = new FormData();
    formData.append('lang', lang);
    if (prompt.trim()) formData.append('prompt', prompt.trim());
    formData.append('file', { uri, name, type: mimeType || 'application/octet-stream' } as unknown as Blob);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 90000);
    try {
      const res = await fetch(`${BASE}/api/lia/attach`, {
        method: 'POST',
        body: formData,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const error = new Error((data as any)?.message || `Error ${res.status}`) as Error & { status?: number };
        error.status = res.status;
        throw error;
      }
      return data as { reply: string; action?: string; attachment?: { name: string; kind: string } };
    } finally {
      clearTimeout(timeoutId);
    }
  },
};

// ══════════════════════════════════════════════════════════════════
// USER
// ══════════════════════════════════════════════════════════════════
export const userAPI = {
  getProfile: () => get<any>('/api/user/profile'),
  updateProfile: (data: any) => put<any>('/api/user/profile', data),
};

// Keep-alive para Render — solo se activa cuando el usuario está autenticado
// NO se ejecuta al importar el módulo
let keepAliveInterval: ReturnType<typeof setInterval> | null = null;
export function startKeepAlive() {
  if (keepAliveInterval) return;
  const ping = async () => {
    try { await fetch(`${BASE}/health`, { signal: AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined }); } catch {}
  };
  keepAliveInterval = setInterval(ping, 25 * 1000);
}
export function stopKeepAlive() {
  if (keepAliveInterval) { clearInterval(keepAliveInterval); keepAliveInterval = null; }
}

// ══════════════════════════════════════════════════════════════════
// STORIES
// ══════════════════════════════════════════════════════════════════
const buildLocalStory = async (data: { media: Array<{ url: string; type?: string; caption?: string; music?: any }> | string; type?: string }, fallbackUser?: any) => {
  const user = fallbackUser || await getLocalUser();
  const media = Array.isArray(data.media)
    ? data.media.map((item: any) => typeof item === 'string' ? { url: item, type: data.type || 'image' } : item)
    : [{ url: String(data.media), type: data.type || 'image' }];

  const story = {
    id: `local-${Date.now()}`,
    userId: user.id || 'local-user',
    userName: user.full_name || tr('xtMiEstado'),
    avatarUrl: user.avatar_url || '',
    media,
    views: 0,
    reactions: [],
    replies: [],
    seen: false,
    publishedAt: Date.now(),
    expiresAt: Date.now() + 24 * 3600 * 1000,
    isMe: true,
  };

  const next = [story, ...(await readLocalStories())].slice(0, 20);
  await writeLocalStories(next);
  return story;
};

export const storiesAPI = {
  getAll: async () => {
    try {
      const remote = await get<any[]>('/api/stories');
      if (Array.isArray(remote) && remote.length > 0) {
        await writeLocalStories(remote);
        return remote;
      }
      const local = await readLocalStories();
      return local.length > 0 ? local : [];
    } catch {
      return readLocalStories();
    }
  },
  create: async (data: { media: Array<{ url: string; type?: string; caption?: string; music?: any }> | string; type?: string; caption?: string }) => {
    try {
      const remote = await post<any>('/api/stories', data);
      if (remote && (remote.id || remote.media)) {
        const user = await getLocalUser();
        const story = {
          id: remote.id || `local-${Date.now()}`,
          userId: user.id || 'local-user',
          userName: user.full_name || tr('xtMiEstado'),
          avatarUrl: user.avatar_url || '',
          media: remote.media || (Array.isArray(data.media) ? data.media : [{ url: String(data.media), type: data.type || 'image' }]),
          views: 0,
          reactions: [],
          replies: [],
          seen: false,
          publishedAt: Date.now(),
          expiresAt: Date.now() + 24 * 3600 * 1000,
          isMe: true,
        };
        const next = [story, ...(await readLocalStories())].slice(0, 20);
        await writeLocalStories(next);
        return story;
      }
      return remote;
    } catch {
      return buildLocalStory(data);
    }
  },
  delete: async (id: string) => {
    try {
      return await del<void>(`/api/stories/${id}`);
    } catch {
      const stories = (await readLocalStories()).filter((s: any) => s.id !== id);
      await writeLocalStories(stories);
      return;
    }
  },
  registerView: async (storyId: string) => {
    try {
      return await post<void>(`/api/stories/${storyId}/view`, {});
    } catch {
      const stories = await readLocalStories();
      const next = stories.map((s: any) => s.id === storyId ? { ...s, views: (s.views || 0) + 1, seen: true } : s);
      await writeLocalStories(next);
      return;
    }
  },
  reply: async (storyId: string, text: string) => {
    try {
      return await post<any>(`/api/stories/${storyId}/reply`, { text });
    } catch {
      const stories = await readLocalStories();
      const next = stories.map((s: any) => s.id === storyId ? {
        ...s,
        replies: [...(s.replies || []), {
          id: `local-reply-${Date.now()}`,
          storyId,
          text,
          createdAt: new Date().toISOString(),
        }],
      } : s);
      await writeLocalStories(next);
      return { ok: true, replies: next.find((s: any) => s.id === storyId)?.replies || [] };
    }
  },
  // D3 — reaccionar a una story
  react: async (storyId: string, emoji: string) => {
    try {
      return await post<void>(`/api/stories/${storyId}/react`, { emoji });
    } catch { /* silencioso — reacción optimista */ }
  },
};

export const cemacAPI = {
  getRates: () => get<any>('/api/cemac/rates'),
  getTransfers: () => get<any[]>('/api/cemac/transfers'),
  createTransfer: (data: {
    from_country: string;
    to_country: string;
    beneficiary_name: string;
    beneficiary_account: string;
    amount: number;
    external_id?: string;
  }, pin?: string) => post<any>('/api/cemac/transfers', { ...data, pin }),
};

// ══════════════════════════════════════════════════════════════════
// ESCUELAS — MATRÍCULA ESCOLAR
// ══════════════════════════════════════════════════════════════════
/** Centro educativo servido por GET /api/escuelas (mini-app /educacion) */
export interface CentroServidor {
  id: string;
  nombre: string;
  tipo: 'publica' | 'privada' | 'tecnica' | 'universidad';
  direccion?: string | null;
  ciudad: string;
  telefono: string;
  email?: string | null;
  chat_phone?: string | null;
  descripcion?: string | null;
  /** URLs de las fotos: [{ label, url }] o array plano de strings */
  fotos?: Array<{ label: string; url: string }> | string[];
}

export interface NoticiaServidor {
  id: string;
  centro_id?: string;
  titulo: string;
  cuerpo: string;
  created_at?: string;
}

export interface SchoolCourse {
  id: string;
  name: string;
  level: string | null;
  academic_year: string | null;
  total_seats: number | null;
  available_seats: number | null;
  price_xaf: number | null;
  fee_xaf: number | null;
  active?: boolean;
}

export interface EnrollmentDocumentRow {
  id: string;
  doc_type: string;
  file_url: string;
  required: boolean;
  uploaded_at: string;
}

export interface EnrollmentDetail {
  id: string;
  user_id: string;
  school_id: string;
  course_id: string;
  student_name: string | null;
  student_dob: string | null;
  student_gender: string | null;
  student_photo_url: string | null;
  document_number: string | null;
  tutor_name: string | null;
  tutor_phone: string | null;
  status: string;
  journal_id: string | null;
  enrollment_ref: string | null;
  created_at: string;
  confirmed_at: string | null;
  documents?: EnrollmentDocumentRow[];
  course?: SchoolCourse | null;
}

export const escuelaAPI = {
  getCourses: (schoolId: string) =>
    get<SchoolCourse[]>(`/api/schools/${schoolId}/courses`),
  getMyEnrollments: () =>
    get<any[]>('/api/enrollments/user/list'),
  getEnrollment: (id: string) =>
    get<EnrollmentDetail>(`/api/enrollments/${id}`),
  createEnrollment: (data: {
    school_id: string;
    course_id: string;
    student_name: string;
    student_dob: string;
    student_gender: string;
    student_photo_url?: string;
    document_number?: string;
    tutor_name: string;
    tutor_phone: string;
  }) => post<{ id: string; enrollment_ref: string }>('/api/enrollments', data),
  addDocument: (enrollmentId: string, data: { doc_type: string; file_url: string; required: boolean }) =>
    post<{ id: string }>(`/api/enrollments/${enrollmentId}/documents`, data),
  pay: (enrollmentId: string, pin: string) =>
    post<{ enrollment_ref: string; confirmed_at: string; journal_id: string }>(
      `/api/enrollments/${enrollmentId}/pay`, { pin }),
  /** Sube la foto del alumno (JPG/PNG) — devuelve URL pública */
  uploadPhoto: async (uri: string): Promise<string> => {
    const token = await getToken();
    const formData = new FormData();
    formData.append('file', { uri, name: `alumno_${Date.now()}.jpg`, type: 'image/jpeg' } as unknown as Blob);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);
    try {
      const res = await fetch(`${BASE}/api/enrollments/photo`, {
        method: 'POST', body: formData,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal: controller.signal,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(err.message || err.error || `Error ${res.status}`);
      }
      const json = await res.json();
      return json.url;
    } finally {
      clearTimeout(timeoutId);
    }
  },
  /** Sube un documento de la matrícula (JPG/PNG/PDF, máx 5 MB) — devuelve URL */
  uploadDocument: async (enrollmentId: string, uri: string, fileName: string, mimeType: string): Promise<string> => {
    const token = await getToken();
    const formData = new FormData();
    formData.append('file', { uri, name: fileName, type: mimeType } as unknown as Blob);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);
    try {
      const res = await fetch(`${BASE}/api/enrollments/${enrollmentId}/upload`, {
        method: 'POST', body: formData,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal: controller.signal,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(err.message || err.error || `Error ${res.status}`);
      }
      const json = await res.json();
      return json.url;
    } finally {
      clearTimeout(timeoutId);
    }
  },
  /** Mini-app /educacion — alta de centro educativo (multipart, min 4 fotos).
   *  El backend la implementa por separado; mientras no exista, la app guarda
   *  el centro en local (misCentros) y lo marca pendiente de sincronizar. */
  registrarCentro: async (data: {
    nombre: string;
    tipo: 'publica' | 'privada' | 'tecnica' | 'universidad';
    direccion: string;
    ciudad: string;
    telefono: string;
    email: string;
    chat_phone: string;
    descripcion: string;
    fotos: Array<{ label: string; uri: string }>;
    logo?: string;
    director?: { nombre: string; foto?: string };
    jefeEstudios?: { nombre: string; foto?: string };
    profesores?: Array<{ nombre: string; asignatura: string; foto?: string }>;
    documentos?: Array<{ nombre: string; foto?: string }>;
    cursos?: Array<{ nombre: string; precioAnual: string; inscripcion: string; uniforme: string; apa: string }>;
  }) => {
    const token = await getToken();
    const form = new FormData();
    form.append('nombre', data.nombre);
    form.append('tipo', data.tipo);
    form.append('direccion', data.direccion);
    form.append('ciudad', data.ciudad);
    form.append('telefono', data.telefono);
    form.append('email', data.email);
    form.append('chat_phone', data.chat_phone);
    form.append('descripcion', data.descripcion);
    data.fotos.forEach((f, i) => {
      form.append(`foto_${i}`, { uri: f.uri, name: `${f.label}.jpg`, type: 'image/jpeg' } as unknown as Blob);
      form.append(`foto_label_${i}`, f.label);
    });
    const res = await fetch(`${BASE}/api/escuelas/registro`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      throw new Error(err?.error || err?.message || `Error ${res.status}`);
    }
    return res.json();
  },
  /** Mini-app /educacion — centros registrados en el servidor.
   *  Devuelve [] si la ruta aún no existe (backend en camino). */
  listarCentros: async (): Promise<CentroServidor[]> => {
    try {
      const data = await get<CentroServidor[]>('/api/escuelas');
      return Array.isArray(data) ? data : [];
    } catch {
      return []; // 404 mientras el backend no despliegue la ruta
    }
  },
  /** Mini-app /educacion — noticias de un centro publicadas en el servidor */
  listarNoticias: async (centroId: string): Promise<NoticiaServidor[]> => {
    try {
      const data = await get<NoticiaServidor[]>(`/api/escuelas/${centroId}/noticias`);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },
};

// ══════════════════════════════════════════════════════════════════
// SERVICIOS (luz, agua, impuestos, correos)
//
// La deuda y el precio los fija la base de datos: la app consulta la factura y
// paga ESA factura por su id. Mandar un importe libre ya no sirve — el servidor
// lo rechaza con BILL_ID_REQUIRED.
// ══════════════════════════════════════════════════════════════════
export interface BillFactura {
  id: string;
  provider: 'segesa' | 'snge' | 'dgi';
  contract_ref: string;
  amount: number;
  currency: string;
  period?: string | null;
  concept?: string | null;
  due_date?: string | null;
  status: 'pending' | 'paid' | 'void';
  paid_at?: string | null;
}

export interface Tarifa { service: string; variant: string; amount: number; currency: string; concept?: string | null }
export interface Solicitud {
  order_ref: string;
  provider: string;
  service_type: string;
  contract_ref?: string | null;
  amount: number;
  status: string;
  payload?: any;
  response?: any;
  created_at: string;
}
export interface ProductoServicio { id: string; name: string; category?: string | null; price: number; currency: string }

export const serviciosAPI = {
  consultarFacturaElec: (contrato: string) =>
    post<{ ok: boolean; contract: string; importe: number; estado: string; facturas: BillFactura[] }>(
      '/api/servicios/segesa/consultar', { contrato }),
  pagarElectricidad: (facturaId: string, pin?: string) =>
    post<{ bill_id: string; importe: number; balance: number; journal_id: string; message: string }>(
      '/api/servicios/segesa/pagar', { factura_id: facturaId, pin }),
  consultarFacturaAgua: (contrato: string) =>
    post<{ ok: boolean; contract: string; importe: number; estado: string; facturas: BillFactura[] }>(
      '/api/servicios/snge/consultar', { contrato }),
  pagarAgua: (facturaId: string, pin?: string) =>
    post<{ bill_id: string; importe: number; balance: number; journal_id: string; message: string }>(
      '/api/servicios/snge/pagar', { factura_id: facturaId, pin }),
  consultarDGI: (nif: string) =>
    post<{ ok: boolean; contract: string; importe: number; estado: string; facturas: BillFactura[] }>(
      '/api/servicios/dgi/consultar', { nif }),
  pagarDGI: (facturaId: string, pin?: string) =>
    post<{ bill_id: string; importe: number; balance: number; journal_id: string; message: string }>(
      '/api/servicios/dgi/pagar', { factura_id: facturaId, pin }),
  facturas: (estado: 'pendientes' | 'pagadas' | 'todas' = 'pendientes') =>
    get<{ facturas: BillFactura[]; total: number; por_proveedor: Record<string, number> }>(
      `/api/servicios/facturas?estado=${estado}`),
  tarifas: () => get<{ tarifas: Tarifa[]; productos: ProductoServicio[] }>('/api/servicios/tarifas'),
  /** Solicitud sin cobro: queda registrada y el comercio la confirma. */
  solicitud: (datos: { provider: string; tipo?: string; referencia?: string; datos?: any; external_id?: string }) =>
    post<{ solicitudId: string; status: string; message: string; idempotent?: boolean }>('/api/servicios/solicitud', datos),
  solicitudes: (provider?: string) =>
    get<Solicitud[]>(`/api/servicios/solicitudes${provider ? `?provider=${encodeURIComponent(provider)}` : ''}`),
  enviarPaquete: (datos: { destinatario: string; peso?: number; tipo: string }, pin?: string) =>
    post<{ tracking: string; tarifa: number; variante: string; estimado: string; balance: number; journal_id: string; message: string }>(
      '/api/servicios/correos/enviar', { ...datos, pin }),
};

export const superAPI = {
  getSupermarkets: (city?: string) => get<any[]>(`/api/supermarkets${city ? `?city=${city}` : ''}`),
  getProducts: (smId: string, catId?: string) =>
    get<ProductoServicio[]>(`/api/supermarkets/${smId}/products${catId ? `?cat=${encodeURIComponent(catId)}` : ''}`),
  // Solo lineas de producto: el total lo pone service_products en el servidor.
  createOrder: (order: { items: { product_id: string; qty: number }[]; supermarketId?: string; address?: string; external_id?: string }, pin?: string) =>
    post<{ orderId: string; status: string; total: number; balance: number; eta: string; journal_id: string }>('/api/supermarkets/orders', { ...order, pin }),
  getOrders: () => get<any[]>('/api/supermarkets/orders'),
  getOrderById: (id: string) => get<any>(`/api/supermarkets/orders/${id}`),
};

export const saludAPI = {
  getHospitals: (city?: string) => get<any[]>(`/api/salud/hospitales${city ? `?city=${city}` : ''}`),
  getPharmacies: (city?: string) => get<any[]>(`/api/salud/farmacias${city ? `?city=${city}` : ''}`),
  requestCita: (datos: any) => post<{ citaId: string }>('/api/salud/citas', datos),
  getMedicamentos: (query: string) =>
    get<ProductoServicio[]>(`/api/salud/medicamentos?q=${encodeURIComponent(query)}`),
  // Mismo contrato que el supermercado: producto y cantidad, nunca precio.
  orderMeds: (order: { items: { product_id: string; qty: number }[]; farmaciaId?: string; direccion?: string; external_id?: string }, pin?: string) =>
    post<{ orderId: string; status: string; total: number; balance: number; eta: string; journal_id: string }>('/api/salud/medicamentos/pedido', { ...order, pin }),
};

export const segurosAPI = {
  companias: () => get<{ id: string; name: string }[]>('/api/seguros/companias'),
  productos: (companyId: string) =>
    get<{ id: string; name: string; price: number; currency: string; coverage: string }[]>(
      `/api/seguros/companias/${companyId}/productos`),
  contratar: (datos: { companyId: string; producto: string; datos?: any; external_id?: string }, pin?: string) =>
    post<{ solicitudId: string; policyId: string; premium: number; currency: string; expires_at: string; balance: number; journal_id: string; status: string; message: string }>(
      '/api/seguros/solicitar', { ...datos, pin }),
  polizas: () => get<any[]>('/api/seguros/polizas'),
  abrirSiniestro: (policyId: string, datos: { amount: number; notes?: string }) =>
    post<{ id: string; claim_ref: string; status: string; message: string }>(`/api/seguros/polizas/${policyId}/siniestros`, datos),
};

// ══════════════════════════════════════════════════════════════════
// TAXI
// ══════════════════════════════════════════════════════════════════
export interface TaxiVehicleMedia {
  exterior: string[];
  interior: string[];
  video: string | null;
}

export type TaxiMediaSlot = 'exterior' | 'interior' | 'video';

const taxiMediaRequest = async (uri: string, slot: TaxiMediaSlot, fileName: string, mimeType: string) => {
  const token = await getToken();
  const form = new FormData();
  form.append('slot', slot);
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    form.append('file', blob, fileName);
  } else {
    form.append('file', { uri, name: fileName, type: mimeType } as any);
  }
  const res = await fetch(`${BASE}/api/taxi/driver/media`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.message || `Error ${res.status}`);
  return data as { url: string; slot: TaxiMediaSlot; vehicle_media: TaxiVehicleMedia };
};

export const taxiAPI = {
  /** Solicitar viaje: se cobra la tarifa de la tabla al crearlo. */
  requestRide: (
    origin: { address: string; lat?: number; lng?: number },
    destination: { address: string; lat?: number; lng?: number },
    rideType: 'moto' | 'basic' | 'premium' | 'tow' | 'moving' | 'package',
    pin?: string,
  ) => post<{
    rideId: string; driver: any; eta: number; tarifa: number;
    type: string; status: string; live?: boolean; balance: number; journal_id: string;
  }>('/api/taxi/request', {
    origin: origin,
    dest:   destination,
    type:   rideType,
    pin,
  }),

  /** Conductores reales en línea cerca de un punto, con eta ya calculado. */
  nearbyDrivers: (lat: number, lng: number, type?: string) =>
    get<{ drivers: { type: string; lat: number; lng: number; heading: number | null; distance_km: number; eta_min: number }[] }>(
      `/api/taxi/nearby?lat=${lat}&lng=${lng}${type ? `&type=${type}` : ''}`),

  /** Modo Conductor: latido con GPS para aparecer disponible. */
  driverHeartbeat: (data: {
    lat: number; lng: number; heading?: number; status?: 'available' | 'offline';
    vehicle_type: string; plate?: string; vehicle_model?: string;
    name?: string; phone?: string; rating?: number;
  }) => post<{ ok: boolean; status: string; current_ride: string | null }>('/api/taxi/driver/heartbeat', data),

  driverOffline: () => post<{ ok: boolean; status: string }>('/api/taxi/driver/offline', {}),

  /** Viaje activo del conductor (si lo tiene). */
  driverCurrent: () => get<{ status: string; media?: TaxiVehicleMedia; ride: {
    rideId: string; status: string; ride_type: string; fare: number;
    origin: { address: string; lat: number | null; lng: number | null };
    destination: { address: string; lat: number | null; lng: number | null };
    passenger_name?: string | null; chat_id?: string | null;
  } | null }>('/api/taxi/driver/current'),

  /** Fotos (3 exteriores, 3 interiores) y vídeo corto del vehículo. */
  driverMediaUpload: (uri: string, slot: TaxiMediaSlot, fileName: string, mimeType: string) =>
    taxiMediaRequest(uri, slot, fileName, mimeType),

  driverMediaRemove: (slot: TaxiMediaSlot, url?: string) =>
    del<{ ok: boolean; slot: TaxiMediaSlot; vehicle_media: TaxiVehicleMedia }>(
      `/api/taxi/driver/media?slot=${slot}${url ? `&url=${encodeURIComponent(url)}` : ''}`),

  /** El conductor marca llegada, inicio o fin del viaje. */
  driverRideStatus: (rideId: string, status: 'arrived' | 'riding' | 'completed') =>
    post<{ ok: boolean; status: string }>(`/api/taxi/${rideId}/driver-status`, { status }),

  /** Cancelar viaje: devuelve lo cobrado si aún no se habia devuelto. */
  cancelRide: (rideId: string) =>
    post<{ message: string; rideId: string; reembolsado: number; balance: number }>(`/api/taxi/${rideId}/cancel`, {}),

  /** Estado del viaje (polling) */
  getRideStatus: (rideId: string) =>
    get<{
      rideId: string; status: string; eta: number; live?: boolean;
      fare: number; driver: any; driver_location: { lat: number; lng: number };
      vehicle_media?: TaxiVehicleMedia | null;
    }>(`/api/taxi/${rideId}/status`),

  /** Valorar conductor */
  rateDriver: (rideId: string, rating: number, comment?: string) =>
    post<{ message: string; rating: number }>(`/api/taxi/${rideId}/rate`, { rating, comment }),

  /** Historial de viajes */
  getRides: () => get<any[]>('/api/taxi/rides'),

  /** Alta de conductor: queda registrada como solicitud pendiente de revision. */
  registerDriver: (data: {
    name: string;
    phone: string;
    license?: string;
    vehicle: {
      brand?: string;
      model?: string;
      year?: string;
      color?: string;
      plate: string;
      type?: string;
      docs?: string[];
    };
  }) => post<{ message: string; driverId: string; status: string }>(
    '/api/taxi/drivers/register',
    data,
  ),
};

// ══════════════════════════════════════════════════════════════════
// KYC — Verificación de Identidad / Monedero Digital
// ══════════════════════════════════════════════════════════════════
export type KycStatus = 'none' | 'pending' | 'approved' | 'rejected' | 'suspended';

export interface KycStatusResponse {
  kyc_status: KycStatus;
  kyc_record: {
    id: string;
    status: string;
    rejection_reason?: string;
    submitted_at?: string;
    reviewed_at?: string;
    full_name?: string;
    doc_type?: string;
    doc_number?: string;
  } | null;
  rejection_reason: string | null;
  wallet_enabled: boolean;
}

export interface KycDraftPayload {
  full_name: string;
  birth_date: string;         // 'YYYY-MM-DD'
  nationality: string;        // 'GQ', 'CM', etc.
  gender?: 'M' | 'F' | 'O';
  address?: string;
  city?: string;
  occupation?: string;
  doc_type: 'dni' | 'passport' | 'resident_card';
  doc_number: string;
  doc_expiry?: string;        // 'YYYY-MM-DD'
}

export interface KycSubmitPayload extends KycDraftPayload {
  doc_front_url: string;
  doc_back_url?: string;
  selfie_url: string;
  device_info?: Record<string, unknown>;
}

export const kycAPI = {
  /** Obtener estado actual del KYC del usuario autenticado */
  getStatus: () =>
    get<KycStatusResponse>('/api/kyc/status'),

  /** Guardar borrador (pasos 1 y 2) sin enviar definitivamente */
  saveDraft: (payload: KycDraftPayload) =>
    post<{ success: boolean; kyc_id?: string }>('/api/kyc/draft', payload),

  /** Recuperar borrador guardado previamente */
  getDraft: () =>
    get<{ draft: Partial<KycSubmitPayload> | null }>('/api/kyc/draft'),

  /** Envío final con documentos y selfie (paso 3) */
  submit: (payload: KycSubmitPayload) =>
    post<{ success: boolean; kyc_id?: string; kyc_status: KycStatus; message: string }>(
      '/api/kyc/submit',
      payload,
    ),

  /** Reintentar tras un rechazo */
  resubmit: () =>
    post<{ success: boolean; message: string }>('/api/kyc/resubmit', {}),

  /** Subir imagen de documento o selfie — devuelve URL en Supabase Storage */
  uploadDocument: async (
    uri: string,
    docType: 'doc_front' | 'doc_back' | 'selfie',
    mimeType = 'image/jpeg',
  ): Promise<{ success: boolean; url: string; path: string }> => {
    const token = await getToken();
    const fileName = `${docType}_${Date.now()}.jpg`;

    const formData = new FormData();
    formData.append('file', { uri, name: fileName, type: mimeType } as unknown as Blob);
    formData.append('doc_type', docType);

    const controller = new AbortController();
    const timeoutId  = setTimeout(() => controller.abort(), 60000);
    try {
      const res = await fetch(`${BASE}/api/kyc/upload`, {
        method:  'POST',
        body:    formData,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal:  controller.signal,
      });
      clearTimeout(timeoutId);
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(err.message || `Error ${res.status}`);
      }
      return res.json();
    } catch (e) {
      clearTimeout(timeoutId);
      throw e;
    }
  },
};

// ── Centro Legal ──────────────────────────────────────────────────
// El cuerpo de los documentos vive en el bundle; el servidor guarda versiones
// vigentes y el libro de aceptaciones (sin direcciones IP).
export interface LegalAcceptancePayload {
  documentId: string;
  version: string;
  language: string;
  acceptedAt: string;
}

export const legalAPI = {
  requirements: () =>
    get<{
      documents: { id: string; version: string }[];
      accepted: LegalAcceptancePayload[];
    }>('/api/legal/requirements'),
  accept: (acceptances: LegalAcceptancePayload[]) =>
    post<{ success: boolean; saved: number }>('/api/legal/acceptance', { acceptances }),
};
