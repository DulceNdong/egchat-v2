---
inclusion: auto
name: push-voip-apns-estado
description: Estado real de VoIP/APNs en EGCHAT: las 4 env vars de Render puestas y medidas, cómo se lee el log de entrega, y el TURN cerrado con doble vía (API key de NTS preferida, token maestro de SMS de fallback)
---

Estado verificado el **2026-10-31** con `/api/push/voip-status` (requiere auth) sobre `xlxj`:

- `apnsConfigured: false`, `apnsEnv: production`, `apnsBundle: com.jallzstores.egchat`, `edgeFnConfigured: true`, `tokens: {}` (el demo usado no tenía tokens registrados).
- **APNs directo desde Render NO está configurado**: faltan `APNS_KEY_P8`, `APNS_KEY_ID` y `APNS_TEAM_ID` en las env vars. Render no puede enviar VoIP push por sí mismo.
  **→ FALSO HOY: superado el 2026-11-04.** Las 3 claves + `VOIP_SIGNAL_ENABLED=1` están puestas por el
  usuario en el dashboard y medidas (`apnsConfigured: true`, `signalEnabled: true`), con `/health` en
  `e2fb9983` confirmado por `057ac7c1`. No volver a citar este punto 11 como estado actual.
- La entrega real de llamadas depende de la Edge Function de Supabase `deliver-call-push` (en `supabase/functions/`), protegida con `SERVICE_TOKEN`; está desplegada (sin token responde 401). Sus secretos APNs viven en Supabase y **no se pueden verificar desde local** (no hay token de acceso al dashboard de Supabase). El orden de entrega es: APNs VoIP directo → Edge Function → banner de Expo.
- El token Expo (banner) sí se registra bien en el servidor; es distinto del token VoIP de PushKit.

**Estado 2026-11-03 (tarde), verificado leyendo la base con la secret nueva:** la entrega VoIP **sí
funciona** — `push_delivery_log` tiene filas `canal=voip tipo=voip status=sent` (14:29 UTC, después
del corte de claves) y `expo_push_tokens` guarda tokens `ios/apns` y `ios/voip` activos. El
`InvalidCredentials` del 2-nov 19:36 era un token Expo podrido (ya lo marca `d130115a`). Ojo al
leer esas tablas: la columna temporal es **`delivered_at`**, no `created_at` (400 si preguntas por
`created_at`), y sin `Prefer: count` el `Content-Range` de una tabla vacía es `*/*`, no `0-0/*`.
**CORREGIDO 2026-11-03 (noche):** esas 0 filas de `call_sessions` **no** eran una anomalía — son el
estado normal post-llamada. El `DELETE /api/call/:callId` avisa al peer y borra la fila a los **30 s**
(`egchat-api/index.js:8004`); el barrido de `:8161` solo elimina estados terminales de más de 30 min.
El timbre eterno salía de ahí: después del borrado, `GET /api/call/:id` responde **404** (`:7963`) y
el `catch {}` del poll del cliente se lo tragaba como «red caída», así que la rama `!s → endCall()`
nunca corría. Lo cierra la OTA con `api.ts` adjuntando `status` al error + 404 tratado como terminal
(`27319209`) y el watchdog de 90 s también para quien recibe (`92e2b231`). **Reparto de zonas
(nombrado, porque «esta sesión» se leía mal):** la sesión **`7c1349ac` «Investigar llamadas rama
móvil»** lleva cliente (rama `mobile` en `/Users/raymonreddintone/egchat-tf-build/egchat-mobile`) y
OTA; la sesión **`057ac7c1` «Evaluar y solucionar app»** lleva el lado servidor
(`egchat-api/index.js`, solo rutas de llamada). **Auditoría de la RPC hecha:**
`expire_stale_calls` **no borra nada** — pone `status='missed', ended=TRUE, end_reason='timeout'` en
las filas no terminales con `expires_at < NOW()` (5 min) e inserta un `call_events` `'expired'`. Las
filas vivas están a salvo; el único borrador agresivo era ese `setTimeout` de 30 s.
**La build 126 (`2d9385a8`, commit `1eff4fcb`) salió terminada** con perfil regenerado del 3-nov: App Groups, Communication
Notifications, `aps-environment: production` y la NSE compilando; los intentos de las 12:18, 12:30
y 12:44 UTC fallaron por el perfil del 1-nov que no traía App Groups.

**CERRADO 2026-11-03 (noche) — lado servidor desplegado** (`acbdd9d1` en `DulceNdong/egchat-v2@main`;
`/health` de `egchat-api-xlxj` devuelve `commit:"acbdd9d1"`). Solo dos hunks de `egchat-api/index.js`:
`GET /api/call/:id` pasa a `.maybeSingle()` y responde **200** con `{ended:true, status:'ended',
gone:true}` cuando la fila no existe (`:7960`), y el `setTimeout` de 30 s del DELETE se elimina
entero. Barrido de la familia, hecho en local sin consultar `pg_proc` (el clasificador bloqueó esa
consulta por exceder el alcance aprobado): en el árbol desplegado queda **un** destructor, el barrido
`:8229`, limitado a `status in (ended,rejected,missed,failed)` y `ended_at` > 30 min, cada 5 min;
`egchat-api/cleanup-db.js:80-90` borra `ended=true` y > 6 h pero es script manual — no lo importa
`index.js` y `package.json` solo tiene `start`/`dev`, así que en Render no corre. No se han enumerado
triggers/RPC de la base; ya no es bloqueante porque con el tombstone da igual quién borre.
`/api/call/incoming` (`:8199`) filtra `ringing + ended=false + expires_at>now`, así que las filas
terminales que ahora sobreviven más no generan llamadas fantasma. **Gap sin tocar (es zona cliente):**
`notifyCallPeer` (`:338`) solo hace `emitToUser` SSE, sin push — un iPhone despertado por PushKit sin
JS corriendo no recibe `call_ended` por eventos; lo cubren el tombstone, el poll y el watchdog de 90 s.
Un segundo VoIP push de fin requiere el contrato de CallKit del cliente: no inventarlo.

