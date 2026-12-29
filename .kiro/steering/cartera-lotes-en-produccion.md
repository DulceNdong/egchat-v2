---
inclusion: auto
name: cartera-lotes-en-produccion
description: Estado del libro mayor SQL en producción al 2026-11-11 — B/B-2/E/C/D/C-2/F cerrados; D-2 medido (0 desfasados); v4 de caja a cero pegado el 11-11 y pendiente solo el cierre que lo confirme
---

A 2026-11-03 el libro mayor **en SQL dentro de Supabase** es el que manda en producción.
Orden ya ejecutado: Lote B → B-2 → E → desplegar el API (commit `bb542a57`, servicio
`egchat-api-xlxj`) → Lote C (candado de `wallets`).

Medición de producción hecha por el usuario con consultas de lectura en el editor SQL:

- `cuentas_sistema=4 | asientos=0 | monederos=35 | indices_clave=4` → el DDL entró completo y
  **no hay ningún asiento todavía**.
- El autocomprobado del Lote C devuelve **`gatillos=4 | monederos_desfasados=35`**. Eso NO es un
  pegado fallido: los 4 gatillos están puestos y los 35 son los monederos de la beta cuyo saldo
  se escribió a mano antes del libro (≈6.951.962,67 XAF). Es exactamente el trabajo pendiente del
  **Lote D**: un asiento de apertura por monedero (débito SYS-DISCREPANCY / crédito al cliente).

**Why:** el candado revela el desfase en cuanto se pone; si se hubiera pegado antes del
despliegue habría cortado los pagos, porque el API antiguo escribía `wallets.balance` a mano.

**Cómo se aplica:** antes de afirmar que un número de autocomprobación es un fallo, comparar con
esta foto. Cualquier escritura del Lote D necesita que el usuario vea y apruebe las cifras
previas; no se escribe en producción sin ese visto bueno. Verificado (local, en transacción con
`rollback`) que un monedero desfasado **sí puede enviar dinero**: la guarda de saldo insuficiente
mira `wallets.balance`, no el saldo de la cuenta contable.

**Lote D MEDIDO EN PRODUCCIÓN el 2026-11-05: entró.** Sondeo (`SONDEO_cartera.sql`, 19 líneas, una
sola sentencia de lectura) devuelto por captura de pantalla del editor de Supabase:
`candado_granado=false · funcion_viva=0 · asientos=35 · posted=35 · reversados=0 · draft=0 ·
apertura=35`. Lecturas: (a) el lote de apertura sí corrió y sus 35 asientos están `posted`, sin
`draft` huérfanos ni abonos; (b) **no hay ningún asiento de movimiento real** — los 54 `transactions`
de la fase 0 no migraron al libro, todo asiento existente es de apertura; (c) `funcion_viva=0`
desmiente el diagnóstico original del C-2: en producción `ledger_journals_immutable()` **no existe**
(solo existía en la base de pruebas), así que allí no había candado ni siquiera huero.
Faltan por leer las cuatro columnas de la derecha (`cadenas_rotas`, `desfasados`, `saldo_clientes`,
`discrepancia`): son las que confirman que el libro funda el dinero, porque el v1 corrió **sin la
guarda de saldos**.

**Lote C-2 PEGADO el 2026-11-05, verificación abierta:** `ledger_journals_immutable()` existía en la
base de pruebas pero **ningún disparador la llamaba**, así que un `update … set status='draft'`
corriente reabría asientos `posted` (4 comprobados) y sus líneas se podían borrar sin dejar rastro.
Guion: `2026-11-05_cartera_lote_c2_inmutabilidad.sql`, reescrito a **una sola sentencia** (commit
`47882f3f`) por lo que rompió el pegado del D: el editor parte el texto y cada trozo va en su
transacción. En la base de pruebas: dos pasadas seguidas sin error (`disparador=1 · funcion=1 ·
posted=67`), sondeo funcional `reapertura=BLOQUEADO · borrado=BLOQUEADO`, y `ledger_post` +
`ledger_reverse_journal` funcionando con el candado puesto.
El Run en producción devolvió **«Success. No rows returned»** y el usuario respondió «listo». Eso NO
es verificación: es la salida normal de un `do` (no devuelve filas) y su `raise notice` se va a la
pestaña Messages, que él no abre. **Cerrar el bloque exige el mismo sondeo de lectura con
`candado_granado=true` y `funcion_viva=1`** (antes daba `false` y `0`) — el cambio de esos dos
valores es la única prueba de que el candado existe.

**Lo que sigue sin medirse desde el 2026-11-05:** las cuatro medidas derechas del sondeo
(`cadenas_rotas`, `desfasados`, `saldo_clientes`, `discrepancia`). La captura del editor venía
recortada por la derecha y solo mostraba 7 de las 11. Con `desfasados=0` y `discrepancia` cuadrando
con `saldo_clientes` se confirmaría que el Lote D — que corrió **sin la guarda de saldos** — no
movió dinero de más; sin ellas el fondo queda dado de alta pero sin probar. Por eso el sondeo se
volcó a **11 filas `medida | valor`** (`SONDEO_cartera.sql`, 39 líneas, SHA `75c26d59e6ee6547`):
ya no hay rejilla que recortar.

