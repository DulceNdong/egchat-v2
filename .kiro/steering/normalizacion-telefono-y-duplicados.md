---
inclusion: auto
name: normalizacion-telefono-y-duplicados
description: El teléfono es la identidad: cómo se canoniciza +240 en el backend, qué decisiones de comportamiento toma; la cadena cerró el 07-11 y el defecto del código USR-CASH quedó arreglado y pegado
---

**Empujado y desplegado el 2026-11-07 por orden nominal («enpuja» → «resuelve»):** commit `a1d1ab3` en
`DulceNdong/egchat-api@main`, rebasado limpio sobre `d7bfaa1` (Djangue de la otra sesión) sin conflictos; solo
`index.js`, +216/−35. `/health` de `egchat-api-xlxj.onrender.com` devuelve `commit: a1d1ab3b`, y las dos sondas de
solo-rechazo en producción dan 400 con los mensajes nuevos: `+240123` → «Los numeros de +240 tienen 9 digitos»;
`+999123456789` → «El prefijo no esta entre los paises disponibles en la app». Las tres torres se re-midieron sobre el
fichero ya integrado: 85 + 57 + 53 = 195 en verde, 0 en rojo. **El lote del cliente (candado al teclear) sigue sin build.**

Causa original: `auth/register` guardaba la cadena tal cual se
tecleaba, así que `555570323` y `+240555570323`
son dos cuentas con monedero y chats propios — es como el dueño tiene dos filas REDDINGTON (ver [[routes-huerfanos-refactor-abandonado]]).

**Reglas de comportamiento que decide este cambio** (no están en ningún otro sitio):
- `toE164` (index.js:444): quita ceros iniciales, 8-9 dígitos → `+240` + dígitos; 11-12 empezando por 240 → `+` + dígitos.
- `phoneCandidates` (index.js:453) busca en **todas** las formas: canonica, la cadena tecleada, solo dígitos, `+dígitos`,
  `240`+nacional y nacional a secas. Sin la forma «sin prefijo» el alta con `+240` volvería a crear la cuenta hermana.
- `phoneRowLimit` (index.js:470) = nº de formas + 2 (mínimo 6): si el límite quedara corto, un número con 5 filas dejaría
  de verse ambiguo y se elegiría a ciegas.
- **Login**: decide la contraseña. De las filas cuyas formas coinciden entra la única cuya clave casa; si casan varias
  (gemelas con la misma contraseña) gana la canónica; si no casa ninguna, 401 sin delatar cuántas hay. La primera versión
  daba preferencia absoluta a la canónica y con eso **el dueño se quedaba fuera** si su clave vive en la fila antigua, y un
  español guardado como `622000111` habría abierto la cuenta de Guinea Ecuatorial `+240622000111`.
- **Resets, push de admin y `findUserByRef`** (index.js:3261) sí son deterministas por la fila canónica, y el ambiguo se
  rechaza: en dinero 404 y el pago no sale. En los resets, si no hay canónica se resuelve por la única fila encontrada.
- El cliente manda siempre `+CC` + nacional (`app/(auth)/login.tsx` en el worktree `mobile`, con los **28 países** del
  selector, todos activos), así que el supuesto «8-9 dígitos = Guinea Ecuatorial» solo afecta a los restos escritos sin
  prefijo. **No fiar esa cifra del árbol `Desktop/EGCHAT_NATIVA/egchat-mobile`**: ahí la lista es de 6 (solo GQ habilitado)
  y es otra copia, más vieja (ver [[topologia-backend-y-builds]]). Medir allí da «la app solo ofrece Guinea Ecuatorial».
- Consecuencia para el dueño: entra en la cuenta cuya contraseña teclee. Su huérfana es
  `3dfa9fb0-104e-4e60-9693-6d8b7cb9c408`, todavía en `role='user'` (el `super_admin` está en `e3118f32…`); fusionar
  monedero/chats es decisión aparte y más arriesgada.