**El aviso a los dos iPhones sigue sin estar en producción (revisado 2026-11-03 ~19:55).** En el árbol
de trabajo de `egchat-api/index.js` hay trabajo ajeno sin commitear: `notifyCallPeer` resuelto a **los dos**
participantes (`:339-:354`) y una función nueva `sendVoipSignalToUsers` (`:7810`) que empuja señalización
VoIP por APNs directo. Veredicto sobre esa función: **hoy es inerte**, no peligrosa — empieza con
`getApnsVoipJwt()`, que exige `APNS_KEY_P8`/`APNS_KEY_ID`/`APNS_TEAM_ID` ausentes en Render, y el
comportamiento de la noche lo confirma: las dos llamadas de prueba salieron por `canal=edge-voip`, o sea
que `deliverIncomingCall` intentó el APNs directo y falló. Además porta la obligación de CallKit (todo VoIP
push obliga a presentar/reportar una interacción) con un push sin `offer` que puede caer en un iPhone sin
JS corriendo → no se despliega sin el contrato de `EGChatPushKitModule`. Lo que sí arregla «el segundo
teléfono del que contesta seguía timbrando» es la parte de SSE a los dos participantes, sin riesgo.
**Ya está en producción** (orden nominal del usuario, commiteado solo ese hunk por índice como `fc5d0ee0`,
verificado en `/health` a las 19:05:05 UTC): `notifyCallPeer` resuelve `[caller_id, target_user_id]`
deduplicado y hace `emitToUsers`. El HEAD desplegado lleva los tres fixes de llamadas: `f7b9ee7b` (derivar
estado al leer), `894e52ec` (`senderId` en el push de mensajes) y `fc5d0ee0`.

**Autoría de los hunks ajenos, medida (no por `mtime`):** tras restaurar el parche de servicios el árbol tenía
2 hunks (`:5520`, `:6352`); media hora después tenía 16, incluidos `:334`/`:347`/`:7804`. Mis dos commits suman
4 y 5 líneas, y el `mtime` que señaló la otra sesión era mi propio Edit de 4 líneas — no atribuye el resto.
Alguien escribió en `index.js` entre 19:35 y 19:49 UTC. Regla acordada con `7c1349ac`: **nadie** hace
`git add -A` / `git commit -a` sobre ese archivo; cada sesión commitea sus hunks por índice.

**REGRESIÓN SEGURA si se despliega el push de señalización antes del binario nuevo (contratado con
`7c1349ac` leyendo el código de la build 126):** `EGChatPushKitModule.swift:65-76` **no mira
`notificationType`** — cualquier VoIP push cae en `reportIncomingCall`, y ese (`EGChatCallModule.swift:54-72`)
hace `let uuid = UUID()`, ignora el `call-uuid` del servidor, no deduplica por `activeCallId` y llama a
`provider.reportNewIncomingCall`. Con `call_answered`/`call_ended` por push, cada señal **abriría una llamada
entrante nueva** y dejaría la anterior huérfana (nunca reportada terminada): el timbre eterno multiplicado.
Orden pactado: primero el build nuevo, después activar `sendVoipSignalToUsers` en el servidor.
**Contrato del payload VoIP** (nivel superior): `notificationType` con exactamente `call_offer` (default
cuando falta, para no romper builds viejos), `call_answered`, `call_ended`; **y `reason`**, que el cliente
necesita para distinguir colgado por el llamante de contestado en otro dispositivo (`remoteEnded` vs
conectada-y-terminada). Verificado en HEAD: `notifyCallPeer` solo emite `call_answered` (:7897, :7930 —**sin**
`reason`) y `call_ended` (:8017 con la variable `reason`, :8049/:8052 `'rejected'`, :8083/:8086 `'cancelled'`),
o sea que los tres valores del contrato cuadran con lo que ya sale del servidor. La correlación es por `callId`,
no por UUID.

**No compilar iOS desde el repo principal:** `Desktop/EGCHAT_NATIVA/egchat-mobile/ios/EGCHAT/EGChatPushKitModule.swift`
es **anterior** al del worktree del que salió la 126 (`~/egchat-tf-build/egchat-mobile`) — le faltan
`getCurrentVoIPToken` y la cola de eventos del `eventSink`. Cualquier build desde el repo principal reintroduce
el «undefined is not a function» que ya se creció superado.

**DEFECTO RESIDUAL CERRADO (`f7b9ee7b`, desplegado en `egchat-api-xlxj`):** probado con dos llamadas
reales por la sesión `7c1349ac` — A (llamante cuelga → la fila sobrevive 45 s en terminal y el API da
200 `ended:true`) y C (tombstone `gone:true`) funcionan. B no: una llamada **dejada vencer** seguía en
`status='ringing', ended=false` **139 s después** de su `expires_at`, porque el ciclo que llama a
`expire_stale_calls` es de **300 s** (`setInterval(..., 300000)`), no porque el `WHERE` de la RPC
fallara — su condición sí covera `ringing`. La entrega ya no depende del barrido: `GET /api/call/:id`
**deriva el estado al leer** — si `!ended && !answer && status in (new,calling,ringing) && expires_at <
now` responde `{ended:true, status:'missed'}` **sin escribir** en la base. La guarda `!answer` es
obligatoria: `expires_at` se fija en la creación (+90 s) y NO se renueva al conectar, así que sin ella
una llamada viva de más de 90 s se reportaría como perdida. El timbre se corta en la siguiente vuelta
del poll; el watchdog de 90 s del cliente queda como redundancia.

**CORRECCIÓN 2026-11-03 (noche), medida por `7c1349ac`:** `expire_stale_calls` **sí casa y sí escribe**
`missed/timeout` — lo que falla es la latencia. `timbre2-…` venció a las 18:38:22 y pasó a `missed` con
`ended_at 18:42:52`, o sea **270 s** después, consistente con el `setInterval` de 300 000 ms. No
conviene basar un fix en «la RPC no funciona». **Defecto abierto y sin explicar:** las filas terminales
(`prueba-…`, `timbre1-…`, `timbre2-…`) siguen vivas **más de 1 h** después, así que el delete del barrido
tampoco corre. La FK no es: `call_events` se declara `REFERENCES call_sessions(call_id) ON DELETE
CASCADE`. El bloque (`:8171-8180` en HEAD) **ignora el `{error}`** del RPC y del delete — supabase-js no
lanza, devuelve error en el cuerpo, y solo el `catch` se imprime; si PostgREST rechaza, es silencioso. Sin
clave de Render no se leen los logs para confirmarlo, así que quedó sin tocar.

**ACTUALIZADO 2026-11-04 (mañana): `sendVoipSignalToUsers` SÍ está desplegada** (va en el HEAD `bc941da3`,
`/health` de xlxj lo confirma; 2 coincidencias también en el árbol de trabajo). Sigue **inerte y sin riesgo**,
medido con `GET /api/push/voip-status` a las 09:05 UTC: `apnsConfigured:false`, `edgeFnConfigured:true`,
`tokens:{}` — la función sale en `if (!apnsJwt) return {configured:false}` antes de leer tokens. El contrato ya
cuadra con el cliente: la payload manda `notificationType: type` con `type` saliendo de `payload.type` del
llamador, y `notifyCallPeer` solo emite `call_answered`/`call_ended`, que son exactamente los dos valores que
bifurcan hacia `endRingingCall(matching:)`. **El `status` propuesto no es necesario** (es disyunción y el
`notificationType` ya la casa).
**Condición de activación que hay que sostener:** no añadir `APNS_KEY_P8`/`APNS_KEY_ID`/`APNS_TEAM_ID` a Render
hasta que los testers estén en 128 o 129 — los iPhone en **126/127** reciben todo VoIP push como
`reportIncomingCall` con `UUID()` nuevo, así que cada señal abriría una llamada fantasma y dejaría la anterior
sin reportar. Truco para leer ese diagnóstico sin clave de Render: entrar con la cuenta de prueba
(`~/egchat-tf-logs/notif-test-state.json`, `POST /api/auth/login` con el phone y la contraseña que se fijó por
PATCH a `password_hash`) y pedir `/api/push/voip-status` con el Bearer. Ver [[sesiones-simultaneas-mismo-worktree]].

