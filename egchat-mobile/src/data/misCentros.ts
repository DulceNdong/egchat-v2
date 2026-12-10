// misCentros — mini-app /educacion
// Registro local de centros educativos de este dispositivo.
// El backend aún no expone /api/escuelas: mientras llega, el alta se guarda
// aquí (con sus 4 fotos copiadas a documentDirectory) y queda marcada como
// pendiente de sincronizar. La lista pública consume GET /api/escuelas cuando
// exista y mezcla: mis centros + servidor + directorio estático.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

const KEY_CENTROS = 'edu_mis_centros_v1';
const KEY_NOTICIAS = 'edu_noticias_v1';

export type TipoCentro = 'publica' | 'privada' | 'tecnica' | 'universidad';

export interface CentroFoto {
  label: 'fachada' | 'aulas' | 'patio' | 'equipo';
  uri: string;
}

export interface CentroLocal {
  id: string;
  nombre: string;
  tipo: TipoCentro;
  direccion: string;
  ciudad: string;
  telefono: string;
  email: string;
  /** Teléfono EGCHAT del centro — abre chat directo al pulsar Contactar */
  chat_phone: string;
  descripcion: string;
  fotos: CentroFoto[];
  /** true = aún no aceptado por el servidor */
  pendiente_sync: boolean;
  created_at: string;
  // Campos opcionales añadidos en v2
  logo?: string;
  director?: { nombre: string; foto?: string };
  jefeEstudios?: { nombre: string; foto?: string };
  profesores?: { nombre: string; asignatura: string; foto?: string }[];
  documentos?: { nombre: string; foto?: string }[];
  cursos?: { nombre: string; precioAnual: string; inscripcion: string; uniforme: string; apa: string }[];
}

export interface NoticiaLocal {
  id: string;
  centro_id: string;
  titulo: string;
  cuerpo: string;
  created_at: string;
}

export async function getMisCentros(): Promise<CentroLocal[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY_CENTROS);
    return raw ? (JSON.parse(raw) as CentroLocal[]) : [];
  } catch {
    return [];
  }
}

export async function getCentroLocal(id: string): Promise<CentroLocal | null> {
  return (await getMisCentros()).find(c => c.id === id) || null;
}

export async function saveCentro(centro: CentroLocal): Promise<void> {
  const all = await getMisCentros();
  const idx = all.findIndex(c => c.id === centro.id);
  if (idx >= 0) all[idx] = centro; else all.unshift(centro);
  await AsyncStorage.setItem(KEY_CENTROS, JSON.stringify(all));
}

export async function markCentroSynced(id: string): Promise<void> {
  const all = await getMisCentros();
  const c = all.find(x => x.id === id);
  if (c) {
    c.pendiente_sync = false;
    await AsyncStorage.setItem(KEY_CENTROS, JSON.stringify(all));
  }
}

/** Copia la foto elegida a documentDirectory para que sobreviva al cache del picker */
export async function persistirFoto(uri: string, centroKey: string, label: string): Promise<string> {
  try {
    const dir = `${FileSystem.documentDirectory}educacion/${centroKey}/`;
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    const dest = `${dir}${label}.jpg`;
    await FileSystem.copyAsync({ from: uri, to: dest });
    return dest;
  } catch {
    return uri; // si falla la copia, se usa la uri original
  }
}

// ── Noticias del centro (locales) ─────────────────────────────────
export async function getNoticias(centroId: string): Promise<NoticiaLocal[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY_NOTICIAS);
    const all: NoticiaLocal[] = raw ? JSON.parse(raw) : [];
    return all.filter(n => n.centro_id === centroId)
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  } catch {
    return [];
  }
}

export async function addNoticia(noticia: Omit<NoticiaLocal, 'id' | 'created_at'>): Promise<NoticiaLocal> {
  const completa: NoticiaLocal = {
    ...noticia,
    id: `n-${Date.now()}`,
    created_at: new Date().toISOString(),
  };
  const raw = await AsyncStorage.getItem(KEY_NOTICIAS);
  const all: NoticiaLocal[] = raw ? JSON.parse(raw) : [];
  all.push(completa);
  await AsyncStorage.setItem(KEY_NOTICIAS, JSON.stringify(all));
  return completa;
}

