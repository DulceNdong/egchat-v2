import { getToken } from '../api';
import { FISCAL_API_VERSION } from './config';
import type {
  Empresa, Sucursal, Area, UnidadAdministrativa,
  Expediente, ExpedienteHistorial, Licencia, Inspeccion, Tasa,
  Liquidacion, Pago, FiscalUserRole, RelacionEmpresaArea,
  DocumentoFiscal, NotificacionFiscal, UsuarioPortal, ObligacionFiscal,
  AuditoriaEntry, Recargo, Exoneracion,
} from './types';

const PRODUCTION_API_URL = 'https://egchat-api-xlxj.onrender.com';

const BASE = (() => {
  const url = (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/$/, '');
  // Una OTA publicada desde el Mac puede llevar localhost incrustado
  // (.env.local). En el teléfono localhost es el propio dispositivo y
  // las llamadas fiscales nunca alcanzan el backend (candados silentes).
  const pointsToLocalMachine = /^https?:\/\/(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0)(?::\d+)?(?:\/|$)/i.test(url);
  if (!url || (!__DEV__ && pointsToLocalMachine)) return PRODUCTION_API_URL;
  return url;
})();

async function fiscalFetch<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'x-fiscal-api-version': FISCAL_API_VERSION,
      ...opts.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw Object.assign(new Error(err.error || res.statusText), { status: res.status, body: err });
  }
  return res.json();
}

// ── Roles fiscales del usuario autenticado ────────────────────────
export const getFiscalRoles = (): Promise<{ roles: FiscalUserRole[] }> =>
  fiscalFetch('/api/fiscal/me/roles');

// ── Dashboard nacional ────────────────────────────────────────────
export const getDashboardNacional = (): Promise<{
  empresas: { total: number; pendientes: number; verificadas: number };
  expedientes: { abiertos: number; resueltos: number };
  licencias: { emitidas: number };
  pagos: { pendientes: number; confirmados: number };
}> => fiscalFetch('/api/fiscal/admin/dashboard');

// ── Áreas ─────────────────────────────────────────────────────────
export const getAreas = (): Promise<{ areas: Area[] }> =>
  fiscalFetch('/api/fiscal/areas');