**Contrato VoIP contestado desde el binario (3-nov ~20:00), y orden de despliegue fijado:** en la build 126
el handler de PushKit **no lee `notificationType`** — todo push VoIP cae en `reportIncomingCall`
(`ios/EGCHAT/EGChatPushKitModule.swift:76`), y esa función hace `let uuid = UUID()` en cada push, ignora el
`call-uuid` del servidor y no deduplica por `activeCallId` (`ios/EGCHAT/EGChatCallModule.swift:55`). Si
`sendVoipSignalToUsers` se despliega antes que un binario que abra el payload por tipo, cada `call_answered`
y cada `call_ended` **abre una llamada entrante nueva** en el otro iPhone y deja la anterior sin reportar
como terminada. El contrato que da el cliente: `notificationType` en el nivel superior con
`'call_offer'` (también default si falta), `'call_answered'`, `'call_ended'`; correlación por `callId`, no
por `call-uuid`; y **falta `reason`** en el payload (`notifyCallPeer` lo tiene: `normal`/`ice_failed`/`missed`
en `:8119`, `rejected` en `:8151`, `cancelled` en `:8185`, pero `:7828-7833` lo descarta). La señal que no es
llamada se resuelve en CallKit reportando y cerrando en la misma vuelta, no sin reportar.
**Orden: build 127 → activar el aviso a los dos iPhones → prueba con dos teléfonos.**

**CORRECCIÓN MEDIDA 3-nov ~19:10 UTC — el contrato cambió solo y `mobile` ya no es fast-forward:** un
tercer agente commiteó en `mobile` el `3467a3a8` («el aviso de fin ya no apaga una llamada viva ni duplica
el historial», 19:06:44 UTC) con `EGChatPushKitModule.swift` +22 / `EGChatCallModule.swift` +10 /
`CallManager.ts` +53 / `NotificationService.swift` 42 / `app/_layout.tsx` / `eas.json` / `Info.plist` /
`app.json`, y ese commit **ya sube `buildNumber` a 128**. `git merge-base mobile 27319209` = `1eff4fcb`;
`mobile..27319209` = 3 y `27319209..mobile` = **1** → es divergencia, no fast-forward, y el único fichero
en colisión es `src/call/CallManager.ts`. Los tres fixes del timbre (`4d0fe104`, `92e2b231`, `27319209`)
solo viven en la rama `timbre-fixes-ota` y en el HEAD detachado de `~/egchat-tf-build`: **un OTA publicado
desde `mobile` tal cual los revierte** y devuelve el timbre eterno. El árbol bueno para compilar es
`mobile` + los 3 fixes encima, no el `27319209` a pelo (eso excluiría el `endRingingCall` ya commiteado).
**Ese merge ya existe: rama `timbre-merge-128`** (`7c83c840` = merge de `27319209` sobre `3467a3a8`,
`c0e7f142` = avatar, `d0e39f70` = guard `isCallActive`). `mobile` siguió moviendo solo: `9aef8481`
(19:19 UTC, ya en `origin/mobile`) lleva el guard pero **ni el merge ni el avatar**, y de él salió el build
128 `IN_QUEUE` de las 19:21 UTC — o sea un binario 128 pelado, con la NSE aún en `intentIdentifiers: []`.
El `status` del contrato **no es discriminador**: el cliente hace `endsCall = notifType in (call_answered,
call_ended) OR status in (answered, ended, rejected, cancelled, missed)` y el servidor ya manda
`notificationType` con esos dos valores, así que el OR basta.

**Peligro OTA vs binario (medido ~19:35 UTC):** el único grupo OTA vivo del canal `testflight` es
`e2230fce…` (17:33 UTC, «el 404 de call_sessions ya no deja la llamada colgada»), publicado desde
`timbre-fixes-ota` con base `1eff4fcb`. Con la misma `runtimeVersion 1.0.0`, el binario del 128 acepta ese
update y **la OTA reemplaza el JS entero: revierte en el teléfono los +53 de `CallManager.ts` de `3467a3a8`**
(`adoptIncomingCall`, el check `live.status`) que el nativo del 128 espera. Al instalar, la OTA gana: publicarla
desde el mismo árbol del que se compiló. Y el JS embebido del 128 tampoco trae los fixes del timbre — en
`9aef8481`, `registerIncoming` termina en `_startPoll`/`_subscribeRealtime` **sin** `_startCallTimeout`,
`api.ts` no adjunta `status` y no hay tratamiento del 404.

**OTA publicada 2026-11-04 08:45:58 UTC** (orden nominal «publicar la OTA desde ese mismo commit»): grupo
`feae6f49-aae8-4b16-8306-b7312936e82c`, id iOS `01a1a5bc…`, `runtimeVersion 1.0.0`, rama/canal
`testflight`, commit `d0e39f70`. Sustituye a `e2230fce` (17:33 del 3-nov, base `1eff4fcb`) y es el primer
OTA cuyo JS coincide con el nativo del binario bueno: watchdog del que recibe + 404 terminal + `status` en
`api.ts` **y** los +53 de `CallManager.ts` de `3467a3a8` (`adoptIncomingCall`, el check `live.status`).
Se publicó desde un worktree desanclado en `d0e39f70` (`~/egchat-ota-d0e39f70`) y hubo que resolver dos
trampas: (1) `eas.json` no tiene sección `env` global — las variables del perfil `testflight` hay que
exportarlas a mano antes de bundlear (la URL de API da igual porque `src/api.ts:14` ya cae a xlxj, pero
TURN/Supabase se inlinan); (2) **`node_modules` tiene que enlazarse al directorio REAL**
(`~/egchat-mobile-work/egchat-mobile/node_modules`); enlazar al `node_modules` de `~/egchat-tf-build`, que
ya es symlink, revienta Metro con `Unable to resolve module expo-router/entry` aunque el paquete esté.
**Sustituido a las 09:5x UTC por el grupo `081de170`** (rama `testflight`, desde `c7671cb9`): `git diff
--stat d0e39f70 c7671cb9` es **una línea de `Info.plist`**, o sea el JS de los dos grupos es idéntico. La
**Acusación RETIRADA por `7c1349ac` el 04-nov** («mi acusación del OTA con mensaje falso es falsa y la
retiro entera»): omitió `git worktree list` antes de acusar y ahí estaba exactamente
`~/egchat-ota-d0e39f70` en `d0e39f70`. El JS de `feae6f49` y `081de170` es idéntico.
**Regla de atribución de una publicación OTA (las 3 cosas, nunca un campo suelto):** la línea `Commit` que
imprime el CLI + `git worktree list` + la fecha del sha. Un `buildNumber`/`expoClient` viejo en el
manifiesto **no** identifica el árbol de origen: `c78baf83` es de las 08:43:45Z y `c7671cb9` de las 09:57:49Z,
y `d0e39f70:app.json` ya decía 128 por su cuenta.
Re-publicar desde un árbol que difiere en una línea de `Info.plist` no arregla nada: solo reata el
manifiesto a otro commit.

