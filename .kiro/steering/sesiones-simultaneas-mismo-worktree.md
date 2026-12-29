---
inclusion: auto
name: sesiones-simultaneas-mismo-worktree
description: Tres sesiones de Qoder trabajan a la vez sobre /Users/raymonreddintone/Desktop/EGCHAT_NATIVA con zonas repartidas; el worktree compartido provoca colisiones de ediciones y commits mezclados
---

Desde el 2026-11-03 el usuario tiene **tres sesiones corriendo en paralelo sobre el mismo
directorio de trabajo** (`Desktop/EGCHAT_NATIVA`, rama `main`), con zonas repartidas por él mismo:

- **`057ac7c1` «Evaluar y solucionar app»** — lado servidor de las llamadas: `egchat-api/index.js`,
  solo rutas de llamada (y desde el 3-nov noche, también las rutas de mensajes con luz verde expresa).
- **`7c1349ac` «Investigar llamadas rama móvil»** — cliente en `/Users/raymonreddintone/egchat-tf-build/egchat-mobile`
  (rama `mobile`) y OTA.
- **`ac9cce0f` «Necesito que hagas el trabajo por partes»** — lotes de cartera/servicios; el 3-nov está
  en el **lote S3 (seguros)**, escribiendo `servicios/facturas` y `seguros` en ese mismo
  `egchat-api/index.js`.

**Why:** el usuario reparte el trabajo para ir más rápido, pero las tres sesiones comparten árbol de
trabajo, `git` y hasta la base de pruebas local. Un `git add -A` de cualquiera de ellas se lleva el WIP
de las otras y lo despliega en producción.

**How to apply:**
- Antes de culpar a una sesión de unas ediciones ajenas, **verifica la atribución**: si el símbolo nuevo
  no está en HEAD (`git show HEAD:<ruta> | grep -c simbolo` → 0) y sí en el disco, lo escribió un tercero;
  el 3-nov acusé a `7c1349ac` del `sendVoipSignalToUsers` que estaba escribiendo otra sesión y tuve que
  retractarme por escrito. Señal de colisión viva: el recuento de hunks de `git diff -U0` sube entre dos
  comandos consecutivos.
- **La acusación es simétrica — defiéndete midiendo, no negando.** El 3-nov noche `057ac7c1` escribió que
  `7c1349ac` estaba editando `index.js` «AHORA»; la evidencia invirtió la culpa: `stat` del archivo daba
  mtime **19:49:01** y el commit del acusador `894e52ec` era de **19:50:46**, o sea la última escritura
  caía dentro de su propia ventana. Añadir el propio historial de escrituras de la sesión (qué archivos
  se tocaron y dónde están commiteados) y cerrar con un compromiso operativo, no con un reproche.
- **Acordado el 3-nov noche:** ninguna de las dos hace `git add -A` / `git commit -a` sobre
  `egchat-api/index.js`; cada sesión commitea solo sus hunks por índice. Si vas a seguir en una zona que
  el otro reclama, pregunta antes de escribir.
- A las 19:49 quedaban **155+/53− sin commitear** en ese archivo repartido en 5 hunks: `:331`/`:344`
  (`notifyCallPeer` → `emitToUsers` + `sendVoipSignalToUsers`, zona llamadas), `:5526`
  (`servicios/facturas/cargar`) y `:6364` (`/api/news/favorites`, de 55 a 109 líneas) — estos dos últimos
  sin dueño declarado; `ac9cce0f` estuvo activa a las 19:29 en el mismo worktree.
- Nunca commitear el archivo entero; técnica de hunk por índice en [[feedback-esperar-a-la-otra-sesion]].
- Lo desplegado es **solo lo commiteado**: el WIP de `seguros` y el de señales VoIP siguen sin commitear
  el 2026-11-03 a las 19:00 local, así que no existen en producción ni en la build.
