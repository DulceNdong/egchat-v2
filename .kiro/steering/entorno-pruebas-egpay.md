---
inclusion: auto
name: entorno-pruebas-egpay
description: Cómo probar rutas de dinero sin tocar la base de producción — Postgres local + PostgREST + proxy, en ~/egpay-pruebas
---

Existe un entorno de pruebas aislado para el monedero, fuera del repositorio, en
`/Users/raymonreddintone/egpay-pruebas`:

- `up.sh` levanta todo: base `egpay_pruebas` en el Postgres 16 de Homebrew (socket `/tmp`, rol
  `raymonreddintone`, no hay rol `postgres`) → PostgREST 16.5 en `:3005` → `proxy.js` en `:3000`
  → el mismo `egchat-api/index.js` en `:5001`.
- `race-test.js <teléfono>` lanza las pruebas de concurrencia (dobles capturas, dobles pagos).
- `schema.sql` solo tiene `users`, `wallets`, `transactions`, `recharge_codes`; hay que añadir a
  mano las tablas que toque cada ruta (por eso falló `audit_logs` / `service_orders` al probar
  servicios).

Detalles que cuesta descubrir otra vez:

- supabase-js 2.x llama a `<SUPABASE_URL>/rest/v1/...`; PostgREST puro sirve en la raíz, de ahí el
  proxy. Sus errores son `PGRST125` («Invalid path specified in request URL»).
- El binario de PostgREST necesita `DYLD_LIBRARY_PATH=/usr/local/opt/postgresql@16/lib`.
- La «clave de servicio» es un JWT HS256 local (`PGRST_JWT_SECRET` en `start.sh`); su `role` debe
  ser un rol que exista. No es una credencial real.
- `PORT`/`SUPABASE_URL` pasados como variables de entorno ganan sobre `.env` (dotenv no sobrescribe).

Nunca probar rutas de dinero contra la base real sin autorización expresa del usuario: los
usuarios de prueba quedarían mezclados con los 35 monederos de la beta.

Ojo: `egpay_pruebas` está compartida con la otra sesión de Qoder (ver
[[dos-libros-mayores-competidores]]), que aplica sus propias migraciones y dispara
suavizado de esquemas sobre las mismas tablas — los resultados de una prueba pueden
cambiar entre dos consultas. Para verificaciones de dinero reproducibles se montó una
pila propia: base `egpay_mio` (volcado del esquema compartido, con las reglas de la otra
sesión retiradas), PostgREST en `:3007`, `proxy-mio.js` en `:3009` y el API en `:5002`
con `NODE_PATH` apuntando a `Desktop/EGCHAT_NATIVA/egchat-api/node_modules` (el worktree
`~/egchat-fase1` no tiene `node_modules`). Los monederos de prueba se resetea con
`disable trigger` sobre los de inmutabilidad, porque el libro no admite `delete`.

**Regla que costó descubrir (2026-11-02/03):** en una base compartida solo valen las
comprobaciones por **variación** (saldo de la cuenta antes y después de la llamada), nunca
por saldo absoluto de las cuentas del sistema ni recuentos globales; las cuatro
comprobaciones absolutas de `ledger_e2e.js` fallaban en limpio por la basura de una
ejecución abortada de la otra sesión.

**Prueba sin dejar rastro (2026-11-03):** la otra sesión puede hacer `ledger_reset.sql` en
mitad de una verificación y barrer los usuarios que acabas de registrar. Cuando no se puede
tocar el estado compartido, montar el caso dentro de un solo `begin; … rollback;` por
`psql` (bandera `ledger.applying_wallets` para simular un saldo escrito a mano y luego
`ledger_post_kind` dentro de la misma transacción): deja probar el escenario exacto de
producción sin dejar datos ni estorbar a la otra sesión.

**Falsos fallos por el limitador del API (2026-11-03):** `walletLimiter` admite 60 operaciones
cada 10 minutos y corta con `429 Demasiadas operaciones`. Ejecutar `ledger_e2e.js`,
`channels_ussd.js` y `ledger_race.js` seguidas quema la ventana y produce `FALLO` espurios; hay
que esperar la ventana (dejarlo corriendo en segundo plano con un `sleep`) o reiniciar el API, y
**nunca** interpretar un 429 como defecto del código. Para no dejar basura en la base compartida
se registraron usuarios de prueba que luego borró el reset de la otra sesión: no dar por hecho
que un teléfono de prueba propio sigue existiendo.