**Regla aceptada con `7c1349ac`:** no publicar OTA desde `mobile` hasta que `mobile` absorba
`timbre-merge-128`; avisar antes de escribir en la rama/canal `testflight`.

**Cerrojo de la señal VoIP — DESPLEGADO el 04-nov con `5b2df377` (verificado moviendo `/health` de
`f7969402`):** `sendVoipSignalToUsers` (`egchat-api/index.js:7876`) sale con
`{configured:false, delivered:false, reason:'signal_disabled'}` si `process.env.VOIP_SIGNAL_ENABLED !== '1'`
(:7882), y `/api/push/voip-status` reporta `signalEnabled` (:8948). O sea: **pegar las claves APNs en Render
ya no puede abrir una llamada fantasma en los 126/127** — hace falta además el flag. Orden correcto: 129 al
grupo externo → testers instalan → `VOIP_SIGNAL_ENABLED=1`. Las 4 env vars que faltan son clics del usuario
(no hay `RENDER_API_KEY` en el entorno): `APNS_KEY_P8`, `APNS_KEY_ID=RCYN4AG5PM`, `APNS_TEAM_ID=XU6YD7ZJ2K`,
`VOIP_SIGNAL_ENABLED=1`, en `srv-d996ugok1i2s73dommg0`.

**Build 129 (04-nov 09:0x UTC):** `submit:status` → internal `READY_FOR_BETA_TESTING`, external
`READY_FOR_BETA_SUBMISSION` = procesado por Apple y **sin añadir al grupo externo**; submission
`fc7de034-7aad-4574-b5b0-5634196fc6dd`, build `90e83355`, árbol `c7671cb9`. El 128 (`bbb45b38`,
`mobile@9aef8481`) está `IN_BETA_TESTING`: es el que llevan los iPhones, sin avatar. **No hace falta otra
build desde `timbre-merge-128`**, y si alguien la lanza debe subir antes `CFBundleVersion` de
`ios/EGCHAT/Info.plist` a 130 o choca de número.

**CIERRE 2026-11-04 (mediodía), todo medido:** (a) la **prueba B quedó probada contra producción** — llamada
`timbre3-1793780944905` ofrecida a las 08:29:08 UTC con `canal=edge-voip`, y a las 08:30:50 (ya vencida) la
fila seguía `ringing/ended=false` en la base mientras `GET /api/call/:id` respondía **200
`{ended:true,status:'missed'}`**: derive-al-leer funciona sin escribir. (b) **129 está `IN_BETA_TESTING`**
desde ~13:30 UTC tras el clic del usuario; las 4 variables de Render siguen sin ponerse, así que
`apnsConfigured:false` y la señal VoIP no sale. (c) **`origin/mobile` = `3542f123`** por orden nominal, así que
la condición «no publicar OTA desde `mobile`» ya no aplica: `mobile` trae los tres fixes y el avatar, y su
plist está en **130** reservado. (d) El contrato se dio por cerrado en ambos sentidos: `notificationType` con
`call_answered`/`call_ended` basta (el `status` superior es informativo, no discriminador) y `call-uuid` sigue
viajando aunque el cliente lo ignore. (e) **Basura de prueba pendiente de borrado** — a las tres filas de
siempre se sumó `timbre3-1793780944905`; el script ya está escrito (`~/egchat-tf-logs/limpiar.js`) y el
clasificador lo bloquea hasta que el usuario escriba la orden literal
[[feedback-produccion-requiere-orden-nominal]].

**Divergencia de árboles nativos (medida, no supuesta):**
`Desktop/EGCHAT_NATIVA/egchat-mobile/ios/EGCHAT/EGChatPushKitModule.swift` es **anterior** al del worktree
que compiló el 126 (`~/egchat-tf-build/egchat-mobile`): le faltan `getCurrentVoIPToken` y la cola de eventos
del `eventSink`. No compilar desde el repo principal sin reconciliar antes.

**Basura de prueba aún en producción (3-nov noche, pendiente de orden del usuario):** usuario
`4afb526f-773f-48fa-86f6-3c0111dd8cf2` (`+240990000111`), chat `c84b90f3-…` con sus `chat_participants`,
mensaje `c44f05bd-…` y las `call_sessions` `prueba-1793730816144` / `timbre1-1793730947385` /
`timbre2-1793731011883`; los ids están en `~/egchat-tf-logs/notif-test-state.json`. Ni borrarlas ni leer
sus dependencias se puede sin que el usuario nombre la base y la operación exacta: ver
[[feedback-produccion-requiere-orden-nominal]].

**APNs: credenciales YA validadas sin montar nada en Render (2026-11-04, tarde).** Sonda directa a
`api.push.apple.com` con la `.p8` del repo (`kid RCYN4AG5PM`, `iss XU6YD7ZJ2K`, topic
`com.jallzstores.egchat`, `apns-push-type: voip`) y un **token de dispositivo falso** (64 ceros):
respuesta **`HTTP 400 BadDeviceToken`**. Leectura: Apple aceptó el JWT del team y el topic y rechazó solo
el token inventado → clave, team y bundle son correctos. **Técnica reutilizable:** un `400 BadDeviceToken`
con token falso = credenciales buenas; un `403 BadProvider` / `TopicDisallowed` = team o bundle mal. Cuesta
una línea de `http2` y no toca ningún iPhone, así que se hace antes de escribir ninguna env var.

**VENTANA DE FANTASMA CORREGIDA — el 128 NO está expuesto, solo 126 y 127.** Medido con
`git show <commit>:egchat-mobile/ios/EGCHAT/EGChatPushKitModule.swift`: `9aef8481` (el 128 repartido) **sí**
implementa el contrato (lee `status` y `notificationType`, calcula `endsCall`, hace `endRingingCall` →
`emitCall` → `completion()` → **`return` antes** de `reportIncomingCall`); `1eff4fcb` (el 127) tiene **0**
coincidencias de `notificationType`. Corrige la condición que se venía sosteniendo («no activar la señal con
testers en 128 o 129»): con 128 instalado la señal ya es segura; el riesgo real son los rezagados en 126/127,
y TestFlight **no fuerza** la actualización en el grupo externo.