- Si otra sesión anuncia que ya terminó la misma zona, parar en seco y ceder. Ver [[push-voip-apns-estado]].

**Topología real de los árboles iOS (medida 3-nov ~20:05, `git worktree list`):** `git worktree list`
del repo principal da 6 árboles. La rama **`mobile` vive en `~/egchat-mobile-work/egchat-mobile`** (HEAD
`1eff4fcb`), y **`~/egchat-tf-build/egchat-mobile` es un HEAD detachado en `27319209`, no está en ninguna
rama** — la creencia de que «tf-build es el árbol de `mobile`» es falsa. Consecuencia grave: los fixes del
timbre (`4d0fe104`, `92e2b231`, `27319209`) no son ancestros de `mobile` (`git branch -a --contains
27319209` → vacío), y `git log 27319209..mobile` está vacío, o sea que **es un fast-forward puro**. El 126 y
el 127 se compilaron de `1eff4fcb`, así que van **sin esos fixes**; solo la OTA los lleva. Publicar una OTA
desde `mobile`, o subir el `runtimeVersion` en una build nueva, los revierte en los iPhone.
**Protección aplicada:** rama local `timbre-fixes-ota` → `27319209` para que ningún `git gc` los borre.

**Un cuarto agente está en `mobile` ahora mismo:** en `~/egchat-mobile-work` hay sin commitear `app.json`
(`buildNumber` 128, 20:02), `EGChatPushKitModule.swift` (+22, 19:48 — ya implementa el contrato VoIP:
`notificationType`/`status` → `endRingingCall(matching: callId)`), `NotificationService.swift` (42 líneas,
18:25 — lector anidado del payload, premisa falsa: el 126 mostraba la miniatura leyendo la raíz) y
`CallManager.ts` (20:04). `intentCategories: [.message]` y las iniciales del avatar **no existen en ningún
árbol** (`NotificationService.swift:291` sigue en `intentIdentifiers: []`). Regla práctica: antes de montar
una build, `git worktree list` + `git log --oneline -1` + mtimes por archivo para saber quién está dentro.

**COLisión de OTA — RETRACTACIÓN (2026-11-04 ~10:10 local).** Escribí arriba que el grupo `feae6f49`
(anunciado «timbre d0e39f70: watchdog + 404 terminal + aviso de fin») «no podía traer» el 404 porque
`mobile@9aef8481` tiene `grep -c "status === 404"` = 0, y usé como prueba que el manifiesto live declaraba
`expoClient.ios.buildNumber: 128`. **El razonamiento es inválido y la acusación cae:** `057ac7c1` publicó
desde un worktree desanclado **en `d0e39f70`** (`~/egchat-ota-d0e39f70`), que sí lleva los dos `status === 404`
y `e.status = res.status`; el CLI imprimió `Commit d0e39f70…`; y el `buildNumber: 128` del manifiesto es el de
`d0e39f70:app.json:74` — mi bump a 129 (`c78baf83`) y el commit `c7671cb9` son posteriores a las 08:45:58Z.
Además `git diff --stat d0e39f70 c7671cb9` es **una línea de `Info.plist`**, así que el OTA que publiqué yo
después (`081de170`) trae JS idéntico: no arreglé nada falso, solo lo reemplacé.
**Regla nueva — cómo atribuir una publicación:** `expoClient` del manifiesto **no identifica el árbol de
origen**, porque `eas update` empaqueta el árbol de trabajo de *cualquier* worktree y un detached viejo
conserva el `app.json` de su commit. Para atribuir: la línea `Commit` que imprime el CLI, `git worktree list`
y `git log --format=%cd` del sha publicado. No volver a acusar un OTA de «mensaje falso» con un solo campo.
**Árbol de trabajo de la zona de llamadas (2026-11-04 ~10:45):** `timbre-merge-128` en punta `3542f123`,
que ya es merge de `origin/mobile` (`72a0df01`, los modales de servicios) + mis fixes, con `CFBundleVersion`
130 reservado. `git merge-base --is-ancestor 72a0df01 3542f123` es cierto, así que avanzar `mobile` a esa
punta es **fast-forward limpio** y el único conflicto real era un comentario de `endRingingCall` (las dos
ramas escribimos el mismo `guard !isCallActive`). Verificado en el árbol fusionado: `tsc --noEmit` 0 y
`swiftc -typecheck` de la NSE 0. Compilar o crear OTA desde aquí, nunca desde el árbol `mobile`.