- Los `update` de contraseña pasan a ir `.eq('id', …)`: el antiguo `.eq('phone', phone)` con la forma canónica no tocaba
  ninguna fila en las cuentas legacy y respondía «Contraseña actualizada» igualmente.

**Torre de ensayo** (solo en este Mac): `sh egpay-pruebas/up_telfono.sh` copia `egpay_chat_borrar` → `egpay_telf`, planta
5 cuentas (solo legacy, dos formas ambiguas sin canónica, solo canónica y un remitente con 500000 sembrado por
`ledger_post_kind('deposit', …)`) y levanta PostgREST 3040 ← proxy 3041 ← API 5012 con `ADMIN_RESET_KEY` y
`EMERGENCY_RESET_TOKEN` de ensayo. Después, `DYLD_LIBRARY_PATH=/usr/local/opt/postgresql@16/lib node egpay-pruebas/PRUEBA_telefono.js`
→ 57 medidas en verde (incluye camerunés +237, español +34 y el choque ES/GQ sobre `622000111`). **Hay que ejecutar el par entero**: la propia prueba cambia claves y saldos y una segunda pasada
sin reconstruir la base da 401 falsos. El API de ensayo necesita `JWT_SECRET` de `egpay-pruebas/jwt-secret.txt` o todo da 401.

**Defecto latente descubierto de paso — ARREGLADO y desplegado el 2026-11-07:** `ledger_wallet_account(user_id)` creaba la cuenta con
`code = 'USR-CASH-' || left(user_id::text, 8)`. Dos usuarios cuyos UUID empiecen igual chocan contra
`uix_ledger_accounts_code` y el asiento muere con `LEDGER_REJECTED` (en el ensayo pasó con UUID de juguete
`00000000-…`; en producción el espacio son 4312 millones de prefijos, raro pero real y silencioso).
**El código tampoco llevaba la moneda**: la segunda moneda del mismo usuario chocaba igual.
Arreglo pegado por él (`PEGAR_fix_codigo_moneder.sql`, 20 líneas, md5 `c59f8743a4e68f04ed8229269f8d4dfd`,
«Success. No rows returned»): `code = 'USR-CASH-' || replace(uuid::text,'-','') || '-' || p_currency` (45 chars,
cabe: `ledger_accounts.code` es varchar sin límite) + `on conflict (code) do nothing` con re-select por
(user_id, currency) para la carrera de dos primeros asientos simultáneos. Las cuentas viejas conservan su código
de 17 chars: la búsqueda es por usuario, no por código, así que no se migran ni se duplican.
Torre `up_colision.sh` + `PRUEBA_colision.js` (solo SQL, sin puertos): **30/30** — el defecto medido antes de pegar
(el segundo UUID con mismo prefijo muere contra el único), el verde después, carrera 2 asientos → 1 cuenta,
USD con cuenta y código propios, re-pegado inofensivo. Regresiones con el arreglo puesto sobre base ya sembrada:
fusión 53 y teléfono 57, las dos en verde. Verificación en producción `PEGAR_verif_codigo.sql` (29 líneas,
md5 `4a5fbbbf88a8962c2a3063c31067ecee`, 7 filas): `funcion_nueva` SI, `on_conflict` SI, `security_definer` true,
`search_path=search_path=public, pg_temp`, `cuentas_monedero` 36 = `codigos_cortos` 36, `codigos_duplicados` 0.
Lección de torre: las sumas globales monedero/libro NO cuadran en `egpay_chat_borrar` (16 cuentas is_wallet sin
fila en wallets, 440000.00): es suciedad previa de la base compartida, no del arreglo; por eso la verificación
entregada mide función y códigos, y la conservación se mide por usuario en la suite.