export const updateArea = (id: string, data: Partial<Area>): Promise<{ area: Area }> =>
  fiscalFetch(`/api/fiscal/areas/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const getAreaHistorial = (id: string): Promise<{ historial: Array<{ id: string; nombre_unidad: string; tipo: string; responsable: string; created_at: string; created_by: string }> }> =>
  fiscalFetch(`/api/fiscal/areas/${id}/historial`);

// ── Unidades administrativas ──────────────────────────────────────
export const getUnidades = (): Promise<{ unidades: UnidadAdministrativa[] }> =>
  fiscalFetch('/api/fiscal/unidades');

export const createUnidad = (data: Partial<UnidadAdministrativa>): Promise<{ unidad: UnidadAdministrativa }> =>
  fiscalFetch('/api/fiscal/unidades', { method: 'POST', body: JSON.stringify(data) });

export const updateUnidad = (id: string, data: Partial<UnidadAdministrativa>): Promise<{ unidad: UnidadAdministrativa }> =>
  fiscalFetch(`/api/fiscal/unidades/${id}`, { method: 'PUT', body: JSON.stringify(data) });

// ── Empresas ──────────────────────────────────────────────────────
export const getEmpresas = (filtros?: {
  nif?: string; nombre?: string; estado?: string; area_id?: string; page?: number;
}): Promise<{ empresas: Empresa[]; total: number }> => {
  const q = new URLSearchParams(filtros as any).toString();
  return fiscalFetch(`/api/fiscal/empresas${q ? `?${q}` : ''}`);
};

export const getEmpresa = (id: string): Promise<{
  empresa: Empresa;
  sucursales: Sucursal[];
  areas: Array<{ area_id: string; numero: number; nombre: string }>;
  expedientes: Expediente[];
  licencias: Licencia[];
}> =>
  fiscalFetch(`/api/fiscal/empresas/${id}`);

export const crearEmpresa = (data: Partial<Empresa>): Promise<{ empresa: Empresa }> =>
  fiscalFetch('/api/fiscal/empresas', { method: 'POST', body: JSON.stringify(data) });

export const updateEmpresa = (id: string, data: Partial<Empresa>): Promise<{ empresa: Empresa }> =>
  fiscalFetch(`/api/fiscal/empresas/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const checkNIF = (nif: string): Promise<{ disponible: boolean; empresa_id?: string }> =>
  fiscalFetch(`/api/fiscal/empresas/check-nif?nif=${encodeURIComponent(nif)}`);

// ── Sucursales ────────────────────────────────────────────────────
export const getSucursales = (empresaId: string): Promise<{ sucursales: Sucursal[] }> =>
  fiscalFetch(`/api/fiscal/empresas/${empresaId}/sucursales`);

export const crearSucursal = (empresaId: string, data: Partial<Sucursal>): Promise<{ sucursal: Sucursal }> =>
  fiscalFetch(`/api/fiscal/empresas/${empresaId}/sucursales`, { method: 'POST', body: JSON.stringify(data) });

export const updateSucursal = (
  empresaId: string, sucursalId: string, data: Partial<Sucursal>
): Promise<{ sucursal: Sucursal }> =>
  fiscalFetch(`/api/fiscal/empresas/${empresaId}/sucursales/${sucursalId}`, { method: 'PUT', body: JSON.stringify(data) });

// ── Expedientes ───────────────────────────────────────────────────
export const getExpedientes = (filtros?: {
  empresa_id?: string; area_id?: string; estado?: string;
}): Promise<{ expedientes: Expediente[]; total: number }> => {
  const q = new URLSearchParams(filtros as any).toString();
  return fiscalFetch(`/api/fiscal/expedientes${q ? `?${q}` : ''}`);
};

export const getExpediente = (id: string): Promise<{ expediente: Expediente }> =>
  fiscalFetch(`/api/fiscal/expedientes/${id}`);
export const getExpedienteHistorial = (id: string): Promise<{ historial: ExpedienteHistorial[] }> =>
  fiscalFetch(`/api/fiscal/expedientes/${id}/historial`);

export const crearExpediente = (data: Partial<Expediente>): Promise<{ expediente: Expediente }> =>
  fiscalFetch('/api/fiscal/expedientes', { method: 'POST', body: JSON.stringify(data) });

export const updateExpedienteEstado = (id: string, estado: Expediente['estado'], notas?: string): Promise<{ expediente: Expediente }> =>
  fiscalFetch(`/api/fiscal/expedientes/${id}/estado`, { method: 'PUT', body: JSON.stringify({ estado, notas }) });

// ── Licencias ─────────────────────────────────────────────────────
export const getLicencias = (filtros?: {
  empresa_id?: string; area_id?: string; estado?: string;
}): Promise<{ licencias: Licencia[] }> => {
  const q = new URLSearchParams(filtros as any).toString();
  return fiscalFetch(`/api/fiscal/licencias${q ? `?${q}` : ''}`);
};

export const getLicencia = (id: string): Promise<{ licencia: Licencia }> =>
  fiscalFetch(`/api/fiscal/licencias/${id}`);
export const crearLicencia = (data: Partial<Licencia>): Promise<{ licencia: Licencia }> =>
  fiscalFetch('/api/fiscal/licencias', { method: 'POST', body: JSON.stringify(data) });

export const updateLicencia = (id: string, data: Partial<Licencia>): Promise<{ licencia: Licencia }> =>
  fiscalFetch(`/api/fiscal/licencias/${id}`, { method: 'PUT', body: JSON.stringify(data) });

// ── Tasas ─────────────────────────────────────────────────────────
export const getTasas = (filtros?: {
  area_id?: string; activa?: boolean; q?: string; limit?: number; offset?: number;
}): Promise<{ tasas: Tasa[]; total?: number; limit?: number; offset?: number }> => {
  const q = new URLSearchParams(
    Object.fromEntries(
      Object.entries(filtros ?? {}).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)])
    )
  ).toString();
  return fiscalFetch(`/api/fiscal/tasas${q ? `?${q}` : ''}`);
};

