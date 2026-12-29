-- ============================================================
-- PEGAR_fiscal_01_schema.sql
-- Schema completo idempotente del módulo fiscal de EGChat.
-- Ejecutar completo; verificación inline al final.
-- ============================================================

CREATE SCHEMA IF NOT EXISTS fiscal;

-- ── Áreas administrativas ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.areas (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  numero          integer       NOT NULL,
  nombre          text          NOT NULL,
  unidad_vinculada_id uuid      REFERENCES fiscal.areas(id) ON DELETE SET NULL,
  estado          text          NOT NULL DEFAULT 'activa',
  created_at      timestamptz   NOT NULL DEFAULT now(),
  updated_at      timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT areas_numero_unique UNIQUE (numero)
);

-- ── Unidades administrativas ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.unidades_administrativas (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre          text          NOT NULL,
  tipo            text,
  area_id         uuid          REFERENCES fiscal.areas(id) ON DELETE SET NULL,
  responsable     text,
  estado          text          NOT NULL DEFAULT 'activa',
  created_at      timestamptz   NOT NULL DEFAULT now(),
  updated_at      timestamptz   NOT NULL DEFAULT now()
);

-- ── Área ↔ Unidad (historial de asociaciones) ────────────────────
CREATE TABLE IF NOT EXISTS fiscal.area_unidades (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  area_id         uuid          NOT NULL REFERENCES fiscal.areas(id) ON DELETE CASCADE,
  unidad_id       uuid          NOT NULL REFERENCES fiscal.unidades_administrativas(id) ON DELETE CASCADE,
  nombre_unidad   text,
  tipo            text,
  responsable     text,
  activa          boolean       NOT NULL DEFAULT true,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  created_by      uuid
);

-- ── Roles de usuario fiscal ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.user_roles (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid          NOT NULL,
  role            text          NOT NULL,
  area_id         uuid          REFERENCES fiscal.areas(id) ON DELETE SET NULL,
  empresa_id      uuid,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT user_roles_unique UNIQUE (user_id, role, area_id, empresa_id)
);

-- ── Empresas ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.empresas (
  id                          uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  razon_social                text          NOT NULL,
  nombre_comercial            text,
  nif                         varchar(50)   NOT NULL,
  numero_registro_mercantil   text,
  forma_juridica              text,
  actividad_principal         text,
  actividades_secundarias     text[]        DEFAULT '{}',
  domicilio                   text,
  provincia                   text,
  municipio                   text,
  telefono                    varchar(30),
  email                       text,
  representante_legal         text,
  doc_identidad               text,
  fecha_registro              date,
  estado                      text          NOT NULL DEFAULT 'borrador',
  created_at                  timestamptz   NOT NULL DEFAULT now(),
  updated_at                  timestamptz   NOT NULL DEFAULT now(),
  created_by                  uuid,
  CONSTRAINT empresas_nif_unique UNIQUE (nif)
);

-- ── Sucursales ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.sucursales (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id      uuid          NOT NULL REFERENCES fiscal.empresas(id) ON DELETE CASCADE,
  nombre          text          NOT NULL,
  direccion       text,
  municipio       text,
  actividad       text,
  responsable     text,
  estado          text          NOT NULL DEFAULT 'activa',
  created_at      timestamptz   NOT NULL DEFAULT now(),
  updated_at      timestamptz   NOT NULL DEFAULT now()
);

-- ── Representantes ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.representantes (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id      uuid          NOT NULL REFERENCES fiscal.empresas(id) ON DELETE CASCADE,
  nombre          text          NOT NULL,
  doc_identidad   text,
  cargo           text,
  email           text,
  telefono        varchar(30),
  activo          boolean       NOT NULL DEFAULT true,
  created_at      timestamptz   NOT NULL DEFAULT now()
);

-- ── Documentos de empresa ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.empresa_documentos (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id      uuid          NOT NULL REFERENCES fiscal.empresas(id) ON DELETE CASCADE,
  tipo            text,
  nombre          text,
  url             text,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  created_by      uuid
);

-- ── Relación empresa ↔ área ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.empresa_areas (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id      uuid          NOT NULL REFERENCES fiscal.empresas(id) ON DELETE CASCADE,
  area_id         uuid          NOT NULL REFERENCES fiscal.areas(id) ON DELETE CASCADE,
  motivo          text,
  tipo            text,
  estado          text          DEFAULT 'activa',
  responsable     text,
  fecha_desde     date,
  fecha_hasta     date,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  updated_at      timestamptz   NOT NULL DEFAULT now()
);

-- ── Expedientes ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.expedientes (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id      uuid          NOT NULL REFERENCES fiscal.empresas(id) ON DELETE CASCADE,
  area_id         uuid          NOT NULL REFERENCES fiscal.areas(id) ON DELETE RESTRICT,
  tipo            text,
  titulo          text          NOT NULL,
  descripcion     text,
  estado          text          NOT NULL DEFAULT 'abierto',
  asignado_a      uuid,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  updated_at      timestamptz   NOT NULL DEFAULT now(),
  created_by      uuid
);

-- ── Historial de expediente ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.expediente_historial (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  expediente_id   uuid          NOT NULL REFERENCES fiscal.expedientes(id) ON DELETE CASCADE,
  accion          text          NOT NULL,
  estado_anterior text,
  estado_nuevo    text,
  notas           text,
  usuario_id      uuid,
  created_at      timestamptz   NOT NULL DEFAULT now()
);

