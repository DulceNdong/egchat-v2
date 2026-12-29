---
inclusion: auto
name: servicios-lotes-s1-s2
description: Servicios — F, S1, S2, S3, E1 y A1 pegados y leídos en producción (2026-11-05); el S3 hubo que rehacerlo (falta created_at); solo queda el WALLET_MODE y desplegar
---

Estado del bloque **servicios + Espacio Dulce** a 2026-11-05, con la secuencia de pegado ya cerrada.
Versiones de portapapeles (sin comentarios) en `~/egpay-pruebas/`: `PEGAR_s1.txt` (142 l, `d9beeee0eecfaf38`), `PEGAR_s2.txt` (273 l,
`8a93d350c1352d2b`), `PEGAR_s3.txt` (308 l, `3f01304308937492` — la v2 de 304 l y `689999f4aa8682fa`
estaba defectuosa, ver abajo), `PEGAR_e1.txt` (367 l,
`644d5de4fbe81273`). Los cuatro se pegan en ese orden sobre una copia con la forma antigua de
seguros y dan verde en lista vertical.

**El agujero que apareció al medir (commit `9d5b9f23`):** en la base real `insurance_policies` e
`insurance_claims` **ya existen** con forma antigua (`insurance_type`, `coverage_amount`,
`monthly_premium`, `total_premium`, `start_date`, `end_date`) y con filas (2 pólizas de prueba en
el volcado `egpay_mio`). El Lote S3 viejo usaba `create table if not exists`: sobre esa base no
hacía nada, **su propia autocomprobación daba verde** (`tablas=2 · funciones=1 · cadenas_rotas=0`)
y `insurance_take_out()` reventaba en el primer clic con `column "policy_ref" does not exist`.
Reescrito aditivo en un único `do $s3$`: añade columnas, quita el `not null` de las antiguas (si
no, la API aún desplegada deja de contratar entre pegar y desplegar), normaliza las filas heredadas
(`policy_ref = 'LEG-' || id`, prima desde `total_premium`) y crea el índice único. Las nuevas
quedan **nullable a propósito**. Probado: cobra la prima de `service_tariffs`, el doble clic
devuelve la misma póliza sin segundo cargo, y `desfasados=0` con cadenas intactas; repetido dos
veces sin mover nada.

**Regla que esto deja:** contar tablas no prueba nada. En esta base, `create table if not exists`
sobre una tabla heredada es un no-op silencioso y el autocomprobado miente. La comprobación tiene
que mirar **columnas** (`information_schema.columns` / `to_regclass`), como hacen ahora
`forma_polizas_ok` y `columnas_<tabla>` del E1. `spaces` y `space_posts` también están a medias en
producción (3 y 5 columnas); el E1 ya era aditivo y las completa a 9 y 8, `huerfanas_cero=0`.

**Why:** el dinero de servicios salía de `Math.random()` o de lo que escribiera quien llamaba; S1
pone la deuda en `service_bills`, S2 el precio en `service_tariffs`/`service_products`, S3 la prima
del seguro y la póliza con su asiento, siempre con `SYS-SUSPENSE` de contrapartida.

**How to apply:** orden de cierre — **Lote F de cartera → S1 → S2 → S3 → E1 → A1 → desplegar el API →
app (OTA/TestFlight)**. No desplegar antes: el código nuevo lee `ledger_link`, `policy_ref`,
`claim_ref` y las columnas nuevas de `spaces`, y sin esos lotes cada ruta devuelve 502. Solo un
script cabe en el portapapeles, así que se recarga uno por uno (ver
[[entrega-sql-por-portapapeles]]).

**Posición real el 2026-11-05 (secuencia de pegado TERMINADA):** pegados y leídos en producción
**F, S1, S2, S3, E1 y A1**. La sonda `SONDEO_secuencia_completa.txt` (72 l, `a77fd728581c6ede`,
16 filas) dio `lote_f_columnas=2 · candado_granado=true · s1_tabla=1 · s1_funciones=2 · s2_tablas=4 ·
s2_funciones=3 · s3_ref_polizas=1 · s3_ref_siniestros=1 · s3_funcion=1 · s3_primas_tarifas=10 ·
e1_tablas=10 · e1_columnas_spaces=9 · e1_columnas_space_posts=8 · a1_columnas_fondo=3 ·
libro_asientos=35 · cadenas_rotas=0`. El `candado_granado=true` es la cifra del Lote C-2 que nunca
se había leído. **`libro_asientos=35` = solo los asientos de apertura del Lote D**: ninguna
operación real tiene asiento hasta desplegar el API, y por eso el despliegue va después.