export const getTasa = (id: string): Promise<{ tasa: Tasa }> =>
  fiscalFetch(`/api/fiscal/tasas/${id}`);

export const updateTasa = (id: string, data: Partial<Tasa>): Promise<{ tasa: Tasa }> =>
  fiscalFetch(`/api/fiscal/tasas/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const getTasaVersiones = (id: string): Promise<{ versiones: Array<{
  id: string; version: number; importe: number | null; moneda: string;
  vigente_desde: string; vigente_hasta: string | null; created_at: string;
}> }> =>
  fiscalFetch(`/api/fiscal/tasas/${id}/versiones`);

export const crearTasa = (data: Partial<Tasa>): Promise<{ tasa: Tasa }> =>
  fiscalFetch('/api/fiscal/tasas', { method: 'POST', body: JSON.stringify(data) });

// ── Recargos (FASE 05) ────────────────────────────────────────────
export const getRecargos = (): Promise<{ recargos: Recargo[] }> =>
  fiscalFetch('/api/fiscal/recargos');

export const crearRecargo = (data: Partial<Recargo>): Promise<{ recargo: Recargo }> =>
  fiscalFetch('/api/fiscal/recargos', { method: 'POST', body: JSON.stringify(data) });

export const updateRecargo = (id: string, data: Partial<Recargo>): Promise<{ recargo: Recargo }> =>
  fiscalFetch(`/api/fiscal/recargos/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const deleteRecargo = (id: string): Promise<{ ok: boolean }> =>
  fiscalFetch(`/api/fiscal/recargos/${id}`, { method: 'DELETE' });

// ── Exoneraciones (FASE 05 · Art. 13) ─────────────────────────────
export const getExoneraciones = (filtros?: {
  estado?: string; empresa_id?: string; ciudadano_id?: string;
}): Promise<{ exoneraciones: Exoneracion[] }> => {
  const q = new URLSearchParams(
    Object.fromEntries(
      Object.entries(filtros ?? {}).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)])
    )
  ).toString();
  return fiscalFetch(`/api/fiscal/exoneraciones${q ? `?${q}` : ''}`);
};

export const crearExoneracion = (data: Partial<Exoneracion>): Promise<{ exoneracion: Exoneracion }> =>
  fiscalFetch('/api/fiscal/exoneraciones', { method: 'POST', body: JSON.stringify(data) });

