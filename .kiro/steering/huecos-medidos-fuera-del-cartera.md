---
inclusion: auto
name: huecos-medidos-fuera-del-cartera
description: Agujeros confirmados leyendo código y esquema fuera del bloque de cartera: columnas de wallpaper (cerradas con el Lote A1), pasarela de pagos sin tabla, y el limiter que falsea los e2e
---

Medido el 2026-11-05 comparando `egchat-api/index.js` con `information_schema` de los volcados
reales (`egpay_mio`, `egpay_pruebas`). Ninguno lo introduce el trabajo de cartera; es estado
preexistente. Ver [[hoja-ruta-por-partes]], [[cartera-lotes-en-produccion]],
[[servicios-lotes-s1-s2]].

- **Ajustes: `chat_participants` no tenía `wallpaper_type`, `wallpaper_value` ni
  `wallpaper_settings`** y `/api/chats/:chatId/wallpaper` (index.js:7076 POST, :7110 GET) escribe
  y lee esas tres columnas. El POST moría en su propio `catch` y el GET se tragaba el error de
  columna inexistente: **el fondo de pantalla de un chat nunca se había guardado**. CERRADO por el
  **Lote A1** (`migrations/2026-11-05_ajustes_lote_a1_wallpaper.sql`, commit `9aee6c23`), pegable
  como `~/egpay-pruebas/PEGAR_a1.txt` (44 líneas, sha `5ee99a8d2a5c4d58`). Medido: el consultor REST
  de esas columnas pasaba de **400 a 200**; segunda pasada idempotente.
- **`payment_transactions` no existe en ninguna base** y el API la invoca en 3379, 3407, 3458, 3472
  y 3530. Está detrás de `sandboxPaymentsOnly` (index.js:3368): con `WALLET_MODE=live` las rutas
  devuelven 501 y no se toca la tabla; con el valor por defecto (`sandbox`, index.js:2841) sí la
  invocan y fallan. **No se puede saber desde el Mac qué `WALLET_MODE` tiene producción** — es un
  dato del panel de Render, clic del usuario. Preguntarle antes de tocar la pasarela.
- **Dos consultas que devolvían error en silencio y ya corregidas** (commit `9aee6c23`):
  `/api/auth/activity` pedía `transactions.description` (no existe → el listado de actividad
  salía vacío siempre; ahora pide `amount` y `currency`), y el alta de seguro antigua insertaba
  `metadata` en `transactions` (no existe → el cargo salía en el libro pero no en la historia);
  ahora la póliza guarda el `journal_id` del asiento que la cobró.
- **CEMAC estaba muerto del todo del lado del cliente** (medido 2026-11-05): `/api/cemac/rates`,
  `POST /api/cemac/transfers` y `GET /api/cemac/transfers` funcionaban desde el Lote S2, pero
  **ninguna pantalla los llamaba** y `app/cemac.tsx` ofrecía 5 tarjetas falsamente rotuladas
  «SERVICIOS DISPONIBLES» con `onPress={() => {}}`. CERRADO: `cemacAPI` en `src/api.ts` más un
  formulario real en `app/cemac.tsx` (país destino, beneficiario, cuenta, importe con comisión y
  saldo en vivo, `external_id` que solo cambia si cambia un campo → doble toque no vuelve a cobrar).
  Medido con `~/egpay-pruebas/probar_formulario_cemac.js` contra `:5008` y `egpay_secuencia`:
  **18/18** — el API descuenta importe + 750 de arancel, asiento de **tres patas**, la puente carga el
  importe y `SYS-FEES` la comisión, repetida devuelve 200 sin segundo asiento, y el
  intento sin saldo queda `failed` con `journal_id` nulo. Commits `466496b4` (API) y `5f00b838` (móvil).
- **El API anunciaba `min_amount: 1000` y no lo exigía**: un `amount: 1` entraba y se asentaba
  (medido: 201, fila `processing`, asiento posted). Corregido en el servidor con
  `CEMAC_MIN_AMOUNT` / `CEMAC_MAX_AMOUNT` compartidos por `/rates` y el POST → 400
  `AMOUNT_OUT_OF_RANGE`. **No necesita SQL nuevo**: va en el despliegue del API ya pendiente.
- **`call_events` no se puede verificar desde el Mac**: tampoco existe en el espejo local, pero
  `call_sessions` tampoco y las llamadas funcionan en los iPhone, así que la base real sí tiene
  tablas de llamadas que el volcado de pruebas no tiene. El `insert` de `/api/calls/claim`
  (index.js:8886) ignora el error por diseño y el cliente descarta el fallo: no es un bloqueo.
- **El mojibake del API NO es un defecto de pantalla**: `app.use` repara toda respuesta con
  `res.json` (index.js:1973-2010, `repairDeep`). Medido pidiendo `/api/insurance/types`,
  `/api/news/categories` y `/api/seguros/companias`: **llegan con texto limpio** aunque el
  código fuente tenga 28 literales podridas (`CirugÁƒÂ­a`, `PÁƒÂ³liza`). Queda como higiene de
  fuente, no como error de usuario; no lo pongas en el informe como bug.

**Lección de medición:** `ledger_e2e.js` e `historia_fundada_e2e.js` tenían la base fijada en su
`psql` interno. Al apuntarlos a otra base daban FALLO en E1/E2/E3 y F1/F2 sin que nada estuviera
roto. Desde 2026-11-05 ambos aceptan `API` y `DB_NAME` por entorno; **una suite que lee una base
distinta de la que usa el API no mide nada**. Y `walletLimiter` es **60 operaciones / 10 minutos
por IP** (index.js:163): re-correr las suites en cascada produce `429` que no es un defecto del
lote.

**How to apply:** al llegar a ajustes, el Lote A1 ya está hecho — queda pegarlo y comprobar en el
dispositivo que el fondo sobrevive a cerrar y reabrir el chat. La pantalla CEMAC nueva hay que
verla en el iPhone (no hay prueba visual hecha). Antes de desplegar el API, pedir a
él el valor de `WALLET_MODE` en Render. Al medir con e2e: una pasada por suite, y anotar la línea
`usuarios de prueba:` que imprime cada una para poder reproducir el caso. El stack de ensayo se
relanza sin borrar la base con `~/egpay-pruebas/subir_secuencia.sh` (PostgREST :3020 ← proxy :3021
← API :5008 sobre `egpay_secuencia`); `up_secuencia.sh` **recrea** la base desde cero.