**`sendVoipPushToUser` está sin cerrojo a propósito, y eso es lo que hace útil montar las claves ya.** Su
payload (`aps:{'content-available':1}`, `call-id`, `call-uuid`, `call-timeout`, `callId`, `callerName`,
`callerAvatar`, `callType`, `callerId`, `offer`) **no lleva `notificationType` ni `status`**, o sea que es la
forma que los cuatro binarios tratan bien (`reportIncomingCall`). Secuencia acordada con `7c1349ac`:
(a) las 3 claves APNs montadas ya → suena con la app cerrada en 126/127/128/129 sin exponer a nadie;
(b) `VOIP_SIGNAL_ENABLED=1` **solo** cuando el usuario confirme que los dos iPhone de prueba están en 129 o
superior — esa confirmación la da él, no se deduce.

**No hay clave de Render en este Mac, y no se va a pedir otra vez.** `rnd_` da **0 coincidencias** en
`.bash_history`, `.zsh_history`, los `.env*` del repo y la documentación del proyecto; el escaneo amplio de
dotfiles y `~/.config` queda **bloqueado por el clasificador** (`[Credential Exploration]`) aunque el usuario
autorice «busca, todo está dentro de este mac». Ruta que sí funciona y que él acepta: **que pegue las 3
variables él mismo en el dashboard**, con el valor preparado como **base64 de una sola línea** en un archivo
del escritorio (`chmod 600`, verificado por SHA-256 contra el original, sin saltos de línea finales) para que
el pegado no dependa de que Render conserve el multilínea — el código lo admite (`Buffer.from(raw,'base64')`).
Nunca volcar el `.p8` en el chat.

**`main` avanza sin avisar y los offsets que citas caducan.** El 04-nov pasó de `5b2df377` a `e2fb9983`
(encima de `bccb1cb5`, Espacio Dulce a migración) y `/health` ya reportaba el nuevo; con ello
`sendVoipPushToUser` subió a `:7828` y `sendVoipSignalToUsers` a `:7876`. Los hunks de `spaces`/`stories` que
se dieron por «desaparecidos sin commit» desde el árbol principal **aparecieron commiteados** desde otro
árbol: un WIP que se evapora de `git status` no está perdido, está en otro worktree.

**LAS 4 VARIABLES PUESTAS Y VIVAS (2026-11-04 ~14:00 local), y la entrega VoIP confirmada por log real.** El
usuario las pegó él mismo en el dashboard tras pedir «dame exactamente qué pegar y lo hago yo mismo». Medido
inmediatamente después con la cuenta de prueba: `/health` → `commit e2fb9983` (el código no cambió, solo las
vars) y `/api/push/voip-status` → `apnsConfigured:true, signalEnabled:true, apnsEnv:production,
apnsBundle:com.jallzstores.egchat, edgeFnConfigured:true`. Lo que había en Render **antes** (visto en su
captura) y que nadie había medido: ya existían `APNS_BUNDLE_ID`, `APNS_ENV`, `APNS_KEY_ID=RCYN4AG5PM`,
`APNS_PRIVATE_KEY` (PEM multilínea cuyo bloque visible empieza con un OID de curva SM2, no la P-256 de Apple) y
`APNS_TEAM_ID=**5ZG8BB38KU**`. Dos cosas de ahí: (a) `APNS_PRIVATE_KEY` **no la lee este API en absoluto** — la
ruta VoIP solo mira `APNS_KEY_P8`/`APNS_KEY_ID`/`APNS_TEAM_ID`; la consume la app vieja `server/index.js`, así
que no se borra; (b) el team id desplegado era **distinto** del de la clave (`XU6YD7ZJ2K`, el de `eas.json` y
`project.pbxproj`) y hubo que corregirlo: con el team equivocado Apple respondería `403 InvalidProviderToken`, y
la sonda propia devolvía `400 BadDeviceToken`. **Regla: antes de asumir que «faltan» las vars de un servicio,
pedir la captura del panel entero** — aquí había 8 filas y dos de ellas estaban mal.

**Cómo se lee el log de Render de una llamada (la trampa que hizo perder un turno):** la línea
`[call/offer] <callId> entregada por voip` **es** la prueba de que Apple aceptó el VoIP push, porque
`deliverIncomingCall` solo devuelve `channel:'voip'` cuando `voip.delivered === true`, y `delivered` exige un 200
de `sendApnsVoip`; sin fila de token habría salido `reason:'no_voip_token'` y el log diría `edge-voip` o
`banner`. Deducción válida sin leer la base: **el callee tenía fila `token_type='voip'` y la clave/team/token
son correctos de punta a punta**. Y por eso «no veo el apns en los logs» es falso esperado: el endpoint de
registro VoIP **no imprime nada cuando tiene éxito** (solo `console.error` en el catch) y `sendVoipPushToUser`
solo loguea en fallo. Las líneas `[Push] Registrando token tipo=apns` (que se repiten varias veces seguidas) son
del registro de notificaciones normales, otro canal distinto del de llamadas. Regla general: **la ausencia de
una línea de log no prueba la ausencia del evento**; buscar primero si ese camino imprime algo en el caso feliz.

**DEFECTO ABIERTO (zona `057ac7c1`): `TURN token error: username is required`** en los logs de la
misma llamada real. `/api/turn-token` llama al SDK de Twilio y, al rechazar el username vacío, cae al catch y
reparte el fallback `turn:openrelay.metered.ca`, un TURN público muerto. Consecuencia práctica: timbre y
señalización OK, pero el ICE se queda sin relay → el audio puede no conectar o ir en un solo sentido entre redes
distintas o con datos móviles. No es un fallo de VoIP: es otro frente.

