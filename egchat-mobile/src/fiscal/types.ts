export enum FiscalRole {
  fiscal_admin_central = 'fiscal_admin_central',
  fiscal_supervisor = 'fiscal_supervisor',
  fiscal_admin_dept = 'fiscal_admin_dept',
  fiscal_director_dept = 'fiscal_director_dept',
  fiscal_tecnico = 'fiscal_tecnico',
  fiscal_admin_empresa = 'fiscal_admin_empresa',
  fiscal_empleado_empresa = 'fiscal_empleado_empresa',
}

export interface Empresa {
  id: string;
  razon_social: string;
  nombre_comercial: string;
  nif: string;
  numero_registro_mercantil: string;
  forma_juridica: string;
  actividad_principal: string;
  actividades_secundarias: string[];
  domicilio: string;
  provincia: string;
  municipio: string;
  telefono: string;
  email: string;
  representante_legal: string;
  doc_identidad: string;
  fecha_registro: string;
  estado: 'borrador' | 'pendiente' | 'en_revision' | 'verificada' | 'rechazada' | 'suspendida' | 'inactiva';
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface Sucursal {
  id: string;
  empresa_id: string;
  nombre: string;
  direccion: string;
  municipio: string;
  actividad: string;
  responsable: string;
  estado: string;
  created_at: string;
  updated_at: string;
}

export interface Area {
  id: string;
  numero: number;
  nombre: string;
  unidad_vinculada_id: string | null;
  estado: string;
}

export interface UnidadAdministrativa {
  id: string;
  nombre: string;
  tipo: string;
  area_id: string;
  responsable: string;
  estado: string;
  created_at: string;
  updated_at: string;
}

export interface ExpedienteHistorial {
  id: string;
  expediente_id: string;
  accion: string;
  estado_anterior: string;
  estado_nuevo: string;
  notas: string;
  usuario_id: string;
  created_at: string;
}

export interface Expediente {
  id: string;
  empresa_id: string;
  area_id: string;
  tipo: string;
  titulo: string;
  descripcion: string;
  estado: 'abierto' | 'pendiente' | 'en_revision' | 'resuelto' | 'archivado';
  asignado_a: string | null;
  historial: ExpedienteHistorial[];
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface Licencia {
  id: string;
  empresa_id: string;
  area_id: string;
  tipo: string;
  numero: string;
  fecha_emision: string | null;
  fecha_vencimiento: string | null;
  estado: string;
  notas: string;
  created_at: string;
  updated_at: string;
}

export interface Inspeccion {
  id: string;
  empresa_id: string;
  area_id: string;
  fecha_programada: string;
  fecha_realizada: string | null;
  inspector_id: string | null;
  estado: string;
  observaciones: string;
  resultado: string;
  created_at: string;
  updated_at: string;
}

export interface Tasa {
  id: string;
  referencia_legal: string;
  concepto: string;
  descripcion: string;
  area_id: string;
  unidad_id: string | null;
  unidad_calculo: string;
  importe: number | null;
  importe_texto?: string | null;
  moneda: string;
  fundamento_normativo: string;
  pagina_referencia: string;
  vigente_desde: string;
  vigente_hasta: string | null;
  version: number;
  activa: boolean;
}

export interface Liquidacion {
  id: string;
  empresa_id: string | null;
  ciudadano_id?: string | null;
  tasa_id: string;
  area_id: string;
  concepto: string;
  importe: number;
  base_importe?: number | null;
  fecha_limite?: string | null;
  recargo_importe?: number | null;
  recargo_id?: string | null;
  exoneracion_id?: string | null;
  exoneracion_pct?: number | null;
  moneda: string;
  estado: 'pendiente' | 'iniciado' | 'pagada' | 'confirmado' | 'rechazado' | 'anulado' | 'pendiente_conciliacion' | 'conciliado';
  egpay_referencia: string | null;
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface Recargo {
  id: string;
  nombre: string;
  descripcion: string | null;
  tipo: 'porcentaje' | 'fijo';
  valor: number;
  area_id: string | null;
  tasa_id: string | null;
  dias_gracia: number;
  fundamento_normativo: string | null;
  vigente_desde: string;
  vigente_hasta: string | null;
  activo: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface Exoneracion {
  id: string;
  nombre: string;
  descripcion: string | null;
  beneficiario_tipo: string;
  porcentaje: number;
  empresa_id: string | null;
  ciudadano_id: string | null;
  area_id: string | null;
  tasa_id: string | null;
  fundamento_normativo: string;
  requiere_acreditacion: boolean;
  estado: 'pendiente' | 'aprobada' | 'rechazada' | 'revocada';
  aprobada_por: string | null;
  fecha_aprobacion: string | null;
  vigente_desde: string;
  vigente_hasta: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface Pago {
  id: string;
  liquidacion_id: string;
  monto: number;
  moneda: string;
  estado: string;
  egpay_response: any;
  conciliado: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuditoriaEntry {
  id: string;
  user_id: string;
  rol: string;
  area_id: string;
  empresa_id: string;
  accion: string;
  tabla_afectada: string;
  registro_id: string;
  valor_anterior: any;
  valor_nuevo: any;
  resultado: string;
  ip: string;
  created_at: string;
}

export interface RelacionEmpresaArea {
  id: string;
  empresa_id: string;
  area_id: string;
  motivo: string | null;
  tipo: string | null;
  estado: string | null;
  responsable: string | null;
  fecha_desde: string | null;
  fecha_hasta: string | null;
  created_at: string;
  updated_at: string;
  // Campos enriquecidos por el API en el listado.
  empresa_nombre?: string | null;
  area_numero?: number | null;
  area_nombre?: string | null;
}

export interface FiscalUserRole {
  role: FiscalRole;
  area_id: string | null;
  empresa_id: string | null;
}
export interface DocumentoFiscal {
  id: string;
  empresa_id: string;
  tipo: string | null;
  nombre: string | null;
  url: string | null;
  created_at: string;
}
export interface NotificacionFiscal {
  id: string;
  empresa_id: string;
  titulo: string | null;
  mensaje: string | null;
  leida: boolean | null;
  created_at: string;
}
export interface UsuarioPortal {
  id: string;
  user_id: string;
  role: FiscalRole;
  area_id: string | null;
  empresa_id: string | null;
  created_at?: string;
}
export interface ObligacionFiscal {
  id: string;
  tipo: 'liquidacion' | 'licencia' | 'expediente';
  titulo: string;
  detalle: string;
  fecha_limite: string | null;
  estado: string;
}