**Capa «un número, una cuenta» (medida y desplegada el 2026-11-07 en `a1d1ab3`; índice único pegado y verificado el mismo día):**
- `PHONE_PLANES` (index.js:449) es la ventana de dígitos nacionales de los **28 países que ofrece el selector de la app**,
  con su fuente en los planes de numeración (GQ 9, ES 9, FR 9, GB 9-10, NANP 10, MX 10, CO 10, BR 10-11, CM 9 desde 2014,
  GA 7-8, CI 8-10 desde 2021, DE 6-13 e IT 6-12 porque allí el largo varia por indicativo). Donde el plan es abierto la
  ventana es ancha a propósito: un alemán de 8 dígitos es legal y rechazarlo sería inventarse un requisito.
- `telefonoValido` **solo se exige en `/api/auth/register`** (index.js:693) y devuelve 400 con el motivo. Login,
  check-phone y resets siguen tolerantes: si se aplicara a la lectura, cualquier cuenta vieja con formato raro se
  quedaría fuera. Prefijo fuera de los 28 → rechazo (el usuario no puede registrar un país que la app no ofrece).
- En el alta, `if (error.code === '23505') → 409` (index.js:714): antes dos registros simultáneos del mismo número podían
  sacar un 500 con el texto crudo de Postgres.
- La garantía de verdad es SQL: `public.phone_key(text)` (inmutable, misma regla que `toE164`) +
  `create unique index uix_users_phone_key on public.users (public.phone_key(phone))`. **El índice no se puede crear
  mientras exista un grupo duplicado** — medido: Postgres responde `could not create unique index … is duplicated` y
  nombra el número. Por eso `PEGAR_unic0_funcion_e_informe.sql` (función + informe de radio, 50 líneas) va antes y
  `PEGAR_unic1_indice.sql` (una sola sentencia) espera a que los grupos estén fundidos.
- Ojo con el informe: `phone_key` supone que un número de 8-9 dígitos sin `+` es de Guinea Ecuatorial, así que un restos
  español `622000111` aparece en el mismo grupo que `+240622000111`. Es la colisión ES/GQ, y hay que juzgarla grupo a
  grupo, no fundirla a ciegas.
- **Cero de red (`+240 0555…`)**: era un agujero real — ni se canoniciza al escribir ni se encontraba al leer, así que
  podía crear cuenta hermana y dejar fuera a su dueño. Se quita **solo para +240** (Gabón y Costa de Marfil tienen números
  que empiezan legítimamente por 0) en cuatro sitios que deben permanecer iguales: `nacionalLimpia` del cliente,
  `toE164`, `desglosarTelefono`, `phoneCandidates` y la función SQL `phone_key`. El orden de las ramas de `toE164` y el
  del `CASE` de `phone_key` es el mismo a propósito. **Invariante medida: `phone_key(x) === toE164(x)`** sobre 30 entradas
  con `/tmp/prueba_claves.js`, que ejecuta la función SQL en una transacción con rollback sobre `egpay_tuniq`.
- Torre nueva: `sh egpay-pruebas/up_tuniq.sh` (base `egpay_tuniq`, PostgREST 3044 ← proxy 3045 ← API 5013) +
  `node egpay-pruebas/PRUEBA_unico.js` → **85 medidas en verde** (10 clases de `phone_key`, el bloqueo del índice con el
  duplicado dentro, la creación tras fundir, 16 ventanas de dígitos, la fila guardada con espacios que el pre-chequeo JS
  no ve y sí frena el índice, una carrera de 5 altas simultáneas → 1×201 y 0×500, y las dos medidas del cero de red:
  login por `+240 0555 111 000` entra en la canónica, el alta por esa forma da 409 y la fila sigue siendo 1).
  `PRUEBA_telefono.js` sigue en 57 y `PRUEBA_fusion.js` en 53.
