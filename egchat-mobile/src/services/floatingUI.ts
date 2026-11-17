/**
 * Preferencias de UI flotante (botón home + LIA).
 *
 * Cada elemento tiene un switch global en Ajustes y, además, puede
 * desactivarse por pantalla manteniendo pulsado el botón y eligiendo
 * «Desactivar en esta ventana». La desactivación por pantalla se guarda
 * por ruta (pathname) y no afecta al resto de ventanas.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export type FloatingKind = 'home' | 'lia';

const KEY_GLOBAL = (kind: FloatingKind) => `egchat_floating_${kind}_enabled`;
const KEY_DISABLED_ROUTES = (kind: FloatingKind) => `egchat_floating_${kind}_disabled_routes`;

const CACHE: Record<string, boolean> = {};
const LISTENERS = new Set<(kind: FloatingKind) => void>();

async function readBool(key: string, fallback: boolean): Promise<boolean> {
  if (CACHE[key] !== undefined) return CACHE[key];
  try {
    const raw = await AsyncStorage.getItem(key);
    const v = raw === null ? fallback : raw === '1';
    CACHE[key] = v;
    return v;
  } catch {
    return fallback;
  }
}

async function writeBool(key: string, value: boolean): Promise<void> {
  CACHE[key] = value;
  try {
    await AsyncStorage.setItem(key, value ? '1' : '0');
  } catch { /* almacenamiento no disponible — mantener en memoria */ }
}

/** Activación global (switch de Ajustes). Por defecto: activado. */
export async function isFloatingEnabled(kind: FloatingKind): Promise<boolean> {
  return readBool(KEY_GLOBAL(kind), true);
}

export async function setFloatingEnabled(kind: FloatingKind, enabled: boolean): Promise<void> {
  await writeBool(KEY_GLOBAL(kind), enabled);
  emit(kind);
}

/** Rutas donde el elemento está desactivado por el usuario. */
export async function getDisabledRoutes(kind: FloatingKind): Promise<Record<string, boolean>> {
  const key = KEY_DISABLED_ROUTES(kind);
  if ((CACHE as any)[key]) return (CACHE as any)[key];
  try {
    const raw = await AsyncStorage.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    (CACHE as any)[key] = parsed;
    return parsed;
  } catch {
    return {};
  }
}

/** Activa (true) o desactiva (false) el elemento solo en `route`. */
export async function setFloatingEnabledForRoute(
  kind: FloatingKind,
  route: string,
  enabled: boolean,
): Promise<void> {
  const key = KEY_DISABLED_ROUTES(kind);
  const map = await getDisabledRoutes(kind);
  if (enabled) delete map[route];
  else map[route] = true;
  (CACHE as any)[key] = map;
  try {
    await AsyncStorage.setItem(key, JSON.stringify(map));
  } catch { /* ignorar */ }
  emit(kind);
}

/** ¿ Visible en esta ruta concreta? */
export async function isFloatingVisibleOnRoute(kind: FloatingKind, route: string): Promise<boolean> {
  const global = await isFloatingEnabled(kind);
  if (!global) return false;
  const disabled = await getDisabledRoutes(kind);
  return !disabled[route];
}

/** Vuelve a activar el elemento en la ruta dada (desde Ajustes o al reiniciar). */
export async function reenableFloatingOnRoute(kind: FloatingKind, route: string): Promise<void> {
  const key = KEY_DISABLED_ROUTES(kind);
  const map = await getDisabledRoutes(kind);
  if (!map[route]) return;
  delete map[route];
  (CACHE as any)[key] = map;
  try {
    await AsyncStorage.setItem(key, JSON.stringify(map));
  } catch { /* ignorar */ }
  emit(kind);
}

type Listener = (kind: FloatingKind) => void;

export function subscribeFloatingChanges(fn: Listener): () => void {
  LISTENERS.add(fn);
  return () => LISTENERS.delete(fn);
}

function emit(kind: FloatingKind) {
  LISTENERS.forEach(fn => fn(kind));
}