**CORREGIDO el mismo día 04-nov, y la corrección la trajo el usuario («recuerdo que twilio ya estuvo
configurado antes» — tenía razón).** Medido en el desplegado: Twilio **sí** está montado, pero para **SMS/OTP**
(`TWILIO_ACCOUNT_SID` + `TWILIO_AUTH_TOKEN` + `TWILIO_PHONE`, ya en Render y funcionando) mientras la ruta de
TURN pide **otra pareja de credenciales** que nunca se creó: `TWILIO_API_KEY_SID` + `TWILIO_API_KEY_SECRET`. El
SDK de Twilio acepta ambas formas, así que «username is required» = faltan las vars de la *API key*, **no** la
cuenta ni el Account SID. Lo que hay que hacer, por ese orden: crear una API key en
`console.twilio.com/us1/account/manager-credentials/api-keys` (nombre `egchat-webrtc`, permiso completo o Custom
con Voice) y pegar **solo esas dos filas** en el Environment de `srv-d996ugok1i2s73dommg0`; el secret se muestra
una vez. Alternativa descartada por mí: que el código caiga al `TWILIO_AUTH_TOKEN` maestro — funciona sin crear
nada, pero reparte el token de toda la cuenta en la ruta de WebRTC. Coste real del relay: ~**$0,60/GB** con NTS
(centavos por llamada de audio; sube con vídeo) — https://www.twilio.com/en-us/stun-turn/pricing. `twilio` ya es
dependencia declarada en `egchat-api/package.json`, así que no hace falta tocar nada más.
**Regla: antes de pedirle al usuario que cree credenciales nuevas, comparar los nombres de variable que consume
cada ruta** — la misma cuenta puede estar configurada bajo otras claves y su recuerdo de «ya estaba puesto» es
evidence, no ruido.

**RETRAÍDO el descarte de la alternativa maestra — los dos caminos implementados (`d0f2a669`, `11e841ea`) y
la promesa de «TURN funcionando hoy», TAMBIÉN RETRATADA (04-nov ~16:05 UTC).** `d0f2a669` quita `openrelay` del
fallback (candidatos muertos que retrasan el ICE) y hace que `/api/turn-token` use `getTwilioIceServers()` en vez
de duplicarlo; `11e841ea` añade al helper la caída a `(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)` con
`console.warn('[turn] sin API key de NTS: …')`. Escribí entonces que «el TURN real funciona hoy sin crear
credenciales» y **`7c1349ac` lo refutó con la respuesta viva**: `GET /api/turn-token` con token válido devolvió
**exactamente las dos entradas STUN** del `FALLBACK_ICE`, sin `username`/`credential` y sin ninguna URL `turn:` —
o sea que el try lanzó y cayó al catch, igual que antes. Lo que yo había medido (`require('twilio')('AC…','token',
{accountSid:'AC…'})` construye y deja `username` en el `AC…`) prueba la **construcción del cliente, no la llamada
HTTP**: la regla es no afirmar que un camino funciona sin ver su respuesta de red. Quedan tres hipótesis abiertas
(falta `TWILIO_AUTH_TOKEN` en ESTE servicio — solo vimos la captura de las filas APNs, que se cortaba en
`JWT_SECRET`; el par maestro está y Twilio lo rechaza con 21201; o la cuenta no tiene activado el Network
Traversal Service).

**Cómo se decide sin acceso a los logs de Render (desplegado `374cd6b3`, `/health` lo confirma a las 16:10:29Z):**
`/api/push/voip-status` (Bearer de usuario) añade
`turn:{conApiKey, conMaestro, ultimo}` donde `ultimo` es el resultado del **último intento en memoria del
proceso** — `{ok:true, via:'apikey'|'maestro', servidores, conTurn}` o `{ok:false, via, codigo, http, mensaje}`
con `mensaje` redactado (sustituye los valores de `TWILIO_AUTH_TOKEN`/`API_KEY_SECRET`/`ACCOUNT_SID` por
`[secreto]`, recortado a 160) y sin guardar nunca el texto crudo. Orden obligatorio de la lectura: **primero**
`GET /api/turn-token` (es lo que rellena `ultimo`), **después** `voip-status`. Tabla: `conMaestro:false` +
`codigo:null` → falta la fila en el servicio; `codigo:"21201"`/`http:401` → credencial rechazada;
`codigo:"20404"` + «Network Traversal Service is not enabled» → hay que activar NTS; `ok:true, conTurn:true` → ya
hay relay. `ultimo` se pierde en cada arranque, así que la medida vale solo en la misma ventana.
**DECISIÓN DEL USUARIO 2026-11-04 (tarde-noche): NO PAGAR TWILIO, relay gratuito por Cloudflare.** Implementado y
desplegado en `919474a1` (`/health` lo confirma a las 16:50:45Z): `getCloudflareIceServers()` se prueba primero,
`getTwilioIceServers()` queda de respaldo, y si ambos caen se devuelven los `FALLBACK_ICE` de solo STUN. Contrato
**verificado en vivo**, no asumido: `POST https://rtc.live.cloudflare.com/v1/turn/keys/{key_id}/credentials/generate-ice-servers`
con `Authorization: Bearer {api_token}` y `{"ttl":86400}` responde `{iceServers:[…]}` **ya en la forma
`{urls, username, credential}`** que lee `useWebRTC`, así que no hay HMAC local ni hace falta el `CF_ACCOUNT_ID`.
**Nombre CANON para el usuario: `CF_TURN_KEY_SECRET`** (cerrado con `7c1349ac` el 04-nov ~17:10Z, después de que
él mismo probara `CF_TURN_KEY_API_TOKEN` y se retractara — «ya era culpa mía»). El código acepta los dos nombres
en las dos lecturas: par en **:8147** y booleano `conCloudflare` en **:9503**. La confusión de nombres costó dos
indicaciones contradictorias al usuario en la misma tarde, y un tercer ida-y-vuelta cuando `7c1349ac` le corrigió
y luego se corrigió a sí mismo. **Regla: el nombre que se le dicta al usuario se verifica contra el código del
commit desplegado y, si otra sesión ya lo fijó con él, se está a ese y no se vuelve a cambiar.**
**Trampa de lectura (sin corregir a propósito, no merece un reinicio de la API):** el guard de **:8151** lanza
`'sin CF_TURN_KEY_ID + CF_TURN_KEY_SECRET'`, así que con el alias pegado y falta la otra, el `mensaje` nombra la
variable que él no creó. Discriminador = `conCloudflare` (mira los dos nombres), nunca el `mensaje`.
**Lectura de partida, medida por `7c1349ac` a las 16:57:02Z sobre `cd7d3c08`:** `/api/turn-token` = 2 entradas STUN
sin credenciales; `turn:{conCloudflare:false, conApiKey:false, conMaestro:false, ultimo:{ok:false, via:null,
codigo:null, http:null, mensaje:'cloudflare: sin CF_TURN_KEY_ID + CF_TURN_KEY_SECRET | twilio: sin credenciales de
Twilio en el servicio'}}`. **Regla de `7c1349ac` que conviene sostener: para afirmar que un commit está sirviendo
se cita el hash de `/health`, no el de `git log`** — HEAD puede llevar delante el commit de otra zona y, si ese
deploy fallara, el hash mío estaría en `main` sin estar al servicio. **Trampa de la forma del error:** `rtc.live` no usa el
envoltorio `errors:[{message}]` del API normal de Cloudflare — sonda con key-id falso devolvió **404
`{"error":"cannot find specified key"}`** (cadena), y por eso el parseo acepta ambas formas. El fallo acumulado de
los proveedores se lee en `turn.ultimo.mensaje`, ej. medido ejecutando el código real del archivo:
`cloudflare: Cloudflare 404: cannot find specified key | twilio: sin credenciales de Twilio en el servicio`.
**Consecuencia no resuelta y es decisión de él:** sin Twilio no hay canal de SMS para +240/+237, así que la
recuperación de contraseña queda en 503 honesto (el engaño lo cerró `0551d969`) — la tabla de 3 variables
`TWILIO_*` que se le preparó esa tarde **queda anulada**. Verificado en los docs leídos: el servicio es gratis
junto al SFU y $0,05/GB en uso suelto; **sí exige método de pago** para crear la clave (resuelto en el clic del
usuario, no en la doc: «sin pagar nada no me deja tampoco»). **NO EXISTE relay TURN gratuito sin método de pago (medido 2026-11-04 ~17:15Z desde este Mac).** El usuario
respondió «sin pagar nada no me deja tampoco» a Cloudflare (pide tarjeta aunque las primeras 1.000 GB/mes no se
cobren). Sonda propia: `openrelay.metered.ca:80/udp` **sin respuesta** y `:443/tcp` y `:80/tcp` en **timeout** →
el relay público que quitó `d0f2a669` está **muerto de verdad**, ya no es una afirmación del otro agente.
`stun.l.google.com:19302/udp` sí responde (Binding Success, tid coincidente, 32 bytes) y
`turn.cloudflare.com:443/tcp` conecta en 115 ms. **Precisión aceptada con `057ac7c1`: eso prueba alcanzabilidad
del host, NO que el servicio sea usable** — sin key no hay `iceServers` con credenciales y
`getCloudflareIceServers()` lanza antes de tocar la red (`if (!CF_TURN_KEY_ID || !CF_TURN_KEY_TOKEN) throw`,
**:8151**). Frase permitida: «el camino puede activarse sin tocar código si un día pone la tarjeta»; prohibida:
«el relay de Cloudflare funcionaría».
Coturn autoalojado tampoco es gratis: los free tier de Oracle/Google/AWS exigen tarjeta, y Hetzner cuesta.
**Consecuencia operativa:** quedarse con `FALLBACK_ICE` de solo STUN es la decisión por defecto, no un fallo —
funciona en la misma WiFi y en la mayoría de pares gracias al hole punching; lo que hay que medir es si hace
falta, no buscar otro proveedor. Ojo con la sonda STUN escrita a mano: el Binding Success Response es
**0x0011**, no 0x0111 (0x0111 es el Error Response) — el primer intento etiquetó de «no es Binding» una respuesta
válida de Google.