- **Candado en el cliente (entregado 2026-11-07 en el árbol bueno, el worktree `mobile`, sin build todavía;
  copiado al árbol de build `egchat-src-0711` el mismo día por la sesión de builds):** la
  premisa del dueño es que el prefijo lo pone el selector y el usuario solo teclea el nacional. `src/utils/phonePlan.ts`
  (nuevo) lleva las ventanas de los 28 prefijos, `nacionalLimpia`, `ventanaDigitos`, `maxDigitos` y `nacionalValida`;
  en `login.tsx`, `register.tsx` y `forgot-password.tsx` el campo tiene `maxLength={maxDigitos(prefijo)}`, un sanitizador
  que no deja teclear no-dígitos, y el envío se corta con `authPhoneDigitsWrong` (ES/FR/EN/PT en `translations.ts`) antes
  de llamar al servidor. 120/120 medidas en `/tmp/prueba_candado.js` y `tsc` sin errores en el worktree.
- Selector de `forgot-password.tsx` estaba **decorativo**: la fila mostraba un país pero `countryCode` era fija en `+240`,
  así que ninguna cuenta registrada con otro prefijo podía recuperar acceso. Ahora las 28 filas son `TouchableOpacity`
  dentro de un `ScrollView` con `nestedScrollEnabled`.
- Lección de torre que se paga sola: `up_tuniq.sh` pegaba la función desde un borrador distinto del fichero que él va a
  pegar, o sea la torre medía otra cosa y daba verde falso. La torre debe extraer **el mismo fichero exacto** del lote
  (`PEGAR_unic0_funcion_e_informe.sql`), y los comentarios dentro del heredoc van con `--`, no con `#`.

**Fusión medida (2026-11-07, torre `up_fusion.sh` + `PRUEBA_fusion.js`, 53/53 en verde) y a media ejecución en producción:**
Fusión = paso previo e imprescindible para crear el índice único sobre el par `555570323` / `+240555570323`:
- **No se borra la cuenta vieja.** Medido: `delete from users` la rechaza el RESTRICT de `offline_tokens`, y el inventario
  de las 31 claves foráneas muestra que CASCADE se llevaría `ledger_accounts`, `ledger_journals`… es decir el historial del
  dinero, más `transactions`. Se **retira** (tombstone): `phone='FUSIONADA-'||left(id::text,8)` (18 caracteres, cabe en el
  `varchar(20)` de producción), `full_name='FUSIONADA'`, `password_hash='fusionada-sin-acceso'`, `role='user'`,
  `online_status=false`. Con eso el API da 401 a la clave vieja y la canónica sigue entrando por ambas formas.
- El dinero se mueve por el libro: `ledger_post_kind('p2p_send', vieja, saldo, 'FUSION-555570323-<fecha>', 0, nueva, …)` y
  queda `wallets` y `ledger_account_balance` cuadrados. `requires_approval` no se activa: el guard solo exige que el
  asiento cuadre y tenga ≥2 líneas, no hay umbral de aprobación.
- Repuntes necesarios: `chat_participants` (primero borrar la fila duplicada en chats donde ya estaba la superviviente:
  no hay único en (chat_id,user_id) y si no se limpia quedan dos), `messages.sender_id` y `push_subscriptions.user_id`.
- `uix_messages_client_ref` es único en (chat_id, sender_id, client_ref) cuando client_ref no es nulo: al repuntar, el
  mensaje gemelo **se deja atrás** atribuido a la cuenta retirada (`and not exists …`), no se rompe nada ni se pierde fila.
- Las sentencias identifican las filas por **dígitos normalizados**
  (`ltrim(regexp_replace(phone,'[^0-9]','','g'),'0')`), no por la cadena exacta: da igual si la canónica está guardada con
  espacios, y re-pegar sigue siendo inofensivo (tras el tombstone los subselect ya no casan y la clave idempotente del
  asiento responde `already_posted`).