// ── Vista unificada: mis centros + servidor + directorio estático ──
import { EDU_SCHOOLS, type School } from './serviciosPublicos';
import { escuelaAPI, type CentroServidor } from '../api';

/** Forma común que pintan el listado y el detalle, venga de donde venga */
export interface CentroVista {
  id: string;
  nombre: string;
  tipo: 'publica' | 'privada' | 'tecnica' | 'universidad';
  direccion: string;
  ciudad: string;
  telefono: string;
  email: string;
  chat_phone: string;
  descripcion: string;
  /** URI/URL de cada foto, indexada por label */
  fotos: Partial<Record<'fachada' | 'aulas' | 'patio' | 'equipo', string>>;
  /** Datos solo del directorio estático */
  level?: string;
  modality?: string;
  plazas?: number;
  /** registrado en este dispositivo (panel del dueño) */
  mio?: boolean;
  pendiente_sync?: boolean;
}

function centroServidorAVista(c: CentroServidor): CentroVista {
  const fotos: CentroVista['fotos'] = {};
  if (Array.isArray(c.fotos)) {
    c.fotos.forEach((f, i) => {
      const label = typeof f === 'string' ? (['fachada', 'aulas', 'patio', 'equipo'] as const)[i] : f.label as any;
      fotos[label as 'fachada'] = typeof f === 'string' ? f : f.url;
    });
  }
  return {
    id: c.id,
    nombre: c.nombre,
    tipo: c.tipo,
    direccion: c.direccion || '',
    ciudad: c.ciudad,
    telefono: c.telefono,
    email: c.email || '',
    chat_phone: c.chat_phone || '',
    descripcion: c.descripcion || '',
    fotos,
  };
}

function centroLocalAVista(c: CentroLocal): CentroVista {
  const fotos: CentroVista['fotos'] = {};
  c.fotos.forEach(f => { fotos[f.label] = f.uri; });
  return {
    id: c.id,
    nombre: c.nombre,
    tipo: c.tipo,
    direccion: c.direccion,
    ciudad: c.ciudad,
    telefono: c.telefono,
    email: c.email,
    chat_phone: c.chat_phone,
    descripcion: c.descripcion,
    fotos,
    mio: true,
    pendiente_sync: c.pendiente_sync,
  };
}

function schoolAVista(s: School): CentroVista {
  return {
    id: s.id,
    nombre: s.name,
    tipo: s.type === 'profesional' ? 'tecnica' : (s.type as 'publica' | 'privada' | 'tecnica' | 'universidad'),
    direccion: '',
    ciudad: s.city,
    telefono: s.phone,
    email: '',
    chat_phone: s.chat_account_id || '',
    descripcion: s.description || '',
    fotos: {},
    level: s.level,
    modality: s.modality,
    plazas: s.plazas,
  };
}

/** Todos los centros conocidos: los míos primero, luego servidor, luego estático */
export async function getTodosLosCentros(): Promise<CentroVista[]> {
  const [mios, servidores] = await Promise.all([
    getMisCentros(),
    escuelaAPI.listarCentros().catch(() => [] as CentroServidor[]),
  ]);
  const vistas: CentroVista[] = [
    ...mios.map(centroLocalAVista),
    ...servidores.map(centroServidorAVista),
    ...EDU_SCHOOLS.map(schoolAVista),
  ];
  // deduplica por id (el estático y el servidor pueden solaparse)
  const vistos = new Set<string>();
  return vistas.filter(v => {
    if (vistos.has(v.id)) return false;
    vistos.add(v.id);
    return true;
  });
}

export async function getCentroVista(id: string): Promise<CentroVista | null> {
  return (await getTodosLosCentros()).find(v => v.id === id) || null;
}