export const updateExoneracion = (id: string, data: Partial<Exoneracion>): Promise<{ exoneracion: Exoneracion }> =>
  fiscalFetch(`/api/fiscal/exoneraciones/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const getCiudadanoExoneraciones = (): Promise<{ exoneraciones: Exoneracion[] }> =>
  fiscalFetch('/api/fiscal/ciudadano/exoneraciones');

// ── Liquidaciones ─────────────────────────────────────────────────
export const getLiquidaciones = (filtros?: {
  empresa_id?: string; area_id?: string; estado?: string;
}): Promise<{ liquidaciones: Liquidacion[] }> => {
  const q = new URLSearchParams(filtros as any).toString();
  return fiscalFetch(`/api/fiscal/liquidaciones${q ? `?${q}` : ''}`);
};

export const getLiquidacion = (id: string): Promise<{ liquidacion: Liquidacion }> =>
  fiscalFetch(`/api/fiscal/liquidaciones/${id}`);

export const crearLiquidacion = (data: Partial<Liquidacion>): Promise<{ liquidacion: Liquidacion }> =>
  fiscalFetch('/api/fiscal/liquidaciones', { method: 'POST', body: JSON.stringify(data) });

export const crearPagoEGPay = (
  liquidacionId: string,
  pin: string,
): Promise<{ pago: Pago; balance?: number; egpay_referencia?: string; ya_pagado?: boolean }> =>
  fiscalFetch(`/api/fiscal/liquidaciones/${liquidacionId}/pagar`, {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });

// ── Portal ciudadano ──────────────────────────────────────────────
// Cualquier usuario autenticado: catálogo oficial de tasas, liquidación
// propia y pago con PIN. Sin rol fiscal.
export const getCiudadanoAreas = (): Promise<{ areas: Area[] }> =>
  fiscalFetch('/api/fiscal/ciudadano/areas');

export const getCiudadanoTasas = (filtros?: {
  area_id?: string; q?: string; limit?: number; offset?: number;
}): Promise<{ tasas: Tasa[]; total: number; limit: number; offset: number }> => {
  const q = new URLSearchParams(
    Object.fromEntries(
      Object.entries(filtros ?? {}).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)])
    )
  ).toString();
  return fiscalFetch(`/api/fiscal/ciudadano/tasas${q ? `?${q}` : ''}`);
};

export const getCiudadanoTasa = (id: string): Promise<{ tasa: Tasa }> =>
  fiscalFetch(`/api/fiscal/ciudadano/tasas/${id}`);

export const crearLiquidacionCiudadano = (tasaId: string): Promise<{ liquidacion: Liquidacion; ya_existente?: boolean }> =>
  fiscalFetch('/api/fiscal/ciudadano/liquidaciones', {
    method: 'POST',
    body: JSON.stringify({ tasa_id: tasaId }),
  });

export const getLiquidacionesCiudadano = (estado?: string): Promise<{ liquidaciones: Liquidacion[] }> =>
  fiscalFetch(`/api/fiscal/ciudadano/liquidaciones${estado ? `?estado=${encodeURIComponent(estado)}` : ''}`);

export const getLiquidacionCiudadano = (id: string): Promise<{
  liquidacion: Liquidacion;
  pago?: Pago | null;
  exoneracion_nombre?: string | null;
  recargo_estimado?: { importe: number; nombre: string } | null;
}> =>
  fiscalFetch(`/api/fiscal/ciudadano/liquidaciones/${id}`);

export const pagarLiquidacionCiudadano = (
  liquidacionId: string,
  pin: string,
): Promise<{ pago: Pago; balance?: number; egpay_referencia?: string; ya_pagado?: boolean }> =>
  fiscalFetch(`/api/fiscal/ciudadano/liquidaciones/${liquidacionId}/pagar`, {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });

export interface ReciboCiudadano {
  numero_recibo: string;
  pago_id: string;
  liquidacion_id: string;
  concepto: string | null;
  importe: number;
  moneda: string;
  fecha_pago: string;
  estado: string;
  area_nombre?: string | null;
  egpay_referencia: string | null;
  conciliado: boolean;
  base_importe?: number | null;
  recargo_importe?: number | null;
  recargo_nombre?: string | null;
  exoneracion_pct?: number | null;
  exoneracion_nombre?: string | null;
}

export const getReciboCiudadano = (pagoId: string): Promise<{ recibo: ReciboCiudadano }> =>
  fiscalFetch(`/api/fiscal/ciudadano/recibos/${pagoId}`);

// ── Dashboard departamental ───────────────────────────────────────
export const getDashboardDepartamental = (areaId: string): Promise<{
  area?: { id: string; numero: number; nombre: string };
  empresas: { relacionadas: number; pendientes: number; verificadas: number };
  expedientes: { abiertos: number; pendientes: number; resueltos: number };
  licencias: { emitidas: number; por_caducar: number };
  tasas: { liquidadas: number };
  pagos: { pendientes: number; confirmados: number };
}> => fiscalFetch(`/api/fiscal/departamento/${areaId}/dashboard`);

// ── Dashboard empresarial ─────────────────────────────────────────
export const getDashboardEmpresarial = (empresaId: string): Promise<{
  empresa: Empresa;
  expedientes: { total: number; abiertos: number };
  licencias: { total: number; activas: number };
  liquidaciones: { total: number; pendientes: number };
}> => fiscalFetch(`/api/fiscal/empresa/${empresaId}/dashboard`);

// ── Inspecciones ──────────────────────────────────────────────────
export const getInspecciones = (filtros?: {
  empresa_id?: string; area_id?: string; estado?: string;
}): Promise<{ inspecciones: Inspeccion[] }> => {
  const q = new URLSearchParams(filtros as any).toString();
  return fiscalFetch(`/api/fiscal/inspecciones${q ? `?${q}` : ''}`);
};
export const getInspeccion = (id: string): Promise<{ inspeccion: Inspeccion }> =>
  fiscalFetch(`/api/fiscal/inspecciones/${id}`);
export const crearInspeccion = (data: Partial<Inspeccion>): Promise<{ inspeccion: Inspeccion }> =>
  fiscalFetch('/api/fiscal/inspecciones', { method: 'POST', body: JSON.stringify(data) });
export const updateInspeccion = (id: string, data: Partial<Inspeccion>): Promise<{ inspeccion: Inspeccion }> =>
  fiscalFetch(`/api/fiscal/inspecciones/${id}`, { method: 'PUT', body: JSON.stringify(data) });

// ── Relaciones empresa↔área ───────────────────────────────────────
export const getRelaciones = (filtros?: {
  empresa_id?: string; area_id?: string;
}): Promise<{ relaciones: RelacionEmpresaArea[]; total: number }> => {
  const q = new URLSearchParams(filtros as any).toString();
  return fiscalFetch(`/api/fiscal/relaciones${q ? `?${q}` : ''}`);
};

export const crearRelacion = (data: Partial<RelacionEmpresaArea>): Promise<{ relacion: RelacionEmpresaArea }> =>
  fiscalFetch('/api/fiscal/relaciones', { method: 'POST', body: JSON.stringify(data) });

export const updateRelacion = (id: string, data: Partial<RelacionEmpresaArea>): Promise<{ relacion: RelacionEmpresaArea }> =>
  fiscalFetch(`/api/fiscal/relaciones/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const getSugerenciasAreas = (empresaId: string): Promise<{
  sugerencias: Array<{ area_id: string; area_nombre: string; motivo: string }>;
}> => fiscalFetch(`/api/fiscal/relaciones/sugerencias?empresa_id=${encodeURIComponent(empresaId)}`);
// ── Portal empresarial: pagos, documentos, avisos, usuarios y obligaciones ──
export const getPagos = (filtros?: {
  empresa_id?: string; liquidacion_id?: string; estado?: string;
}): Promise<{ pagos: Pago[]; total: number }> => {
  const q = new URLSearchParams(filtros as any).toString();
  return fiscalFetch(`/api/fiscal/pagos${q ? `?${q}` : ''}`);
};

export const getPago = (id: string): Promise<{ pago: Pago }> =>
  fiscalFetch(`/api/fiscal/pagos/${id}`);

export const conciliarPago = (pagoId: string): Promise<{ pago: Pago }> =>
  fiscalFetch(`/api/fiscal/pagos/${pagoId}/conciliar`, { method: 'PUT' });

export const getRecibo = (pagoId: string): Promise<{ recibo: {
  numero_recibo: string; pago_id: string; liquidacion_id: string;
  empresa: string | null; concepto: string | null;
  importe: number; moneda: string; fecha_pago: string;
  fecha_conciliacion: string | null; estado: string;
} }> =>
  fiscalFetch(`/api/fiscal/recibos/${pagoId}`);
export const getDocumentos = (empresaId?: string): Promise<{ documentos: DocumentoFiscal[] }> => {
  const q = empresaId ? `?empresa_id=${encodeURIComponent(empresaId)}` : '';
  return fiscalFetch(`/api/fiscal/documentos${q}`);
};
export const getDocumentoUploadUrl = (empresaId: string): Promise<{ url?: string; error?: string; stub?: boolean }> =>
  fiscalFetch(`/api/fiscal/documentos/upload-url?empresa_id=${encodeURIComponent(empresaId)}`);
export const getNotificaciones = (empresaId: string): Promise<{ notificaciones: NotificacionFiscal[] }> =>
  fiscalFetch(`/api/fiscal/notificaciones?empresa_id=${encodeURIComponent(empresaId)}`);
export const getPortalUsuarios = (empresaId: string): Promise<{ usuarios: UsuarioPortal[] }> =>
  fiscalFetch(`/api/fiscal/empresa/${empresaId}/usuarios`);
export const getObligacionesEmpresa = (empresaId: string): Promise<{ obligaciones: ObligacionFiscal[] }> =>
  fiscalFetch(`/api/fiscal/empresa/${empresaId}/obligaciones`);

// ── Auditoría ─────────────────────────────────────────────────────
export const getAuditoriaLog = (filtros?: {
  user_id?: string;
  accion?: string;
  tabla_afectada?: string;
  empresa_id?: string;
  area_id?: string;
  desde?: string;
  hasta?: string;
  limit?: number;
}): Promise<{ entries: AuditoriaEntry[]; total: number }> => {
  const q = new URLSearchParams(
    Object.fromEntries(Object.entries(filtros ?? {}).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]))
  ).toString();
  return fiscalFetch(`/api/fiscal/auditoria${q ? `?${q}` : ''}`);
};