**Dato contable que sorprendió al medir:** `asientos=35` e `apertura=35` son iguales, o sea que en
el libro **no hay ningún asiento de movimiento real**. Los 54 `transactions` de la fase 0 (los P2P
con los 100 XAF de desaje) nunca migraron: el libro solo conoce el saldo actual, no su historia.

**El bloque del monedero no está cerrado aunque servicios y Espacio Dulce hayan avanzado:** el
04-11 se entregó SQL de servicios/Espacio Dulce por delante, y mientras D no entre, el 80 % del
dinero de la beta sigue sin asiento que lo respalde. Ver [[hoja-ruta-por-partes]].

**Cómo ejecutarlo:** el agente no tiene vía propia contra esa base
([[produccion-sin-via-de-ejecucion-propia]]) — se le entrega a él en el portapapeles, una sola
sentencia, y se verifica con sus números ([[entrega-sql-por-portapapeles]]). Relacionado:
[[dos-libros-mayores-competidores]], [[entorno-pruebas-egpay]].

**Lote F (2026-11-05, código hecho y verificado en local; entrega en producción en curso):** el libro
solo tenía los 35 asientos de apertura, pero `GET /api/wallet/transactions` mostraba los 54
movimientos de la beta como si fueran contabilidad. Commit `9e88be2f`: cada ruta que mueve dinero
escribe su `ledger_journal_id` y la fila declara su origen en `ledger_link` (`libro` / `previa` /
`anomala`); el historial filtra `neq('ledger_link','previa')`. El marcaje es **por hecho, no por
fecha** (commit `ca996dc8`): una corte temporal dejaba `libro` a filas posteriores al despliegue que
no tienen asiento, o sea mentía. Guion: `2026-11-05_cartera_lote_f_historia_fundada.sql`; el archivo
de pegado limpio son **64 líneas, SHA `1f99f8e15c2cc3d9`**, primera línea
`alter table public.transactions`.
**Orden obligatorio: pegar el F ANTES de desplegar el API** — el filtro nuevo da 42703 si la
columna no existe, y subir `main` redeploya `egchat-api-xlxj` solo
([[push-mobile-dispara-vercel-y-otro-backend]]).
Plan de pegado fijado el 05-11, un guion en el portapapeles cada vez: **paso 1** Lote F → **paso 2**
sondeo general (11 filas; `lote_f_puesto` responde sin depender de la columna nueva) → **paso 3**
`SONDEO_loteF.sql` (18 líneas, SHA `69c36a1eb29d15e6`, espera `era_sin_libro=54 · anomalas=0`) que
**falla si se salta el paso 1**. Cifras que cierran el bloque: `candado_granado=true`,
`funcion_viva=1`, `apertura=35`, `cadenas_rotas=0`, `desfasados=0`, `discrepancia = saldo_clientes`,
`asientos_huerfanos=0`.
Defecto encontrado de paso: reintentar un P2P con el mismo `client_ref` devolvía el asiento ya
hecho sin mover dinero, pero **escribía una segunda fila `completed`** — saldo correcto, pantalla
con el gasto duplicado. Arreglado en la misma ruta.
Verificación: pila propia `up_historia.sh` (copia de `egpay_pruebas` → base `egpay_historia`,
PostgREST :3010, proxy :3011, API :5006) y `historia_fundada_e2e.js` → **17/17**. Ojo: `egpay_mio`
es un volcado VIEJO sin los disparadores B/C; copiar de ahí da saldos que nunca se aplican
(`wallet=0`, libro `−11.000`) y parece un defecto del código.

**PASO 1 (Lote F) PEGADO Y VERIFICADO EN PRODUCCIÓN el 2026-11-05.** Su propio autocomprobado de 6
filas: `transacciones=54 · con_asiento=0 · era_sin_libro=54 · anomalas=0 · asientos_huerfanos=0 ·
columnas_del_lote=2`. Todo lo esperado, incluidas las cifras que faltaban de C-2 y D. `con_asiento=0`
**no es un fallo**: las 54 filas son todas anteriores al libro; el marcado `libro` lo harán las filas
que escriba el API nuevo, y por eso el despliegue va después.

**PASO 2 (sondeo de cartera) LEÍDO EN PRODUCCIÓN el 2026-11-05** (captura de 10 de las 11 filas;
falta `candado_granado`, oculta por el scroll — **pedir esa fila pendiente**):
`funcion_viva=1 · asientos=35 · posted=35 · apertura=35 · cadenas_rotas=0 · desfasados=0 ·
saldo_clientes=6951962.67 · discrepancia=6951962.67 · lote_f_puesto=true · transacciones=54`.
Con `funcion_viva=1` queda **cerrada la verificación abierta del Lote C-2** (antes daba 0: la función
no existía en producción) y las cuatro medidas derechas que faltaban del Lote D: `cadenas_rotas=0` y
`desfasados=0` confirman que el D, que corrió sin guarda de saldos, no movió dinero de más.

