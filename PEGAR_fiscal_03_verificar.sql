-- ============================================================
-- PEGAR_fiscal_03_verificar.sql
-- Solo SELECTs de verificación — no modifica nada.
-- Pegar después de los archivos 01 y 02.
-- ============================================================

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
