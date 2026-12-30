#!/usr/bin/env python3
"""Parser de la Ley de Tasas 2025 de Guinea Ecuatorial.

Lee pdf_pages.json (texto por página extraído con PDFKit) y produce:
  - tasas.json: las 1.982 tasas (Título IV) + 613 precios públicos (anexo)
  - informe de validación contra el cuadro recapitulativo oficial (p20-21)

Correcciones conocidas del documento:
  - Los rangos de peso (p34, "<=2000KG", "5. 701 kg a 15. 000 kg") son parte
    del concepto de la fila, con un único importe.
  - "250.00" + "0" en líneas consecutivas es un salto de línea de "250.000".
  - En el anexo no existe la fila 34 (salta de 33 a 35).
  - El anexo numera sus departamentos del 1 al 7; se mapean a las 22 áreas
    oficiales por nombre.
  - Importes variables ("2,00%", "200.000 a 800.000", "Gratuito") se
    conservan como texto; solo los importes fijos pasan a numeric.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent

# Cuadro recapitulativo oficial (p20-21): numero -> (serie_inicial, serie_final, total)
RESUMEN_OFICIAL = {
    1: (1, 6, 6), 2: (7, 422, 416), 3: (423, 448, 26), 4: (449, 479, 31),
    5: (480, 544, 65), 6: (545, 572, 28), 7: (573, 786, 214), 8: (787, 982, 196),
    9: (983, 1004, 22), 10: (1005, 1043, 39), 11: (1044, 1058, 15),
    12: (1059, 1071, 13), 13: (1072, 1343, 272), 14: (1344, 1644, 301),
    15: (1645, 1692, 48), 16: (1693, 1726, 34), 17: (1727, 1768, 42),
    18: (1769, 1791, 23), 19: (1792, 1824, 33), 20: (1825, 1896, 72),
    21: (1897, 1952, 56), 22: (1953, 1982, 30),
}

# Nombres tal como aparecen impresos (cabecera + salto de línea unidos).
DEPTS_TASAS = {
    1: 'PRESIDENCIA DE GOBIERNO',
    2: 'MINISTERIO DE AVIACION CIVIL E INFRAESTRUCTURAS AERONAUTICAS',
    3: 'MINISTERIO DE ASUNTOS EXTERIORES, COOPERACION INTERNACIONAL Y DIASPORA',
    4: 'MINISTERIO DE HACIENDA, PLANIFICACIÓN Y DESARROLLO ECONOMICO',
    5: 'MINISTERIO DE TURISMO E INFRAESTRUCTURAS TURÍSTICAS',
    6: 'MINISTERIO DE ELECTRICIDAD Y ENERGIAS RENOVABLES',
    7: 'MINISTERIO DE TRANSPORTES, TELECOMUNICACIONES Y SISTEMAS DE INTELIGENCIA ARTIFICIAL',
    8: 'MINISTERIO DE JUSTICIA, CULTO Y DERECHOS HUMANOS',
    9: 'MINISTERIO HIDROCARBUROS Y DESARROLLO MINERO',
    10: 'MINISTERIO DE SEGURIDAD NACIONAL',
    11: 'MINISTERIO DE LA FUNCIÓN PÚBLICA, REFORMA ADMINISTRATIVA Y SEGURIDAD SOCIAL',
    12: 'MINISTERIO DE IGUALDAD DE GENERO, ASUNTOS SOCIALES Y ARTESANÍA',
    13: 'MINISTERIO DE COMERCIO, PROMOCIÓN DE EMPRESAS E INDUSTRIAS',
    14: 'MINISTERIO DE AGRICULTURA, GANADERIA, BOSQUES, PESCA Y MEDIO AMBIENTE',
    15: 'MINISTERIO DE EDUCACION, CIENCIAS, ENSEÑANZA PROFESIONAL Y DEPORTES',
    16: 'MINISTERIO DE DEFENSA NACIONAL',
    17: 'MINISTERIO DE INTERIOR Y CORPERACIONES LOCALES',
    18: 'MINISTERIO DE TRABAJO Y FOMENTO DE EMPLEO',
    19: 'MINISTERIO DE OBRAS PÚBLICAS, VIVIENDAS Y URBANISMO',
    20: 'MINISTERIO DE INFORMACIÓN, PRENSA Y CULTURA',
    21: 'MINISTERIO DE SANIDAD, BIENESTAR SOCIAL E INFRAESTRUCTURAS SANITARIAS',
    22: 'DEPARTAMENTO DE CATASTRO Y ORDENACION DE TIERRAS',
}

# Anexo: (numero_impreso, nombre_impreso, area_oficial)
DEPTS_ANEXO = [
    (1, 'PRESIDENCIA DE GOBIERNO', 1),
    (2, 'MINISTERIO DE AVIACION CIVIL', 2),
    (3, 'MINISTERIO DE ASUNTOS EXTERIORES Y COOPERACION', 3),
    (4, 'MINISTERIO DE EDUCACION, CIENCIAS, ENSEÑANZA PROFESIONAL Y DEPORTES', 15),
    (5, 'MINISTERIO DE OBRAS PÚBLICAS, VIVIENDAS Y URBANISMO', 19),
    (6, 'MINISTERIO DE INFORMACIÓN, PRENSA Y CULTURA', 20),
    (7, 'MINISTERIO DE SANIDAD Y BIENESTAR SOCIAL', 21),
]

FUNDAMENTO = ('Ley de Tasas Fiscales, Exacciones Parafiscales y Precios Públicos 2025 '
              '(reforma de la Ley nº 10/2017)')

NUM = r'(?:\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)'
PCT = r'(?:' + NUM + r'%|\d+\.%)'
RANGE = r'(?:De\s*)?' + NUM + r'\s*(?:[aA]|-)\s*' + NUM
PCT_RANGE = PCT + r'\s*[aA]\s*' + PCT
AMT = (rf'(?:{PCT_RANGE}|{RANGE}|{PCT}|{NUM}|Gratuit[oa]|[Ee]xent[oa]|EXENTO'
       rf'|Según Convenio|Según Costes|Juzgado de Distrito)')
# Tramo de valoración puro: "De 0 - 1.000.000", "De 100.000.001 a adelante"
PURE_RANGE_RE = re.compile(r'^De\s+[\d.,]+(?:\s*(?:[-aA]\s*[\d.,]+|a\s+adelante))?$')
TRAILING_RE = re.compile(rf'(?P<amt>{AMT})\s*$')
FULL_AMT_RE = re.compile(rf'^\s*(?P<amt>{AMT})\s*$')
SPLIT_PARTIAL_RE = re.compile(r'^\d{1,3}(?:\.\d{3})*\.\d{1,2}$')
SPLIT_TAIL_RE = re.compile(r'^\d{1,3}$')
WEIGHT_RE = re.compile(r'^(?:[<>]=?\s*)?\d[\d.,\s]*(?:kg|kga)\b', re.I)
HEADING_RE = re.compile(r'^(\d{1,2})\s*\.?\s*-?\s*((?:MINISTERIO|DEPARTAMENTO|PRESIDENCIA)\b.*)$', re.I)
ROW_RE = re.compile(r'^(\d{1,4})(?:\s+(.*))?$')
UNIT_RE = re.compile(r'\(m2\)|\bpor metro cuadrado\b|/\s*(Kg|kg|mes|viaje|hora|jornada|año|Año|6 meses|día|dia)\b')

SKIP_LINES = {
    'Núm. CONCEPTOS CUANTIA', '(F.CFA)', 'N.', 'Orden. CONCEPTOS PRECIOO PUBLICO PROPUESTO (2025)',
    'CUADRO DE TARIFAS DE TASAS FISCALES Y', 'EXACCIONES PARAFISCALES',
    'CUADRO DE TARIFAS DE PRECIOS PÚBLICOS',
}


def norm(s):
    return re.sub(r'\s+', ' ', s).strip()


def strip_header(text):
    lines = text.split('\n')
    last = max((i for i, l in enumerate(lines) if l.strip() == '-----------------------'), default=-1)
    if last >= 0 and last + 1 < len(lines):
        lines = lines[last + 2:]
    return [l.strip() for l in lines if l.strip()]


def parse_amount(raw):
    """Devuelve (importe_float_o_None, es_variable). 'Gratuito'/'Exenta' -> 0."""
    raw = raw.strip()
    if re.fullmatch(r'Gratuit[oa]|[Ee]xent[oa]|EXENTO', raw):
        return 0.0, False
    if '%' in raw or re.search(r'\s[aA]\s', raw):
        return None, True
    if not re.fullmatch(NUM, raw):
        return None, True
    if ',' in raw:
        return float(raw.replace('.', '').replace(',', '.')), False
    if '.' in raw:
        groups = raw.split('.')
        if any(len(g) != 3 for g in groups[1:]):
            raise ValueError(f'importe con agrupación inválida: {raw!r}')
        return float(''.join(groups)), False
    return float(raw), False


def extract_unit(concepto):
    m = UNIT_RE.search(concepto)
    if not m:
        return None
    if m.group(0) == '(m2)' or 'metro cuadrado' in m.group(0):
        return 'm2'
    return m.group(1)


class Parser:
    def __init__(self, seccion, dept_names, area_map, first_num):
        self.seccion = seccion
        self.dept_names = dept_names      # numero_impreso -> nombre completo
        self.area_map = area_map          # numero_impreso -> area oficial
        self.expected = first_num
        self.dept = None
        self.group_buf = []
        self.group = ''
        self.row = None
        self.rows = []
        self.anomalies = []
        self.merge_pct = None

    # Filas numeradas que son encabezados de subtabla y no llevan importe.
    INTRO_ROWS = {1572, 1605}

    def flush_row(self, page):
        if not self.row:
            return
        r = self.row
        self.row = None
        texto = norm(' '.join(r['parts']))
        if not r['amount'] and r['num'] not in self.INTRO_ROWS:
            self.anomalies.append(f"p{page} nº{r['num']}: fila sin importe ({texto[:60]!r})")
        try:
            importe, variable = parse_amount(r['amount']) if r['amount'] else (None, True)
        except ValueError as e:
            self.anomalies.append(f"p{page} nº{r['num']}: {e}")
            importe, variable = None, True
        self.rows.append({
            'seccion': self.seccion,
            'numero': r['num'],
            'area_numero': self.area_map[self.dept],
            'concepto': texto,
            'grupo': self.group or None,
            'importe': importe,
            'importe_texto': r['amount'] or None,
            'variable': variable,
            'unidad_calculo': extract_unit(texto),
            'pagina': r['page'],
        })

    def start_row(self, num, rest, page, nxt=None):
        self.flush_row(page)
        self.group = norm(' '.join(self.group_buf))
        self.group_buf = []
        self.row = {'num': num, 'parts': [], 'amount': None, 'page': page}
        self.expected = num + 1
        if rest:
            self.feed_text(rest, page, nxt)

    def set_amount(self, amt):
        self.row['amount'] = amt
        # Celda combinada: un % sobre un tramo de valoración puro se propaga
        # a los tramos siguientes que no traen importe propio (Catastro).
        if '%' in amt and PURE_RANGE_RE.fullmatch(norm(' '.join(self.row['parts']))):
            self.merge_pct = amt

    def feed_text(self, text, page, nxt=None):
        if self.row.get('amt_phrase'):
            self.row['amount'] = norm(self.row['amount'] + ' ' + text)
            return
        if text.startswith('A definir') or re.match(r'^\d[\d.,]*\s+Primeros\b', text):
            self.row['amount'] = text
            self.row['amt_phrase'] = True
            return
        m = TRAILING_RE.search(text)
        if m:
            concepto = text[:m.start()].strip()
            amt = m.group('amt').strip()
            es_rango = '%' not in amt and re.fullmatch(RANGE, amt)
            if es_rango and not concepto:
                # La línea entera es un tramo: el importe es el % combinado
                # o llega en la línea siguiente.
                self.row['parts'].append(text)
                if getattr(self, 'merge_pct', None):
                    self.set_amount(self.merge_pct)
                return
            if es_rango and nxt and FULL_AMT_RE.fullmatch(nxt):
                self.row['parts'].append(text)
                return
            if concepto:
                self.row['parts'].append(concepto)
            self.set_amount(amt)
        else:
            self.row['parts'].append(text)
            if PURE_RANGE_RE.fullmatch(text) and getattr(self, 'merge_pct', None):
                self.set_amount(self.merge_pct)

    def feed_line(self, line, page, nxt):
        # 1) Importe partido en dos líneas: "250.00" + "0" -> "250.000"
        if SPLIT_PARTIAL_RE.fullmatch(line) and nxt and SPLIT_TAIL_RE.fullmatch(nxt):
            line = line + nxt
            self.consume_next = True
        # 2) Cabecera de departamento
        h = HEADING_RE.match(line)
        if h:
            num = int(h.group(1))
            if num not in self.dept_names:
                self.anomalies.append(f'p{page}: cabecera de departamento desconocida: {line!r}')
                return
            self.flush_row(page)
            self.group_buf = []
            self.group = ''
            self.merge_pct = None
            self.dept = num
            full = norm(self.dept_names[num])
            printed = norm(h.group(2))
            if not full.startswith(printed):
                self.anomalies.append(f'p{page}: nombre de dept {num} no coincide: {printed!r}')
            else:
                self.pending_remainder = full[len(printed):].strip()
            if self.seccion == 'tasa':
                self.expected = RESUMEN_OFICIAL[num][0]
            return
        # 3) Salto de línea del nombre del departamento
        if getattr(self, 'pending_remainder', ''):
            rem = self.pending_remainder
            if rem and norm(line) and rem.startswith(norm(line)):
                self.pending_remainder = rem[len(norm(line)):].strip()
                return
            self.pending_remainder = ''
        # 4) Nueva fila (anclada al número de serie esperado). Una línea de
        # solo número con fila pendiente es un importe, no una fila nueva.
        r = ROW_RE.match(line)
        if r:
            num = int(r.group(1))
            rest = r.group(2)
            pending = bool(self.row and not self.row['amount'])
            if num == self.expected or (self.seccion == 'precio_publico' and self.expected == 34 and num == 35):
                if rest is not None or not pending:
                    if self.seccion == 'precio_publico' and num != self.expected:
                        self.anomalies.append(f'p{page}: salto oficial de numeración {self.expected}→{num} (fila inexistente)')
                    self.start_row(num, (rest or '').strip(), page, nxt)
                    return
            elif rest is not None and self.expected < num <= self.expected + 3:
                self.anomalies.append(f'p{page}: número inesperado {num} (esperaba {self.expected}): {line[:70]!r}')
        # 5) Continuación de la fila en curso
        if self.row and (not self.row['amount'] or self.row.get('amt_phrase')):
            if FULL_AMT_RE.fullmatch(line) and not self.row.get('amt_phrase'):
                amt = FULL_AMT_RE.fullmatch(line).group('amt').strip()
                # Rango partido: "... De120.000 a" + "480.000"
                if self.row['parts']:
                    m = re.search(r'((?:De\s*)?\d[\d.,]*\s*[aA]\s*)$', self.row['parts'][-1])
                    if m:
                        amt = m.group(1).strip() + ' ' + amt
                        self.row['parts'][-1] = self.row['parts'][-1][:m.start()].strip()
                self.set_amount(amt)
            else:
                self.feed_text(line, page, nxt)
            return
        # 6) Fragmento de rango de peso: parte del concepto de la fila actual
        if WEIGHT_RE.match(line):
            if self.row:
                self.row['parts'].append(line)
            elif self.rows:
                self.rows[-1]['concepto'] = norm(self.rows[-1]['concepto'] + ' ' + line)
                self.rows[-1]['unidad_calculo'] = extract_unit(self.rows[-1]['concepto'])
            return
        # 7) Rótulo de servicio (subcabecera)
        self.merge_pct = None
        self.group_buf.append(line)

    def run(self, entries):
        i = 0
        while i < len(entries):
            page, line = entries[i]
            nxt = entries[i + 1][1] if i + 1 < len(entries) else None
            self.consume_next = False
            if line.startswith('RECAPITULACIÓN DE LAS TASAS') or line == 'DISPOSICIONES ADICIONALES':
                self.flush_row(page)
                return
            if line in SKIP_LINES:
                i += 1
                continue
            self.feed_line(line, page, nxt)
            i += 2 if self.consume_next else 1
        self.flush_row(entries[-1][0] if entries else 0)


def main():
    pages = json.load(open(HERE / 'pdf_pages.json'))
    by_num = {p['page']: strip_header(p['text']) for p in pages}

    # TASAS: desde el cuadro de tarifas (p21) hasta las disposiciones (p89)
    tasa_lines = []
    started = False
    for n in range(21, 91):
        for l in by_num.get(n, []):
            if not started:
                if l == 'CUADRO DE TARIFAS DE TASAS FISCALES Y':
                    started = True
                continue
            tasa_lines.append((n, l))
    p_tasa = Parser('tasa', DEPTS_TASAS, {k: k for k in DEPTS_TASAS}, 1)
    p_tasa.run(tasa_lines)

    # ANEXO: p92-112
    anexo_lines = []
    started = False
    for n in range(92, 113):
        for l in by_num.get(n, []):
            if not started:
                if l == 'CUADRO DE TARIFAS DE PRECIOS PÚBLICOS':
                    started = True
                continue
            anexo_lines.append((n, l))
    p_anx = Parser('precio_publico', {n: nom for n, nom, _ in DEPTS_ANEXO},
                   {n: area for n, _, area in DEPTS_ANEXO}, 1)
    p_anx.run(anexo_lines)

    rows = p_tasa.rows + p_anx.rows
    json.dump(rows, open(HERE / 'tasas.json', 'w'), ensure_ascii=False, indent=1)

    # ── Validación ──
    ok = True
    print('══ TASAS (Título IV) ══')
    for dept, (ini, fin, total) in RESUMEN_OFICIAL.items():
        got = [r for r in p_tasa.rows if r['area_numero'] == dept]
        nums = [r['numero'] for r in got]
        esperado = list(range(ini, fin + 1))
        estado = 'OK' if nums == esperado else 'FALLO'
        if nums != esperado:
            ok = False
            faltan = sorted(set(esperado) - set(nums))
            sobran = sorted(set(nums) - set(esperado))
            print(f'  dept {dept:2d}: {estado} got={len(got)} esperado={total} faltan={faltan[:10]} sobran={sobran[:10]}')
        else:
            print(f'  dept {dept:2d}: {estado} {len(got)} tasas (serie {ini}-{fin})')
    print(f'  TOTAL tasas: {len(p_tasa.rows)} (esperado 1982)')
    ok &= len(p_tasa.rows) == 1982

    print('══ PRECIOS PÚBLICOS (anexo) ══')
    nums = [r['numero'] for r in p_anx.rows]
    esperado = [n for n in range(1, 614) if n != 34]
    if nums == esperado:
        print(f'  OK {len(nums)} precios (serie 1-613 sin la 34, que no existe en el original)')
    else:
        ok = False
        faltan = sorted(set(esperado) - set(nums))
        sobran = sorted(set(nums) - set(esperado))
        print(f'  FALLO got={len(nums)} esperado=612 faltan={faltan[:15]} sobran={sobran[:15]}')
    for n, nom, area in DEPTS_ANEXO:
        got = [r for r in p_anx.rows if r['area_numero'] == area]
        print(f'  anexo dept {n} → área {area:2d}: {len(got)} precios')
    ok &= len(p_anx.rows) == 612

    sin_importe = [r for r in rows if not r['importe_texto'] and r['numero'] not in Parser.INTRO_ROWS]
    variables = [r for r in rows if r['variable'] and r['importe_texto']]
    print(f'══ Filas sin importe: {len(sin_importe)} · variables: {len(variables)} ══')
    for r in sin_importe[:20]:
        print(f"  SIN IMPORTE {r['seccion']} nº{r['numero']} p{r['pagina']}: {r['concepto'][:70]!r}")
    print('══ Anomalías ══')
    for a in p_tasa.anomalies + p_anx.anomalies:
        print(' ', a)
    if sin_importe:
        ok = False
    print('RESULTADO:', 'OK' if ok else 'CON ERRORES')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
