-- ══════════════════════════════════════════════════════════════════
-- PEGAR_fiscal_COMPLETO.sql
-- Pegar COMPLETO en Supabase → SQL Editor (producción: fqfxtjnfhvpggssbymdn)
-- y pulsar RUN. Es idempotente: se puede ejecutar más de una vez.
--
-- Consolida, en orden:
--   1) PEGAR_fiscal_01_schema.sql   (esquema fiscal + 19 tablas)
--   2) PEGAR_fiscal_02_areas_seed.sql (22 áreas ministeriales)
--   3) Permisos + RLS + exposición del esquema fiscal a la API
--      (NECESARIO: sin esto, /api/fiscal/* falla y la app muestra
--       los tres espacios con candado)
--   4) PEGAR_fiscal_04_admin_bucket.sql (bucket fiscal-documentos +
--      rol fiscal_admin_central para el teléfono 555570323)
--   5) Verificación (solo SELECTs)
--
-- Si la cuenta de EgChat del teléfono NO es 555570323, cambiar ese
-- número en la sección 4 antes de ejecutar.
-- ══════════════════════════════════════════════════════════════════

-- ── 1. ESQUEMA (PEGAR_fiscal_01_schema.sql) ───────────────────────
CREATE SCHEMA IF NOT EXISTS fiscal;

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

CREATE TABLE IF NOT EXISTS fiscal.user_roles (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid          NOT NULL,
  role            text          NOT NULL,
  area_id         uuid          REFERENCES fiscal.areas(id) ON DELETE SET NULL,
  empresa_id      uuid,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT user_roles_unique UNIQUE (user_id, role, area_id, empresa_id)
);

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

CREATE TABLE IF NOT EXISTS fiscal.empresa_documentos (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id      uuid          NOT NULL REFERENCES fiscal.empresas(id) ON DELETE CASCADE,
  tipo            text,
  nombre          text,
  url             text,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  created_by      uuid
);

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
  created_at          timestamptz   NOT NULL DEFAULT now()
);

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

CREATE TABLE IF NOT EXISTS fiscal.recibos (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  pago_id         uuid          NOT NULL REFERENCES fiscal.pagos(id) ON DELETE CASCADE,
  numero          varchar(80)   NOT NULL,
  datos_json      jsonb,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT recibos_numero_unique UNIQUE (numero)
);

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

-- ── 2. ÁREAS (PEGAR_fiscal_02_areas_seed.sql) ─────────────────────
INSERT INTO fiscal.areas (id, numero, nombre, estado) VALUES
  (gen_random_uuid(),  1, 'Presidencia de Gobierno',                                               'activa'),
  (gen_random_uuid(),  2, 'Aviación Civil e Infraestructuras Aeronáuticas',                         'activa'),
  (gen_random_uuid(),  3, 'Asuntos Exteriores Cooperación Internacional y Diáspora',                'activa'),
  (gen_random_uuid(),  4, 'Economía Hacienda Planificación y Desarrollo Económico',                 'activa'),
  (gen_random_uuid(),  5, 'Turismo e Infraestructuras Turísticas',                                  'activa'),
  (gen_random_uuid(),  6, 'Electricidad y Energías Renovables',                                     'activa'),
  (gen_random_uuid(),  7, 'Transportes Telecomunicación y Sistemas de Inteligencia Artificial',     'activa'),
  (gen_random_uuid(),  8, 'Justicia Culto y Derechos Humanos',                                      'activa'),
  (gen_random_uuid(),  9, 'Hidrocarburos y Desarrollo Minero',                                      'activa'),
  (gen_random_uuid(), 10, 'Seguridad Nacional',                                                     'activa'),
  (gen_random_uuid(), 11, 'Función Reforma Administrativa y Seguridad Social',                      'activa'),
  (gen_random_uuid(), 12, 'Igualdad de Género Asuntos Sociales y Artesanía',                        'activa'),
  (gen_random_uuid(), 13, 'Comercio Promoción de Empresas e Industrias',                            'activa'),
  (gen_random_uuid(), 14, 'Agricultura Ganadería Bosques Pesca y Medio Ambiente',                   'activa'),
  (gen_random_uuid(), 15, 'Educación Enseñanza Profesional y Deportes',                             'activa'),
  (gen_random_uuid(), 16, 'Defensa Nacional',                                                       'activa'),
  (gen_random_uuid(), 17, 'Interior y Corporaciones Locales',                                       'activa'),
  (gen_random_uuid(), 18, 'Trabajo y Fomento de Empleo',                                            'activa'),
  (gen_random_uuid(), 19, 'Obras Pública Viviendas y Urbanismo',                                    'activa'),
  (gen_random_uuid(), 20, 'Información Prensa y Cultura',                                           'activa'),
  (gen_random_uuid(), 21, 'Sanidad Bienestar Social e Infraestructuras Sanitarias',                 'activa'),
  (gen_random_uuid(), 22, 'Catastro y Ordenación de Tierras',                                       'activa')
ON CONFLICT (numero) DO NOTHING;

-- ── 3. PERMISOS + RLS + EXPOSICIÓN DEL ESQUEMA ────────────────────
-- El backend (server/index.js) usa supabase-js con .schema('fiscal')
-- y la service key: PostgREST debe tener 'fiscal' en sus esquemas
-- expuestos y service_role necesita privilegios sobre el esquema.
GRANT USAGE ON SCHEMA fiscal TO service_role, authenticated, anon;
GRANT ALL ON ALL TABLES IN SCHEMA fiscal TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA fiscal TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA fiscal GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA fiscal GRANT ALL ON SEQUENCES TO service_role;

-- RLS en todas las tablas fiscales: service_role la omite (BYPASSRLS),
-- anon/authenticated quedan sin acceso (no hay políticas para ellos).
-- Evita que exponer el esquema publique los datos fiscales.
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'fiscal' LOOP
    EXECUTE format('ALTER TABLE fiscal.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END
$$;

-- La política de auditoría era para PUBLIC; limitarla al backend.
ALTER POLICY auditoria_insert_only ON fiscal.auditoria_log TO service_role;

-- Exponer 'fiscal' a PostgREST (equivale a Settings → API → Exposed
-- schemas en el dashboard). Conserva los esquemas ya expuestos.
ALTER ROLE authenticator SET pgrst.db_schemas = 'public, graphql_public, fiscal';
NOTIFY pgrst, 'reload config';

-- ── 4. BUCKET + ROL ADMIN (PEGAR_fiscal_04_admin_bucket.sql) ──────
INSERT INTO storage.buckets (id, name, public)
VALUES ('fiscal-documentos', 'fiscal-documentos', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO fiscal.user_roles (user_id, role)
SELECT u.id, 'fiscal_admin_central'
FROM public.users u
WHERE right(regexp_replace(u.phone, '\D', '', 'g'), 9) = '555570323'
  AND NOT EXISTS (
    SELECT 1 FROM fiscal.user_roles r
    WHERE r.user_id = u.id
      AND r.role = 'fiscal_admin_central'
  )
LIMIT 1;

-- ── 5. VERIFICACIÓN (solo SELECTs) ────────────────────────────────
SELECT 'tablas_fiscal'      AS medida, count(*)::text AS valor
  FROM information_schema.tables
  WHERE table_schema = 'fiscal'
    AND table_type   = 'BASE TABLE'
UNION ALL
SELECT 'areas_sembradas'    AS medida, count(*)::text AS valor
  FROM fiscal.areas
UNION ALL
SELECT 'rls_politicas_fiscal' AS medida, count(*)::text AS valor
  FROM pg_policies
  WHERE schemaname = 'fiscal'
UNION ALL
SELECT 'unique_empresas_nif' AS medida,
       CASE WHEN count(*) > 0 THEN 'SI' ELSE 'NO' END AS valor
  FROM pg_indexes
  WHERE schemaname  = 'fiscal'
    AND tablename   = 'empresas'
    AND indexname   = 'empresas_nif_unique'
UNION ALL
SELECT 'unique_areas_numero' AS medida,
       CASE WHEN count(*) > 0 THEN 'SI' ELSE 'NO' END AS valor
  FROM pg_indexes
  WHERE schemaname  = 'fiscal'
    AND tablename   = 'areas'
    AND indexname   = 'areas_numero_unique';

SELECT id, name, public FROM storage.buckets WHERE id = 'fiscal-documentos';

SELECT r.user_id, u.phone, u.full_name, r.role
FROM fiscal.user_roles r
JOIN public.users u ON u.id = r.user_id
WHERE r.role = 'fiscal_admin_central';