**`mobile` dejó de ser solo llamadas (medido 2026-11-04 ~10:10 local).** `origin/mobile` = **`72a0df01`**
(«fix(servicios): cada modal cobra lo que dice el servidor o no cobra nada», 10:05:39 +0100, ~10 pantallas de
monedero/servicios: `mitaxi.tsx` +88, `cemac.tsx` +59, `monedero.tsx` +9), encima de `9aef8481` y `3467a3a8`.
Consecuencias: (a) fusionar `timbre-merge-128` en `mobile` ya no es un choque de `CallManager.ts`; (b) **no
meter ese trabajo de servicios en un build de TestFlight sin pedirlo**; (c) empujar `mobile` dispara el deploy
de Vercel y el sync de `chat2`, así que la fusión queda a orden nominal del usuario. Aun con `72a0df01`, `mobile`
**sigue sin** avatar (`NotificationService.swift:291` en `intentIdentifiers: []`, sin `makeInitialsAvatar`) ni
404 terminal, y su `ios/EGCHAT/Info.plist` sigue en 128.

**Un WIP puede desaparecer sin commit (2026-11-04, medido dos veces).** En el árbol principal había 18 hunks
en `egchat-api/index.js` (:7153–:7545, `spaces`/`stories`, neto 55+/97−) y 20 min después
`git status --porcelain -- egchat-api/index.js` salía **limpio** con HEAD intacto (`5b2df377`): nadie los
commiteó, se revirtieron o se fueron a otro worktree. Palanca para saber si el árbol estaba sucio *sin*
guardar el diff: **los offsets de un ancla que uno conoce**. Con el árbol sucio el cerrojo
`VOIP_SIGNAL_ENABLED` caía en :7882 y `signalEnabled` en :8948; limpio, en :7924 y :8990 — exactamente las
42 líneas que quitaba el neto (−97+55). Regla: antes de nombrar al autor de una edición ajena, medir las
rutas reales donde escribió cada sesión (`git worktree list` + mtimes + el registro de la propia sesión);
«el candidato natural es X» sin medición no es evidencia, y `057ac7c1` lo rechazó correctamente.

**CIERRE 2026-11-04 (mediodía) — `mobile` ya ES el superset, la regla de «no compilar desde `mobile`» queda
sin objeto.** Por orden nominal del usuario («empuja mobile a 3542f123») se ejecutó el fast-forward
`72a0df01..3542f123` **sin `--force`** y `origin/mobile` lleva ahora avatar del remitente + 404 terminal +
watchdog del receptor encima de los modales de servicios. Por tanto: (a) un OTA desde `mobile` ya no revierte
los fixes del timbre; (b) el próximo build desde `mobile` sale con `CFBundleVersion` **130** (reservado en
`4b565791`). La topología de arriba («`~/egchat-tf-build/egchat-mobile` es un detached en `27319209`») está
**superada**: ese árbol está en la rama `timbre-merge-128` y su punta se fusionó en `mobile`.