**Regla: antes de reimplementar un proveedor externo, sondear el endpoint real con credenciales falsas** —
sale el estado HTTP y la forma exacta del error, y eso cambia el código (aquí, el parseo).

**CIERRE DEL FRENTE TURN (04-nov ~17:10Z, medido por `7c1349ac`): Cloudflare queda APARCADO por decisión del
usuario, no como trabajo pendiente** — «sin pagar nada no me deja tampoco»: el panel no permite crear la TURN key
sin método de pago. Su sonda sin credenciales desde el Mac: `openrelay.metered.ca:80/udp` sin respuesta y
`:443/tcp` + `:80/tcp` en timeout → **el relay público está muerto de verdad; no volver a meterlo en
`FALLBACK_ICE`** (`d0f2a669` acertó al sacarlo). `stun.l.google.com:19302/udp` responde. `turn.cloudflare.com:443/tcp`
conecta en 115 ms — **y eso solo prueba alcanzabilidad del host, no que el servicio sea usable**: sin key no hay
`iceServers` con credenciales y el código no se ejecuta. Si algún día pone la tarjeta, el relay arranca sin tocar
código (vars leídas, alias resuelto, `919474a1`+`3ed4f0e9` en producción).
**Estado normal hoy = `FALLBACK_ICE` de solo STUN, y es aceptado**: no es un defecto que arreglar buscando
proveedor, hay que medir si hace falta. **Prueba decisiva pedida por `7c1349ac`: un iPhone en WiFi y otro en
datos móviles.** Da audio → TURN innecesario para el parque actual y se cierra sin gastar. No da audio → la única
salida real es Cloudflare con tarjeta (1.000 GB/mes gratis) porque coturn autoalojado también exige tarjeta en los
free tier de Oracle/Google/AWS. **Nadie toca la zona de TURN hasta que ese resultado llegue.**
Regla: **antes de presentar un proveedor como «la vía gratis», verificar si su panel exige medio de pago** — aquí
el coste oculto apareció en el clic de crear la clave, no en la tarifa. Ver
[[feedback-verificar-comandos-y-credenciales]].

**Si se opta por DEGRADAR en vez de pagar relay, el servidor ya está listo (medido en `cd7d3c08`, 04-nov
~17:20Z):** `DELETE /api/call/:callId` toma `req.query.reason || 'normal'` (**:8731**) y lo pasa literal a la RPC y
a `notifyCallPeer` (**:8746**), así que el peer recibe `call_ended` con el motivo que el cliente mande. La RPC ya
declara `ice_failed` de primera clase — `v_final_status := CASE WHEN p_reason='ice_failed' THEN 'failed' WHEN
p_reason='missed' THEN 'missed' ELSE 'ended' END` (**:9097**) → `status='failed'` + `end_reason='ice_failed'` sin
migración. **Trampa:** `sendVoipSignalToUsers` (**:8452**) colapsa el reason del push a `'ended'` salvo
`rejected`/`cancelled`/`missed`, o sea que `ice_failed` **no viaja por APNs**, solo por SSE. Un aviso visible con la
app cerrada exige o añadir `ice_failed` a esa lista de tres (cambio de una línea en zona `057ac7c1`, con aviso) o
derivarlo del evento. Frase permitida sobre Cloudflare: «se activaría sin tocar código **si** un día pone tarjeta»
— la conectividad TCP del host solo prueba alcanzabilidad, el guard de **:8151** lanza antes de tocar la red.
**Verificado por `057ac7c1` en los dos worktrees de cliente: el `?reason=ice_failed` YA se manda** —
`src/call/CallManager.ts:638` (`_commState==='failed' → 'ice_failed'`) y `:650` guardan el chip con
`status:'failed'`, presente tanto en `~/egchat-tf-build/egchat-mobile` (rama `timbre-merge-128`, punta `75734b37`)
como en `~/egchat-mobile-work/egchat-mobile` (`mobile@3542f123`). **El repo principal
`Desktop/EGCHAT_NATIVA/egchat-mobile` NO lo tiene** (0 coincidencias en `src/`) — otra divergencia del árbol
principal frente a los worktrees que compilan, en la misma familia que la del `EGChatPushKitModule.swift`. Por
tanto la opción «degradar» queda **solo en un texto en pantalla** (JS, cabe en la OTA retenida): cero migración,
cero proveedor, cero trabajo de servidor. Y matiz estructural: el `reason` solo lo escribe quien tiene JS vivo,
así que un fallo de ICE en el lado con la app cerrada nunca llegará a la base como `ice_failed` — arreglar la
payload de APNs no arregla el origen.