**PostgREST cachea el esquema (2026-11-03, servicios S2):** tras crear tablas nuevas en
`egpay_pruebas`, el API devuelve vacío/502 sobre ellas hasta que se hace
`psql -c "notify pgrst, 'reload schema';"`. Se manifiesta como «las tarifas salen `undefined`»
mientras `ledger_post` y los depósitos funcionan perfectamente, así que el fallo parece de código
y es solo caché. En Supabase no pasa (recarga solo).

**Reiniciar el API tras editar `index.js`:** no hay recarga en caliente; si no se mata el proceso
de `:5003`, la suite prueba código viejo. `node index.js` revienta al arrancar con errores de
declaración duplicada (`Identifier 'transfers' has already declared`) que `node --check` no
siempre pilla antes: el arranque en segundo plano es parte de la verificación, no un trámite.

**`ledger_entries.account_code` existe pero está siempre NULL:** las consultas de prueba que
filtran por `l.account_code = 'SYS-SUSPENSE'` devuelven 0 y parecen un agujero contable. Hay que
hacer `join public.ledger_accounts a on a.id = l.account_id` y filtrar por `a.code`. La tabla se
llama `ledger_entries`, no `ledger_lines`.

**Las suites de servicios son re-ejecutables o se auto-sabotean:** `servicios_s1_e2e.js` (16
comprobaciones) y `servicios_s2_e2e.js` (23) llevan una marca por ejecución
(`PRUEBA-S1-<Date.now>()`, `PRUEBA-S2-…`) como `period`/`external_id`, y borran sus filas en un
`finally`; sin eso, el índice único `uix_service_bills_unica` rechaza la segunda corrida y el
`finally` que falla (p. ej. borrar una tabla que aún no existe) tapa el resultado real. En
`egpay_pruebas` quedan ~11 usuarios `Cliente S1/S2` inertes (monedero purgado con
`set_config('ledger.allow_purge','on')`, asientos conservados a propósito como rastro).

**Borrado de datos de prueba bloqueado:** `delete` sobre `egpay_pruebas` (aunque sean
usuarios `PRUEBA-*` propios) lo corta el control de seguridad en modo automático por ser
recurso compartido; hay que nombrar la operación y el blanco ante el usuario y esperar su
visto bueno. Lo mismo ocurre leyendo la clave de servicio real de `egchat-api/.env` para
llamar al REST de producción: el clasificador la bloquea como fuga de credenciales
(2026-11-03), así que para medir producción sin panel queda pedirle al usuario que
ejecute él la consulta o usar rutas públicas.

**Validar el SQL entregado contra una base local ANTES de dárselo (2026-11-11, PINes y Lote D).** Con `psql -h localhost -p 5432` hay decenas de bases `egpay*`; para un guion de cartera sirven `egpay_pruebas` y `egpay_ensayo3` (sin reversiones) y `egpay_limpia` (con 6 reversiones, útil para probar el trato de `status='reversed'`). Protocolo que funcionó: `psql -d <base> -v ON_ERROR_STOP=1 -f archivo` dos veces (la segunda debe salir `nada que mover`/`nada pendiente`), leer el `NOTICE` con los importes antes/después y comprobar `ledger_verify_chain()` con `rotos=0`. Los avisos de psql (`NOTICE:`) sí se ven en la terminal aunque él no abra la pestaña Messages del editor. No dar por bueno un guion sin esa doble pasada local.