-- ── Licencias ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.licencias (
  id                  uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id          uuid          NOT NULL REFERENCES fiscal.empresas(id) ON DELETE CASCADE,
  area_id             uuid          NOT NULL REFERENCES fiscal.areas(id) ON DELETE RESTRICT,
  tipo                text,
  numero              varchar(80)   NOT NULL,
  fecha_emision       date,
  fecha_vencimiento   date,
  estado              text          NOT NULL DEFAULT 'pendiente',
  notas               text,
  created_at          timestamptz   NOT NULL DEFAULT now(),
  updated_at          timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT licencias_numero_unique UNIQUE (numero)
);

-- ── Inspecciones ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.inspecciones (
  id                  uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id          uuid          NOT NULL REFERENCES fiscal.empresas(id) ON DELETE CASCADE,
  area_id             uuid          NOT NULL REFERENCES fiscal.areas(id) ON DELETE RESTRICT,
  fecha_programada    date,
  fecha_realizada     date,
  inspector_id        uuid,
  estado              text          NOT NULL DEFAULT 'programada',
  observaciones       text,
  resultado           text,
  created_at          timestamptz   NOT NULL DEFAULT now(),
  updated_at          timestamptz   NOT NULL DEFAULT now()
);

-- ── Tasas ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.tasas (
  id                      uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  referencia_legal        text,
  concepto                text          NOT NULL,
  descripcion             text,
  area_id                 uuid          NOT NULL REFERENCES fiscal.areas(id) ON DELETE RESTRICT,
  unidad_id               uuid          REFERENCES fiscal.unidades_administrativas(id) ON DELETE SET NULL,
  unidad_calculo          text,
  importe                 numeric(18,2),
  moneda                  varchar(10)   NOT NULL DEFAULT 'XAF',
  fundamento_normativo    text,
  pagina_referencia       text,
  vigente_desde           date          NOT NULL DEFAULT CURRENT_DATE,
  vigente_hasta           date,
  version                 integer       NOT NULL DEFAULT 1,
  activa                  boolean       NOT NULL DEFAULT true,
  created_at              timestamptz   NOT NULL DEFAULT now(),
  updated_at              timestamptz   NOT NULL DEFAULT now()
);

-- ── Versiones de tasas ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.tasas_versiones (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  tasa_id         uuid          NOT NULL REFERENCES fiscal.tasas(id) ON DELETE CASCADE,
  version         integer       NOT NULL,
  importe         numeric(18,2),
  moneda          varchar(10)   NOT NULL DEFAULT 'XAF',
  vigente_desde   date          NOT NULL,
  vigente_hasta   date,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  created_by      uuid
);

-- ── Liquidaciones ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.liquidaciones (
  id                  uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id          uuid          NOT NULL REFERENCES fiscal.empresas(id) ON DELETE CASCADE,
  tasa_id             uuid          NOT NULL REFERENCES fiscal.tasas(id) ON DELETE RESTRICT,
  area_id             uuid          NOT NULL REFERENCES fiscal.areas(id) ON DELETE RESTRICT,
  concepto            text,
  importe             numeric(18,2) NOT NULL,
  moneda              varchar(10)   NOT NULL DEFAULT 'XAF',
  estado              text          NOT NULL DEFAULT 'pendiente',
  egpay_referencia    text,
  created_at          timestamptz   NOT NULL DEFAULT now(),
  updated_at          timestamptz   NOT NULL DEFAULT now(),
  created_by          uuid
);

-- ── Pagos ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.pagos (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  liquidacion_id  uuid          NOT NULL REFERENCES fiscal.liquidaciones(id) ON DELETE CASCADE,
  monto           numeric(18,2) NOT NULL,
  moneda          varchar(10)   NOT NULL DEFAULT 'XAF',
  estado          text          NOT NULL DEFAULT 'pendiente',
  egpay_response  jsonb,
  conciliado      boolean       NOT NULL DEFAULT false,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  updated_at      timestamptz   NOT NULL DEFAULT now()
);

-- ── Recibos ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.recibos (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  pago_id         uuid          NOT NULL REFERENCES fiscal.pagos(id) ON DELETE CASCADE,
  numero          varchar(80)   NOT NULL,
  datos_json      jsonb,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT recibos_numero_unique UNIQUE (numero)
);

-- ── Auditoría log ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal.auditoria_log (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid,
  rol             text,
  area_id         uuid,
  empresa_id      uuid,
  accion          text          NOT NULL,
  tabla_afectada  text,
  registro_id     uuid,
  valor_anterior  jsonb,
  valor_nuevo     jsonb,
  resultado       text          NOT NULL DEFAULT 'exito',
  ip              inet,
  created_at      timestamptz   NOT NULL DEFAULT now()
);

-- RLS en auditoria_log: solo INSERT permitido (registro inmutable)
ALTER TABLE fiscal.auditoria_log ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'auditoria_log'
      AND schemaname = 'fiscal'
      AND policyname = 'auditoria_insert_only'
  ) THEN
    CREATE POLICY auditoria_insert_only
      ON fiscal.auditoria_log
      FOR INSERT
      WITH CHECK (true);
  END IF;
END
$$;

-- ── Verificación inline: contar tablas creadas en el esquema fiscal ──
SELECT
  'tablas_creadas_en_fiscal' AS medida,
  count(*)::text             AS valor
FROM information_schema.tables
WHERE table_schema = 'fiscal'
  AND table_type = 'BASE TABLE';