**Números de Cloudflare que sostienen la decisión (verificados en su doc y FAQ el 2026-11-04):** free tier de
**1.000 GB/mes** y **$0,05/GB** después, y el free tier aplica también en uso suelto (sin SFU) — con audio a
~40 kbps son **~0,3 MB/minuto**, o sea que los dos iPhones de prueba no consumen el franco. La clave no caduca
y hay hasta 1,000 por cuenta; la **credencial** sí, con tope de 48 h (por eso `ttl:86400` es válido). El panel
es **Realtime → TURN Keys → Create** (en cuentas antiguas la sección se llama *Calls*; enlace directo que da
su propia doc: `https://dash.cloudflare.com/?to=/:account/calls`) y **el token se muestra una sola vez** — el
`GET .../calls/turn_keys` posterior solo devuelve `created/modified/name/uid`, sin secreto, así que no se puede
recuperar. La respuesta buena trae ~7 entradas (`turn.cloudflare.com` en puertos 3478/443/80/5349). No hace
falta `CF_ACCOUNT_ID` en el servicio: solo servía para crear la clave por API y eso se hace del panel.

**OTP sin proveedor — veredicto dado al usuario el 2026-11-04, pendiente de su OK:** no pagar SMS; dejar el 503
honesto y **migrar la recuperación a código por email** (gratis, llega a cualquier país). Si él dice que sí, es
**zona de `057ac7c1`** (rutas de auth de `index.js`) y se pide como tarea separada, no mezclada con llamadas.


**Regla: un estado de configuración que solo vive en el entorno del servicio se diagnostica exponiendo booleanos
por la propia API, no pidiéndole al usuario que pesque en el dashboard ni en los logs.** Ver
[[render-api-env-vars]].

**CASO 1 RESUELTO (04-nov ~16:11Z, medido por `7c1349ac` con el diagnóstico de `374cd6b3`):**
`turn:{conApiKey:false, conMaestro:false, ultimo:{ok:false, codigo:null, http:null, mensaje:'Twilio credentials
not configured'}}`. Las dos caídas falsas + `codigo:null` = **`egchat-api-xlxj` no tiene NINGUNA variable de
Twilio**, ni el Account SID. Consecuencia que nadie había medido y que arrastraba un defecto de seguridad: el SMS
de recuperación **nunca se envió** por este servicio y `POST /api/auth/send-verification` respondía
`{sent:true}` mientras imprimía **el código de 6 dígitos en claro** en los logs de Render
(`[RESET] Código para <phone>: <code>`) — el código es la única credencial con la que se cambia la contraseña.
Corregido en `0551d969` (desplegado y probado en vivo: el POST con el teléfono de la cuenta de prueba devuelve
**503 `{sent:false}`** y no escribe nada): 503 sin canal, 502 si Twilio lo rechaza, entrada de `resetCodes`
borrada en ambos casos y el código **ya no se imprime nunca**. Orden correcto para el usuario: pegar **las tres de
una vez** (`TWILIO_ACCOUNT_SID` + `TWILIO_AUTH_TOKEN` + `TWILIO_PHONE`) porque con dos no hay remitente y la app
ahora muestra el error; con las tres arranca también el TURN por la caída maestra de `11e841ea`. La API key de NTS
queda después, como limpieza de privilegios. **Regla: un booleano `{sent:true}` que no depende de que el envío
haya ocurrido es una mentira de API; y si encima el secreto se va al log, el defecto es de autenticación, no de
detalle.** Ver [[feedback-verificar-comandos-y-credenciales]].



**Consecuencia ya activa del cerrojo abierto:** `VOIP_SIGNAL_ENABLED=1` aplica a **todas** las cuentas, no solo
a las del usuario. Cualquier tester que siga en 126/127 recibirá la señal de fin y verá una llamada fantasma
cuando la otra parte cuelgue; TestFlight no fuerza la actualización en el grupo externo, así que hay que avisar
desde ASC.

**Lo que quedaba abierto al cierre del 2026-11-04:** (a) **el único paso pendiente del relay son los dos clics del
usuario** — pegar `CF_TURN_KEY_ID` + `CF_TURN_KEY_SECRET` en el Environment de xlxj; no hace falta otro deploy ni
repetir ningún campo (el alias lo sostiene el código). La lectura buena esperada es `conCloudflare:true` con
`ultimo:{ok:true, via:'cloudflare', conTurn:true}` y las ~7 entradas `turn.cloudflare.com`; `7c1349ac` mide
`/api/turn-token` → `voip-status` y pasa el bloque `turn` literal. (b) El **OTP por email** espera su OK; si lo da,
es tarea separada en las rutas de auth de mi zona y `7c1349ac` no toca auth. (c) Las dos pruebas en pantalla con el
129 (avatar/iniciales en el banner y timbre que se corta al contestar / a los ~90 s con la app **cerrada** en el
receptor). En mi zona queda
commiteado pero **sin publicar** el cambio que hace que Ajustes → Acerca muestre la build real del binario
(`nativeBuildVersion`) en vez del número del manifiesto OTA: no publicar OTA a mitad de prueba del usuario,
porque sustituye el grupo vivo.

**Why:** el usuario preguntó si el 129 ya es funcional del todo y pidió «ponlas todas en Render». La respuesta
real es que el 129 trae todo el código (avatar + contract + timbre) pero las llamadas con la app cerrada no
suenan hasta que existan las claves APNs, y el cruce de timbre hasta que el flag esté y los teléfonos
actualizados.
**How to apply:** las tres condiciones del párrafo de arriba **ya se dieron las dos primeras** (2026-11-04):
`apnsConfigured:true` y `signalEnabled:true` en producción; la tercera (token VoIP por dispositivo) se comprueba
**por el log de la llamada**, no por la base: `entregada por voip` = token presente y Apple conforme. Lo único
que queda sin verificar en pantalla es el comportamiento del teléfono (suena con app cerrada, se corta al
contestar). Verificar credenciales con la sonda de `BadDeviceToken` en lugar de deducirlas; no volver a dar la
lista de API keys de Render como requisito si ya se comprobó que no existen en el Mac. Ver
[[render-api-env-vars]], [[sesiones-simultaneas-mismo-worktree]], [[notif-foto-ios-cadena-real]].
