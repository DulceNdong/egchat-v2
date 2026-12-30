#!/usr/bin/env python3
"""Genera PEGAR_fiscal_05_tasas_seed.sql a partir de tasas.json.

El seed es idempotente: upsert por referencia_legal (LEY-2025-T4-xxxx /
LEY-2025-ANX-xxxx). Re-ejecutarlo refresca concepto e importes sin duplicar.
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / 'PEGAR_fiscal_05_tasas_seed.sql'
CHUNK = 400

FUND_TASA = ('Ley de Tasas Fiscales, Exacciones Parafiscales y Precios Públicos 2025 '
             '(reforma de la Ley nº 10/2017), Título IV')
FUND_ANX = ('Ley de Tasas Fiscales, Exacciones Parafiscales y Precios Públicos 2025 '
            '(reforma de la Ley nº 10/2017), Anexo de Precios Públicos')


def q(s):
    if s is None:
        return 'NULL'
    return "'" + str(s).replace("'", "''") + "'"


def num(v):
    if v is None:
        return 'NULL'
    return f'{v:.2f}'


def main():
    rows = json.load(open(HERE / 'tasas.json'))
    for r in rows:
        r['ref'] = ('LEY-2025-T4-' if r['seccion'] == 'tasa' else 'LEY-2025-ANX-') + f"{r['numero']:04d}"
        r['fund'] = FUND_TASA if r['seccion'] == 'tasa' else FUND_ANX

    parts = []
    parts.append(f"""-- ══════════════════════════════════════════════════════════════════
-- PEGAR_fiscal_05_tasas_seed.sql
-- Pegar COMPLETO en Supabase → SQL Editor (producción: fqfxtjnfhvpggssbymdn)
-- y pulsar RUN. Idempotente: upsert por referencia_legal.
--
-- Generado por scripts/fiscal/gen_seed.py desde tasas.json (parser de
-- scripts/fiscal/parse_tasas.py sobre la ley de tasas 2025 oficial).
--   · 1.982 tasas del Título IV (series oficiales por departamento OK)
--   · 612 precios públicos del anexo (serie 1-613; la 34 no existe en
--     el documento original). El anexo usa numeración propia de
--     departamentos, mapeada a las 22 áreas oficiales.
--   · Importes variables (%, rangos, "Según Convenio"…) quedan en
--     importe_texto con importe NULL: la vista ciudadana los muestra
--     como informativos, sin cobro.
--   · vigente_desde = 2026-01-01 (Disposición Final de la Ley).
--
-- Incluye los ajustes de esquema del portal ciudadano:
--   liquidaciones.empresa_id pasa a opcional + ciudadano_id, y
--   tasas.importe_texto para el importe literal de la ley.
-- ══════════════════════════════════════════════════════════════════

-- ── 1. AJUSTES DE ESQUEMA (portal ciudadano) ──────────────────────
ALTER TABLE fiscal.liquidaciones ALTER COLUMN empresa_id DROP NOT NULL;
ALTER TABLE fiscal.liquidaciones ADD COLUMN IF NOT EXISTS ciudadano_id uuid;
CREATE INDEX IF NOT EXISTS liquidaciones_ciudadano_idx
  ON fiscal.liquidaciones (ciudadano_id);
ALTER TABLE fiscal.tasas ADD COLUMN IF NOT EXISTS importe_texto text;

-- Clave de idempotencia del seed (admite varios NULL).
CREATE UNIQUE INDEX IF NOT EXISTS tasas_referencia_legal_unique
  ON fiscal.tasas (referencia_legal);

GRANT ALL ON ALL TABLES IN SCHEMA fiscal TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA fiscal TO service_role;
""")

    for i in range(0, len(rows), CHUNK):
        chunk = rows[i:i + CHUNK]
        values = []
        for j, r in enumerate(chunk):
            if j == 0:
                tup = (f"({q(r['ref'])}::text, {q(r['concepto'])}::text, {q(r['grupo'])}::text, "
                       f"{r['area_numero']}::int, {q(r['unidad_calculo'])}::text, {num(r['importe'])}::numeric, "
                       f"{q(r['importe_texto'])}::text, {q(str(r['pagina']))}::text, {q(r['fund'])}::text)")
            else:
                tup = (f"({q(r['ref'])}, {q(r['concepto'])}, {q(r['grupo'])}, "
                       f"{r['area_numero']}, {q(r['unidad_calculo'])}, {num(r['importe'])}, "
                       f"{q(r['importe_texto'])}, {q(str(r['pagina']))}, {q(r['fund'])})")
            values.append(tup)
        joined = ',\n'.join(values)
        parts.append(f"""
-- ── Seed bloque {i // CHUNK + 1} ({len(chunk)} filas) ──
INSERT INTO fiscal.tasas
  (referencia_legal, concepto, descripcion, area_id, unidad_calculo,
   importe, importe_texto, moneda, fundamento_normativo, pagina_referencia,
   vigente_desde, version, activa)
SELECT v.ref, v.concepto, v.descripcion, a.id, v.unidad_calculo,
       v.importe, v.importe_texto, 'XAF', v.fundamento, v.pagina,
       DATE '2026-01-01', 1, true
FROM (VALUES
{joined}
) AS v(ref, concepto, descripcion, area_numero, unidad_calculo, importe, importe_texto, pagina, fundamento)
JOIN fiscal.areas a ON a.numero = v.area_numero
ON CONFLICT (referencia_legal) DO UPDATE SET
  concepto = EXCLUDED.concepto,
  descripcion = EXCLUDED.descripcion,
  area_id = EXCLUDED.area_id,
  unidad_calculo = EXCLUDED.unidad_calculo,
  importe = EXCLUDED.importe,
  importe_texto = EXCLUDED.importe_texto,
  moneda = EXCLUDED.moneda,
  fundamento_normativo = EXCLUDED.fundamento_normativo,
  pagina_referencia = EXCLUDED.pagina_referencia,
  vigente_desde = EXCLUDED.vigente_desde,
  activa = true,
  updated_at = now();
""")

    parts.append("""
-- ── VERIFICACIÓN (solo SELECTs) ───────────────────────────────────
SELECT 'tasas_titulo_iv' AS medida, count(*)::text AS valor
  FROM fiscal.tasas WHERE referencia_legal LIKE 'LEY-2025-T4-%'
UNION ALL
SELECT 'precios_publicos_anexo', count(*)::text
  FROM fiscal.tasas WHERE referencia_legal LIKE 'LEY-2025-ANX-%'
UNION ALL
SELECT 'tasas_con_importe_fijo', count(*)::text
  FROM fiscal.tasas WHERE referencia_legal LIKE 'LEY-2025-%' AND importe IS NOT NULL
UNION ALL
SELECT 'tasas_importe_variable', count(*)::text
  FROM fiscal.tasas WHERE referencia_legal LIKE 'LEY-2025-%' AND importe IS NULL;

SELECT a.numero, a.nombre, count(t.id) AS tasas
FROM fiscal.areas a
LEFT JOIN fiscal.tasas t ON t.area_id = a.id AND t.referencia_legal LIKE 'LEY-2025-%'
GROUP BY a.numero, a.nombre
ORDER BY a.numero;

SELECT column_name FROM information_schema.columns
WHERE table_schema = 'fiscal' AND table_name = 'liquidaciones'
  AND column_name = 'ciudadano_id';
""")

    OUT.write_text(''.join(parts), encoding='utf-8')
    print(f'escrito {OUT} ({OUT.stat().st_size} bytes, {len(rows)} filas)')


if __name__ == '__main__':
    main()