- Después de fundir, `create unique index` pasa (medido en la misma torre).
- **Fusión APLICADA en producción (2026-11-07):** el segundo pegado (md5 `26b902e5…`) entró sin error; su Results
  mostró el asiento `{"status":"posted","journal_id":"30e8a384-4238-471a-ba0c-aa88f24391a6",…}`. El editor solo
  enseña la rejilla de la **primera** sentencia, así que los `DELETE`/`UPDATE` de las sentencias 2-6 no se ven
  (ver [[entrega-sql-por-portapapeles]]): el estado se confirma con `PEGAR_verif_fusion.sql`, pegado de solo
  lectura de 10 filas `medida | valor` (md5 `3b81b611…`, en el portapapeles al cierre de la ventana), cuyos
  valores esperados son `canonica_saldo` 22000.67, `huerfana_saldo` 0.00, `huerfana_phone` `FUSIONADA-3dfa9fb0`,
  `asiento_fusion` 1, `grupos_duplicados` **0** y `suma_monederos` 22000.67. **Sus Results dieron las 10 filas
  exactas**, y con `grupos_duplicados` en 0 se pegó `PEGAR_unic1_indice.sql` («Success. No rows returned» =
  `CREATE INDEX`). Cierre medido con `PEGAR_verif_indice.sql` (35 líneas, md5 `f038361f689f88d84aa5fbeb3ef577de`,
  7 filas): `indice_creado` SI, `es_unico` SI, `definicion` `CREATE UNIQUE INDEX uix_users_phone_key ON
  public.users USING btree (phone_key((phone)::text))`, `filas_cubiertas` 37, `grupos_duplicados` 0,
  `tumbas_de_fusion` 1. **Cadena cerrada el 2026-11-07:** función + fusión + índice único en producción.
- **Estado en producción (2026-11-07):** `PEGAR_unic0` ya pegado, o sea `phone_key` existe allí, y su informe da **un solo
  grupo duplicado en toda la base**: el par REDDINGTON. Cifras de sus Results: huérfana `3dfa9fb0-…c408`, phone
  `555570323`, role `user`, saldo **17345.67**, 4 chats, 0 mensajes, 0 push, último acceso 2026-09-04; canónica
  `e3118f32-…5352`, phone `+240555570323`, role `super_admin`, saldo 4655.00, 24 chats, 428 mensajes, último acceso el
  mismo día. Tras fundir: canónica 22000.67, huérfana 0.00 y retirada.
- **El primer pegado de la fusión falló en producción con `22001 value too long for type character varying(20)`:** el
  tombstone antiguo `'FUSIONADA-'||id` mide 46 y `public.users.phone` en producción es `varchar(20)`, mientras en la torre
  era `text` → verde falso (ver [[entorno-pruebas-egpay]]). De paso, `left(uuid, n)` no existe sin el cast `::text`. La
  torre ahora siembra y luego hace `alter table public.users alter column phone type varchar(20)`; vuelve a dar 53/53.
- **Diagnóstico saltado por orden suya:** existe `PEGAR_diag_fusion.sql` (8 filas de solo lectura: tipos de columna,
  phones, saldos, clave de asiento, contadores) para comprobar aplicación parcial tras un pegado fallido; él lo saltó
  y ordenó re-pegar directo, aceptable porque el guion es re-pegable por construcción.
- Ficheros: [PEGAR_fusion.sql](file:///Users/raymonreddintone/egpay-pruebas/PEGAR_fusion.sql) (6 sentencias) y la torre.

**Lección de infraestructura de torres:** los puertos de PostgREST tardan ~5 s en liberarse tras el SIGTERM. Con `sleep 1`
el nuevo PostgREST muere con `Network.Socket.bind: resource busy` y el API devuelve `ECONNREFUSED`, que en el ensayo se
manifestaba como 401/500 falsos. Hay que esperar a que el puerto quede libre y, antes de matar nada, comprobar que el PID
es propio (binary en `egpay-pruebas` o cwd = `egchat-api-entrega`); abortar si es ajeno.

**Why:** canonicizar sin definir la precedencia habría dejado 401 a quien tuviera la contraseña en la fila antigua; hace
falta escrito cuál de las dos gana y qué se rechaza a propósito.
**How to apply:** antes de empujar esto, confirmar con el dueño que su acceso sigue siendo la fila canónica; si otro
trabajo toca `auth/*` o `findUserByRef`, usar `findAuthUserByPhone` en vez de `eq('phone', …)`.