// ── Informes ──────────────────────────────────────────────────────
export const getInformeEmpresas = (params?: {
  empresa_id?: string;
  desde?: string;
  hasta?: string;
}): Promise<{
  empresas: Array<{
    empresa_id: string;
    razon_social: string;
    nombre_comercial: string;
    nif: string;
    municipio: string;
    estado: string;
    expedientes: number;
    licencias: number;
    liquidaciones: number;
    pagos: number;
    total_liquidado: number;
    moneda: string;
  }>;
}> => {
  const q = new URLSearchParams(
    Object.fromEntries(Object.entries(params ?? {}).filter(([, v]) => v != null) as any)
  ).toString();
  return fiscalFetch(`/api/fiscal/informes/empresas${q ? `?${q}` : ''}`);
};

export const getInformeActividad = (params?: {
  area_id?: string;
}): Promise<{
  grupos: Array<{
    actividad: string;
    total_empresas: number;
    estados: Record<string, number>;
  }>;
}> => {
  const q = new URLSearchParams(
    Object.fromEntries(Object.entries(params ?? {}).filter(([, v]) => v != null) as any)
  ).toString();
  return fiscalFetch(`/api/fiscal/informes/actividad${q ? `?${q}` : ''}`);
};

export const getInformeTasas = (params?: {
  area_id?: string;
  desde?: string;
  hasta?: string;
}): Promise<{
  tasas: Array<{
    tasa_id: string;
    concepto: string;
    area_nombre: string;
    total_liquidaciones: number;
    total_liquidado: number;
    moneda: string;
    pagos_confirmados: number;
    pagos_pendientes: number;
    tasa_pago_medio: number;
  }>;
}> => {
  const q = new URLSearchParams(
    Object.fromEntries(Object.entries(params ?? {}).filter(([, v]) => v != null) as any)
  ).toString();
  return fiscalFetch(`/api/fiscal/informes/tasas${q ? `?${q}` : ''}`);
};

export const getInformeMunicipio = (params?: {
  area_id?: string;
}): Promise<{
  municipios: Array<{
    municipio: string;
    total_empresas: number;
    total_expedientes: number;
    expedientes_abiertos: number;
    licencias_activas: number;
  }>;
}> => {
  const q = new URLSearchParams(
    Object.fromEntries(Object.entries(params ?? {}).filter(([, v]) => v != null) as any)
  ).toString();
  return fiscalFetch(`/api/fiscal/informes/municipio${q ? `?${q}` : ''}`);
};