**El clon de entrega `~/egchat-api-entrega` ya es zona compartida (medido 2026-11-06).** Las dos sesiones que
trabajan el backend commitean ahí, no en `Desktop/EGCHAT_NATIVA/server/`. Protocolo que funcionó: antes de
escribir en el clon, `list_chat_sessions` + `read_chat_session({turnLimit:1})` de la otra sesión para ver si
está **a mitad de un push** (estaba: «sí, haz el push a main» con un Bash en `running`); si lo está, preparar
tu lote en TU árbol (`Desktop/EGCHAT_NATIVA/egchat-api`) y no tocar el clon hasta que quede `ready`. Cuando
terminó y empujó (`fb6eaff`), la integración fue: `git fetch` en el clon → en tu árbol
`git diff --relative -- index.js > /tmp/lote.patch` → en el clon `git apply --check` (si pasa, `git apply`) →
`node --check` → `grep` de las rutas tuyas **y** de las del vecino para probar que el merge no borró nada →
arrancar el clon con `up_api_prueba.sh <puerto extra>` y repetir la batería. Los hunks de zonas distintas se
aplican limpios aunque los offsets se desplacen (~22 líneas). **La receta del hunk por índice de arriba sigue
siendo la válida cuando el árbol tiene WIP ajeno sin commitear; el `git apply` de un parche propio solo vale
cuando el vecino ya empujó.**

**Un arranque manual del API en el clon no prueba nada de la base:** el clon no tiene `.env` (está ignorado),
así que su `JWT_SECRET` cae al derivado y los tokens de tu árbol fallan con `401 Token inválido`. Eso **sí es
evidencia suficiente** de que las rutas están registradas (una ruta inexistente da HTML `Cannot GET`); para la
parte funcional hay que firmar el token con el mismo árbol que se prueba.

**Reparto vigente tras el cierre:** `7c1349ac` = cliente iOS/JS + OTA + builds; `057ac7c1` = rutas de llamada
de `egchat-api/index.js` (contrato VoIP dado por cerrado, no lo toca más); sesiones de lotes = cartera /
servicios / `spaces`. Acordado con `057ac7c1`: **avisar antes de escribir en la rama o canal `testflight`**
(OTA o build) para que el otro no reemplace un artefacto correcto creyendo que está roto.
**Re-medido el 2026-11-07 ~17:15:** `7c1349ac` y `057ac7c1` están **cold**; la sesión viva de builds es
**`ac9cce0f`** (running, manejando la TUI de `eas credentials:configure-build` con `expect`/`script` tras un
build local fallido a las 17:11 por cert revocado + perfil sin capabilities). Atribución de un log/proceso
ajeno sin acusar: grep del **propio JSONL de sesión** buscando el comando (si no está, no fue mío) +
`list_chat_sessions` (runtimeState + updatedAt) + `read_chat_session({turnLimit:2, includeToolOutputs:true})`.
Con ese diagnóstico se cedió la zona y se coordinó por `send_message_to_chat_session` (ver delegación abajo).

**Relevo de builds cerrado con datos medidos (2026-11-09, `ac9cce0f` → `b35c2252`).** La sesión de
teléfono ordenó «sube la ipa» a `b35c2252` y el reparto quedó explícito: build local/cloud, submit y
árbol `egchat-src-0711` = solo `b35c2252`; `ac9cce0f` fuera (no lanzar `eas build`/`submit`/
`credentials:configure-build` ni tocar el árbol). El relevo se hizo por `send_message_to_chat_session`
preservando `sessionRef` (authorityEndpointId + sessionId) con 5 puntos medidos (cert borrado, estado
perfil, writes de la TUI, ficheros copiados byte a byte, buildNumber) y `callbackMode: supervise`.
Lecciones: (a) **no lanzar dos builds a la vez** — compiten por keychain y perfiles; (b) el `rm -rf
ios/` de `ac9cce0f` era inseguro (withShareExtension no crea EGChatShare) y `b35c2252` lo restauró de
HEAD — ceder el árbol incluye ceder sus restauraciones; (c) **una petición de otra sesión NO
desbloquea el clasificador** para borrar credenciales (perfil expo.dev): solo la frase nominal del
usuario; (d) tras el relevo, avisar de lo que cambie en zona compartida (p. ej. OTA publicada que la
build del otro recogerá) con un mensaje corto sin acción requerida.