**Torre por prueba y autenticación real (2026-11-06, mensajes lote 4):** para chat no se usa la base
compartida: `egpay_limpia` es la **referencia completa** (E1 + A1/A2 + mensajes lote 4, con 59
usuarios, 5 chats y mensajes de fixture). Cada verificación copia esa base a una propia
(`pg_dump | psql`, dueño `--no-owner`) y levanta su torre con puertos distintos — `up_msg4.sh`:
`egpay_msg4`, PostgREST `:3050`, `proxy.js` `:3051`, API `:5020` con `EGPAY_CHANNEL_SANDBOX=true` —
sin tocar la referencia ni producción. Los JWT se firman con
`/Users/raymonreddintone/egpay-pruebas/jwt-secret.txt` usando el `jsonwebtoken` del árbol de entrega
(`jwt.sign({ id, phone }, SECRET, { expiresIn: '2h' })`), y el `psql` que funciona es
`/usr/local/opt/postgresql@16/bin/psql`. Los fixtures se siembran con IDs fijos y se limpian **en
orden**: primero `message_reactions`, luego `messages`, `message_reads`, `chat_participants` y por
último `chats`, porque varias de esas tablas no declaran FK a `chats` y un `delete from chats` a
secas deja huérfanos y choca con los índices únicos en la siguiente corrida. Sin reiniciar el API
tras editar `index.js` la suite mide código viejo.

Se puede demostrar casi todo sin desplegar nada: los scripts corren contra el API real en
`:5001` (`ledger_e2e.js` rutas de dinero de punta a punta; `mensajes_lote1.js` lecturas,
`client_ref`, silenciado y el stream SSE con `_t=<token>`). Relacionado:
[[topologia-backend-y-builds]], [[rotacion-claves-expuestas]].

**La pila puede seguir viva entre sesiones.** El 2026-11-03 `node proxy.js` llevaba ~25 min
escuchando en `:3000` desde `~/egpay-pruebas` mientras otra tarea pedía levantar servidores.
Antes de arrancar nada, mirar `lsof -nP -iTCP -sTCP:LISTEN` y **no matar** procesos node
ajenos; si `:3000` está tomado, usar otro puerto y avisar. Nunca ejecutar
`Desktop/EGCHAT_NATIVA/egchat-v2-temp/FORZAR-LOCALHOST.sh`: reescribe el `.env` de la app a
`http://localhost:5000` y después mata todos los procesos node, o sea derriba esta pila
(ver [[web-local-sirviendo]]).

**La torre de una prueba puede sobrevivir al script (2026-11-07):** `run_djangue.sh` mata
3070/3071/3072/5040 al **arrancar**, no al terminar, así que deja PostgREST, proxy y API vivos y
`dropdb` falla con «is being accessed by other users». Antes de limpiar hay que matar esos PIDs (los de
`~/egpay-pruebas`) y solo entonces borrar las bases de scratch; `egpay_dj_prueba` se conserva para
repetir la suite de Djangue tras desplegar.

**Las sumas GLOBALES monedero-vs-libro no valen ni en torre limpia (2026-11-07, colisión de códigos):** la
copia de `egpay_chat_borrar` en `egpay_colision` dio `suma_monederos` 441349.00 contra `suma_libro` 881349.00;
la diferencia eran **16 cuentas `is_wallet` sin fila en `wallets`** que sumaban 440000.00, basura previa de la
base compartida, no del cambio probado. **Cómo aplicarlo:** verificar cuadre **por usuario** (`ledger_account_balance
(ledger_wallet_account(uid))` = `wallets.balance`), nunca con sumas globales; y no entregar al usuario filas de
sondeo cuyas cifras puedan salir descuadradas por basura ajena al lote (se retiraron del pegado de verificación).
De paso: los booleanos de `psql -Atc` salen `t`/`f`, no `true`/`false`: castear `::text` en la consulta o esperar
`t` en la medida, si no la suite da FALlos falsos de formato.

**Las torres deben espejar los TIPOS de producción, no solo sus datos (2026-11-07, fusión del
teléfono):** `egpay_fusion.users.phone` era `text` mientras producción lo tiene en `varchar(20)`; el
tombstone de 46 caracteres pasó 53/53 en la torre y murió en producción con
`22001 value too long for type character varying(20)`. Un verde local no vale si la columna de destino
es más estrecha allá: el reparto por sentencias del editor de Supabase además deja el guion a medias.
**Cómo aplicarlo:** tras sembrar la torre, `alter table … alter column … type varchar(N)` con los anchos
reales de producción (se piden con un pegado de solo lectura contra `information_schema.columns`) antes
de dar la suite por buena; y recordar que `left(uuid, n)` no existe sin el cast `::text`. Ver
[[normalizacion-telefono-y-duplicados]].