**El S3 falló al pegarse y por qué (commit `2026-11-04...s3.sql` → `2b9748b6`):** el lote creaba
`ix_insurance_siniestros_poliza on insurance_claims (policy_id, created_at desc)` **sin añadir
`created_at`**. La tabla antigua de producción no tenía esa columna → `42703`, y como todo el lote
es un único `do $s3$`, **retrocedió entero incluidas las primas sembradas** (el `insert` de
`service_tariffs` vive dentro del bloque). Mi copia de ensayo sí tenía `created_at`, así que el bug
no salió hasta el pegado real. Corregido: la rama antigua añade `created_at`, y si existe
`submitted_at` se restaura la fecha real del siniestro (poner `now()` sería inventarse el registro);
los dos índices llevan guarda de existencia y avisan en vez de tumbar el lote. **Nuevo
`PEGAR_s3.txt`: 308 líneas, sha `3f01304308937492`**, verificado sobre una clone reconstruida con la
forma antigua real (siniestros de 8 columnas sin `created_at`): reproduce el `42703` con el guion
viejo y da verde con el nuevo; segunda pasada sin error.
**Dato que corregía lo anotado abajo:** en producción `insurance_policies` e `insurance_claims`
estaban **vacías** (`polizas=0`, `siniestros=0`); las 2 pólizas que había visto son del volcado
`egpay_mio`, no de la base real.

**Queda:** pedir el valor de `WALLET_MODE` en el panel de Render (no se lee desde el Mac) y
desplegar el API con su OK explícito; después la app (OTA/TestFlight) y las dos pruebas visuales que
solo él puede hacer: la pantalla CEMAC nueva y el fondo de pantalla del chat.

**Antes de ese 2026-11-05:** **pasos 1 (Lote F) y 4 (S1) pegados y verificados en producción**;
el **paso 2 (sondeo de cartera) leído** y el paso 3 descartado por redundante. El autocomprobado de
S1 devolvió `tabla=1 · indices=4 · gatillos=1 · pagadas=0 · funcion=1 · cadenas_rotas=0`, o sea las
cifras del ensayo. **`pagadas=0` no es un fallo**: `service_bills` está vacía porque nadie ha pagado
todavía una factura real — se llena desde el despliegue del API. Quedan **S2 → S3 → E1 → A1** y
después el despliegue. Antes de desplegar hay que pedirle el valor de `WALLET_MODE` en el panel de
Render (no se puede leer desde el Mac). Cifras del F y del sondeo en
[[cartera-lotes-en-produccion]].

**S1 y S2 llevan `begin;`/`commit;` y eso no es un problema:** cortando el guion como lo corta el
editor de Supabase (16 piezas en S1) y ejecutándolas una a una en transacciones separadas sobre una
copia de la base ensayada, las 16 salieron bien y la forma final quedó correcta. Verificado también
en el pegado real de producción. El `WARNING: there is no transaction in progress` del `commit;` es
ruido inofensivo.

**S4 cerrado por medición, no por intuición:** el **mojibake de los catálogos del API NO era un
defecto de pantalla** — un saneador repara toda respuesta que salga por `res.json`, y al pedir
`/api/insurance/types`, `/api/news/categories` y `/api/seguros/companias el texto llegó limpio.
Queda solo como higiene del fuente. Lo que sí estaba roto era **CEMAC**: las rutas del API
funcionaban desde S2 y **ninguna pantalla las llamaba**, con cinco tarjetas inertes rotuladas
«SERVICIOS DISPONIBLES» en `app/cemac.tsx`. Hecho el formulario real (commits `466496b4` del API y
`5f00b838` del móvil, locales y **sin pushear** hasta cerrar el pegado) y medido 18/18 contra la
pila de ensayo; al medirlo salió el candado que faltaba: el API anunciaba `min_amount: 1000` y no lo
exigía. **Nada de esto añade SQL a la secuencia.** Falta su prueba visual en el iPhone de la
pantalla CEMAC y del fondo de pantalla (A1).