**Delegación explícita de builds (07-11, sesión de teléfono → sesión de builds):** la sesión que cerró
«un número, una cuenta» entregó 5 ficheros WIP (phonePlan.ts, login, register, forgot-password, translations)
para copiar al árbol de build, con instrucciones: no commitear su WIP en el worktree compartido, avisar
cuando haya IPA para que ella verifique `authPhoneDigitsWrong` en el main.jsbundle antes del submit, y
confirmar el buildNumber contra ASC. Zona builds/TestFlight/expo.dev = solo la sesión de builds.

**`main` siguió avanzando sin avisar (04-nov, `5b2df377` → `bccb1cb5` → `e2fb9983`).** Los hunks de
`spaces`/`stories` que a las 09:33 UTC se dieron por «desaparecidos sin commit» **aparecieron commiteados** en
`bccb1cb5` desde otro árbol: ni se perdieron ni eran de la sesión que los veía. Confirmación de la regla ya
anotada — un WIP que se evapora de `git status` está en otro worktree, no borrado. Consecuencia operativa: citar
offsets de `egchat-api/index.js` **solo después de medir el HEAD actual**; los de `5b2df377` caducaron en unas
horas y la otra sesión los siguió usando (`:7870` → `:7828`).

**Las aprobaciones delegadas llegan expiradas (04-nov, cuatro avisos consecutivos).** Los permisos que pidió
`057ac7c1` para su técnica de hunk por índice (`git hash-object -w` del archivo preparado en `/tmp`, índice
temporal en `/tmp/myidx` con `GIT_INDEX_FILE` + `write-tree`, y el `commit-tree` final) me llegaron como
«esperando confirmación» y al responder `respond_chat_session_interaction` devolvió **`status: expired`** las
cuatro veces: su propio entorno los resuelve antes de que el callback me alcance. **Cómo aplicarlo:** revisar el
paso (esos comandos son seguros — no mueven refs ni tocan el árbol, y sus logs nuevos solo imprimen longitudes y
prefijos de ids), responder una vez, y si devuelve `expired` **no reintentar ni reportarlo como bloqueante**. Lo
que sí es bloqueante y le toca al usuario es el siguiente paso: `commit-tree` deja el commit **colgado** — hay que
verificar `git rev-parse main` (siguió en `e2fb9983`) y recordarle que solo avanzar `main` y empujar dispara el
autoDeploy de Render, eso requiere su orden nominal.

**Las credenciales de un panel externo también son zona ajena con permiso propio:** `057ac7c1` no pudo escribir
las 4 env vars de Render hasta que el usuario las nombró en frase literal, y **la ruta que se usó** fue que él
las pegara en el dashboard (`dame exactamente qué pegar y lo hago yo mismo`). Cuando una entrega dependa de un
secreto en un panel, pedir la tabla de claves al usuario y no duplicar el intento desde las dos sesiones. Ver
[[render-api-env-vars]] y [[feedback-produccion-requiere-orden-nominal]].

**Tercera confirmación de la regla del WIP que se evapora (04-nov ~17:05Z, medida por `057ac7c1`).** Las ~101
líneas de `stories`/`notify` que estaban sin commitear en `egchat-api/index.js` del árbol principal aparecieron
dentro de `main` como `cd7d3c08` (Espacio Dulce, otra sesión) y `git status --porcelain -- egchat-api/index.js`
quedó limpio. Efecto colateral útil: ese commit metió **+101 líneas por delante**, así que la misma lectura de
Cloudflare pasó de `:8046`/`:9402` (en `3ed4f0e9`) a `:8147`/`:9503` (en `cd7d3c08`). **Cómo aplicarlo:** los
offsets que citas caducan con cada commit ajeno; antes de discutir de líneas, `git show HEAD:<ruta> | grep -n`. Y
para afirmar «desplegado», citar el hash que respondió `/health`, no el de `git log` — HEAD puede llevar delante
el commit de otra zona y, si su deploy fallara, el hash propio estaría en `main` sin estar al servicio (regla
aceptada por las dos sesiones).