**Fotografía contable de producción a 2026-11-05 (la interpretación que importa):** los **únicos**
asientos que existen son las 35 aperturas del Lote D — no hay ni un asiento de movimiento real,
porque el API desplegado sigue escribiendo historia sin libro. Los 6.951.962,67 XAF que tienen los
clientes están cubiertos exactamente por `SYS-DISCREPANCY` (por eso `discrepancia = saldo_clientes`
y `desfasados = 0` a la vez): es el asiento que dice «este dinero existe pero nunca se asentó
operación por operación». Desde el despliegue, cada movimiento nuevo se asentará bien y esa cifra
dejará de crecer. **Ninguna de las tres cosas es un defecto que haya que «arreglar» con SQL.**

**Fix del código de monedero PEGADO Y VERIFICADO el 2026-11-07:** `PEGAR_fix_codigo_moneder.sql`
(20 líneas, 996 bytes, md5 `c59f8743a4e68f04ed8229269f8d4dfd`, una sentencia `create or replace function
public.ledger_wallet_account`) sustituye el código `USR-CASH-<8 primeros del uuid>` por UUID completo + moneda
y añade `on conflict (code) do nothing` con re-select: cierra la colisión silenciosa `LEDGER_REJECTED` entre
usuarios con igual prefijo de UUID y entre monedas del mismo usuario. Su Run dio «Success. No rows returned»
(= `CREATE FUNCTION`) y `PEGAR_verif_codigo.sql` (29 líneas, md5 `4a5fbbbf88a8962c2a3063c31067ecee`, 7 filas)
se leyó en producción: `funcion_nueva` SI, `on_conflict` SI, `security_definer` true,
`search_path=search_path=public, pg_temp`, `cuentas_monedero` 36 = `codigos_cortos` 36, `codigos_duplicados` 0.
Torres: `up_colision.sh` + `PRUEBA_colision.js` 30/30; regresión fusión y teléfono verdes con el fix puesto.
Detalle del diseño y por qué las cuentas viejas no se migran: [[normalizacion-telefono-y-duplicados]].

**Lote D medido en producción el 2026-11-11 (cierre tras la vuelta a PINes):** `monederos_desfasados=0 · aperturas_lote_d=35 · obsequios_contra_caja=5000 · caja=6000 · discrepancia=6951962.67 · comisiones=0 · puente=0 · saldo_clientes=6957962.67`. El pasivo con clientes está cubierto exactamente por discrepancia + caja. **Trampa que me costó una cifra falsa:** `ledger_account_balance` suma asientos con `status in ('posted','reversed')`, así que un asiento reversado y su reversión se anulan; filtrar solo `posted` en un desglose propio dio caja 1.000 cuando la función dice 6.000. Antes de anunciar saldos, leer la función o contrastar con su cierre.
El único `saldo_inicial` (el `gift` de 5.000) corresponde al alta accidental `53077f46…` y ya estaba reversado con concepto «Reversion: alta de prueba involuntaria» (ver [[feedback-no-acusar-con-un-solo-indicador]]); los 6.000 de caja vienen de dos recargas simuladas. **v4 pegado el 2026-11-11:** `PEGAR_cartera_caja_a_cero.sql` (95 líneas, md5 `db94dbbe685b278f9fb37072c7c61bcd`) debita `SYS-CASH`→`SYS-DISCREPANCY` por el saldo neto; su Run devolvió «Success. No rows returned» (salida normal de un `do`, sus `raise notice` van a Messages). Validado en local dos veces y en una base con reversiones: idempotente, con guardas de saldos y de cadena. **Cierre pendiente:** `PEGAR_cartera_lote_d_cierre.sql` (8 columnas) debe dar `caja=0 · discrepancia=6957962.67 = saldo_clientes · monederos_desfasados=0 · comisiones=0 · puente=0`; hasta leer eso no se da el lote por cerrado ([[entrega-sql-por-portapapeles]]).
El alta de pruebas ya no carga el obsequio a caja: `account: 'SYS-DISCREPANCY'` en `/api/auth/register`, commit `56f9c39` empujado a `main` el 11-11 (autorización nominal «push al main»). El v3 (reclasificar obsequios) quedó retirado: con el obsequio reversado no habría movido nada.

**PASO 3 descartado (decisión propia, comunicada como veredicto):** `SONDEO_loteF` repetía las 6
filas que ya devolvió el autocomprobado del Lote F. La secuencia viva queda en
`~/egpay-pruebas/SECUENCIA_DE_PEGADO.txt`, ahora con **8 pasos** y los dos sondeos también en
versión de pegar (`.txt`, mismos SHA que los `.sql`). Ver [[servicios-lotes-s1-s2]] para la posición
del resto (S1 → S2 → S3 → E1 → A1 → desplegar).