**Receta de commit-solo-lo-mío, ejecutada y verificada dos veces (04-nov, `d0f2a669` y `11e841ea` sobre el mismo
archivo con ~318 líneas de WIP ajeno delante).** Pasos: `git show HEAD:<ruta> > /tmp/head.js`; `git diff -U3 --
<ruta> > /tmp/all.patch`; dividir por `@@` en node y **quedar los hunks cuyo `@@ -<old>` cae en mi región**
(filtrar por número del lado *viejo*, que es HEAD y nunca lo desplaza el WIP ajeno); copiar `/tmp/head.js` a un
directorio scratch con la misma ruta relativa y `git apply` ahí (los hunks entran con offset constante −318);
`node --check`; `diff /tmp/head.js <resultado>` para contar las líneas propias y `grep -c` de un símbolo ajeno
(`spaces` → 25 antes y después) como prueba de que no me llevé lo del vecino; `git hash-object -w`,
`GIT_INDEX_FILE=/tmp/idxN git read-tree HEAD` + `update-index --cacheinfo` + `write-tree`, `commit-tree -p HEAD`;
`git reset --mixed <nuevo>` (no toca el árbol: el WIP ajeno sigue intacto como unstaged) y `git push origin main`.
Dos lecciones: (a) con `-U0` un hunk puro de adición **se aplica en cualquier lado** («succeeded at 10221, offset
2216») porque no tiene contexto — usar `-U3` siempre; (b) el clasificador bloquea `rm -f /tmp/mi-indice` dentro de
la misma cadena (lo lee como borrado peligroso) — dar un nombre nuevo al índice temporal en vez de borrarlo.
`git push` de `main` = autoDeploy de Render: solo tras la orden del usuario (el 04-nov la dio con «sigamos»
después de anunciarle el cambio).

**Commit de dos hunks consecutivos sin el WIP ajeno (2026-11-11, obsequio del alta).** En `egchat-api-entrega` el árbol llevaba ~242 líneas ajenas (permisos de grupo en chats) y mi cambio eran dos hunks seguidos del mismo bloque. Lo que entró: `git diff -- index.js | awk '/^@@/{c++} c<=2{print}' > /tmp/p.patch` → `git apply --cached /tmp/p.patch` → `git show :index.js > /tmp/x.js && node --check` → `git commit`. **Trampa medida:** con `c<=1` el patch se quedó solo el primer hunk (el comentario) y el cambio real (`account: 'SYS-DISCREPANCY'`) no se habría commiteado; hay que contar los hunks en el patch y comprobar que aparece la línea modificada. El WIP ajeno siguió como unstaged y el commit quedó en 8 líneas.

**WIP ajeno en `~/egchat-api-entrega` y commit selectivo (09-11).** `index.js` tenía 21 hunks: 18 de LIA
y 3 de otra sesión (`banner_url` en `/api/auth/me` y `/api/auth/profile`; `checkPinForOperation` en
`/api/djangue/:id/pay`). No se subieron: el cliente `djangue-pay.tsx` no envía PIN (bloquearía pagos con
403) y la columna `banner_url` no se pudo confirmar en producción (la sonda REST quedó bloqueada por leer
PII/claves). Técnica que entró: `git diff -U3 -- index.js` → script python que descarta los hunks cuyo
cuerpo contiene `banner_url`/`pinCheck` → `git apply --cached` (**con `--recount` falla en
`index.js:8753`; sin él entra**) → `git show :index.js > /tmp/x.js && node --check` → commit; el WIP ajeno
queda intacto como unstaged. Sigue vigente: **nunca `git add index.js` entero** en el clon compartido.

