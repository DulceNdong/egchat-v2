---
inclusion: auto
name: notif-foto-ios-cadena-real
description: Cómo llega realmente la foto a una notificación de iOS en EGCHAT y qué mitos se descartaron (mutableContent, entitlements de la NSE)
---

Cadena verificada el 2026-11-03, de punta a punta:

- El API (`egchat-api/index.js`) manda en el payload de mensaje `imageUrl` (solo si `msgType === 'image'`), `senderAvatar`, `senderName`, `messageType`, `chatId` y `icon`, y los mete en el campo **`data`** del mensaje de Expo Push. `video` nunca lleva `imageUrl`, aunque la extensión lo acepte.
- `mutableContent: true` como campo de **nivel superior** del mensaje REST de Expo **sí es válido** y se traduce a `aps["mutable-content"] = 1`. La afirmación que circuló (sesión Kiro) de que «Expo Push Service no soporta mutableContent» y que había que montar APNs propio **es falsa**. El `'mutable-content': 1` que va dentro de `data` no sirve para nada: cae en el diccionario `data`, no en `aps`.
- Expo vuelca el contenido de `data` en la raíz de `userInfo`, y además lo conserva anidado: el cliente JS lee `data.imageUrl` y la extensión lee `userInfo["imageUrl"]` — las dos cosas son ciertas, no hay contradicción.
- La Notification Service Extension **se firma sin entitlements y está bien así**: para adjuntar la foto solo necesita correr (gracias a mutable-content) y devolver un `UNNotificationAttachment` descargado en su propio directorio temporal. La capacidad *Communication Notifications* vive en la app contenedora (`ios/EGCHAT/EGCHAT.entitlements`), y exigirsela a la extensión bloqueaba el build (ver [[build-testflight-bloqueada-credenciales]]). Tampoco necesita el App Group: el código de la extensión no toca el contenedor compartido ni fija sonido propio.
- El defecto real por el que no salía la foto era de claves: la extensión leía `content.userInfo["messageImageUrl"]`, **una clave que el servidor nunca envía** (0 coincidencias en todo el API). Ojo con `??` en Swift: los saltos solo se producen ante `nil`, y el servidor manda cadenas vacías, de ahí el helper `nonEmpty`.

**Estado a 2026-11-03 (noche), verificado sin depender del dispositivo:** el servidor está limpio —
el `file_url` de un mensaje de foto es una URL pública de `chat-files` que responde **HTTP 200 sin
autenticación** (igual que los avatares en `avatars`), y `sendPushToUser` pone `mutableContent: true`
en el nivel superior más `data.imageUrl`. Antes de culpar al binario, comprobar el **tipo del mensaje
probado**: la extensión solo adjunta miniatura cuando `messageType` es `image` o `video`, así que un
texto nunca lleva foto (solo el avatar, vía Communication Notification). El chat de prueba
`1d7c7bd1…` tenía 237 textos y su última foto era del **20-oct**, o sea: las pruebas de la tarde eran
textos y por eso «no salía la foto».

**VERIFICADO EN EL DISPOSITIVO 2026-11-03 (noche):** con la build **126** instalada, el aviso de un
mensaje `type=image` mostró **la miniatura de la foto** en el iPhone. La cadena queda cerrada — payload
correcto, `mutable-content` chegando y la NSE adjuntando el `UNNotificationAttachment`.

**Cómo reproducir un aviso sin la contraseña del tester (medido el mismo día):** el API autentica con su
propio `users.password_hash` (bcrypt) y JWT firmado con `JWT_SECRET` — **no** usa Supabase Auth. Se puede
crear un usuario efímero insertando la fila con la `SUPABASE_SERVICE_KEY` y entrar por
`POST /api/auth/login` con teléfono+contraseña. **No usar `POST /api/auth/register` contra producción**:
crea la fila en `wallets` y, si `WALLET_SANDBOX`, abona 5 000 con su asiento en el libro mayor
(`creditWallet`/`OPENING-…`), es decir mete dinero de juguete en el EGPay real.
Ojo: en PostgREST hay que escapar el `+` del teléfono (`phone=eq.%2B240…`); sin codificar filtra por
espacio, devuelve `[]` con HTTP 200 y parece «no existe».

**Avatar del remitente — cerrado el culpable del lado servidor (`894e52ec`, medido 2026-11-03
noche):** el usuario reportó «solo aparece el texto, no la foto del usuario» teniendo la miniatura
de la foto funcionando. La causa es que el payload de mensaje **nunca mandó `senderId`**: la NSE hace
`content.userInfo["senderId"] as? String ?? "unknown"`, así que TODOS los remitentes caían en el mismo
`INPerson(customIdentifier: "unknown")` y iOS no resolvía a la persona → sin avatar. Ahora el API envía
`senderId: String(senderData?.id || '')` en el `pushPayload` de `POST /api/chats/:chatId/messages`.
Quedan dos pendientes, y **ambos requieren build nueva** (la OTA no los alcanza) — hoy escritos en
`c0e7f142`, rama `timbre-merge-128`, no en `mobile`:
- La categoría se registraba con `intentIdentifiers: []` **y solo dentro de la NSE**; hay que registrarla
  también en la app contenedora y con el identificador del intent (`AppDelegate.swift:50` en `c0e7f142`).
  Ver más abajo: mi primera receta (`intentCategories: [.message]`) **no compila**.
- **10 de los 18 dispositivos registrados no tienen `avatar_url`**, así que para ellos el servidor manda
  `senderAvatar: ''` y no hay foto posible. El fallback de iniciales NO va en el servidor: el API no tiene
  dependencias de imagen y sintetizar un PNG con letras exigiría fuente bitmap o librería nueva; la NSE ya
  tiene `UIGraphicsImageRenderer` en `makeStyledAvatar`, ese es el sitio.

**Con qué cuentas se puede probar el avatar (medido en base el 3-nov noche):** los únicos iPhone con
tokens `expo` + `voip` + `apns` activos **y** `avatar_url` real son **REDDINGTON**, **SILVESTRE** y
**JAVIER**. Las otras 10 cuentas de las 18 registradas no tienen avatar, así que su banner sale pelado
pase lo que pase con el binario: **verificar el `avatar_url` del remitente antes de concluir** que la
prueba falló, porque con esas cuentas el test es inválido.

**Qué falta para cerrar el avatar (el binario sigue siendo la única vía):** el servidor ya envía
`senderId` (`894e52ec`, confirmado en `/health`), pero hacen falta dos cambios de la extensión — registrar
la categoría con el identificador del intent y dibujar iniciales cuando `senderAvatar` viene vacío.
Ninguno llega por OTA, y hasta ~19:10 UTC no existían en ningún árbol.

**CORRECCIÓN A LO QUE YO RECOMENDÉ (medida por `7c1349ac` con header + `swiftc -typecheck`):**
**`intentCategories:` no existe en el SDK de UserNotifications** — `UNNotificationCategory.h`
(iPhoneSimulator18.2) solo declara inicializers con `intentIdentifiers:`. El Swift que yo entregué con
`intentCategories: [.message]` **no compila**; la declaración válida es
`intentIdentifiers: ["INSendMessageIntent"]`. Y el segundo hueco, que yo no había visto: **la categoría
solo se registraba dentro de la NSE** (grep de `EGCHAT_MESSAGE` fuera de la extensión: cero). El sistema
busca el registro en la app contenedora, así que hay que registrarla también en `AppDelegate.swift`.
Ambas cosas están en `c0e7f142` (rama `timbre-merge-128`): `AppDelegate.swift:50-51` con
`UNNotificationCategory(identifier: "EGCHAT_MESSAGE", …)` y `makeInitialsAvatar` en la NSE.

**Otro error que se coló en el árbol ajeno:** `EGChatCallModule.swift` usaba
`callController.call(at:)` — `CXCallController` no tiene `call(at:)`, solo `callObserver`. Salió en el
build 128 `ERRORED` (`3467a3a8`, 19:12 UTC) y se resolvió reutilizando `isCallActive` (`9aef8481` en
`mobile` / `d0e39f70` en `timbre-merge-128`).

**La build 127 NO arregla el avatar (medido ~19:00 UTC):** `eas build:list --platform ios` →
`127 | testflight | FINISHED | 1eff4fcb | 18:33:17`, mismo commit que la 126 y terminada **antes** del
despliegue del `senderId` (~18:52 UTC). Numeración ya movida sola: `3467a3a8` puso `buildNumber: 128`.
**Trampa de número:** dos builds pueden decir 128 y ser árboles distintos — el `IN_QUEUE` de las 19:21 UTC
salió de `mobile@9aef8481`, que **no** lleva ni `c0e7f142` (avatar) ni los tres fixes del timbre, y su NSE
sigue en `intentIdentifiers: []`. Gastar TestFlight con un binario pelado es así de fácil: comprobar la
ancestria del commit del build (`git merge-base --is-ancestor <fix> <commit>`) antes de dar por bueno un
número de bundle.

**Auditoría del 128 que ya está subido (medido 3-nov ~19:35 UTC, build `bbb45b38`, commit `9aef8481`):**
SÍ lleva nativo: PushKit leyendo `notificationType`/`status` → `endRingingCall(matching:)`
(`EGChatPushKitModule.swift:83-92`), la NSE leyendo `senderId`/`senderAvatar` con el helper raíz+anidado y
`INPerson(customIdentifier: senderId)` (:229), `buildNumber 128` y `runtimeVersion 1.0.0`. NO lleva:
registro de categoría en `AppDelegate` (0 coincidencias de `UNNotificationCategory`), `intentIdentifiers`
sigue en `[]` (:291) y no existe `makeInitialsAvatar` — todo eso está en `c0e7f142`, que **no es ancestro**
de `9aef8481`. O sea el 128 instalado **seguirá sin foto del remitente**. Estado en App Store Connect
(`eas submit:status --platform ios --json`): `128 READY_FOR_BETA_SUBMISSION` (solo interno) igual que `127`;
el único `IN_BETA_TESTING` externo sigue siendo el 126.

**Colisión de número (medido 2026-11-04 08:50 UTC):** el binario Bueno ya existe — build `b0ce3afa…`,
`FINISHED` 08:30:07 UTC desde `d0e39f70` (avatar + merge + guard) — pero **no está en App Store Connect**:
`eas submit:status` solo lista el `128` de `bbb45b38` (el de `9aef8481`, sin avatar) y sigue
`READY_FOR_BETA_SUBMISSION`. Los dos miden 128 y el perfil `testflight` tiene `autoIncrement: false`, así que
subir el segundo choca contra «version 1.0.0 (128) repetida». Palancas, por orden de coste: borrar el
binario `128` malo en App Store Connect (clics del usuario) y entonces submit de `b0ce3afa`; o subir el
número a 129 en `app.json` y recompilar. Mientras tanto el único que sigue `IN_BETA_TESTING` para el grupo
externo es el **126**, que tampoco tiene avatar.

**Contradicción sin resolver entre sesiones:** la extensión de la 126 leía `imageUrl` en la **raíz** de
`userInfo` y aun así mostró la miniatura en el iPhone; el WIP de `7c1349ac` afirma que la raíz «devolvía
siempre `""`» y añade lectura anidada `userInfo["data"]`. El helper que prueba raíz y anidado es válido en
ambos casos, pero el diagnóstico no: si la raíz funcionaba, el avatar nunca falló por ahí.

**Build 129 = el primer binario con avatar (2026-11-04 ~10:00 local).** Compilada desde
`timbre-merge-128`@`c7671cb9` (build `90e83355`), y el IPA verificado antes de subirlo:
`CFBundleVersion=129`, perfil del 3-nov con `usernotifications.communication` + App Groups +
`aps-environment: production`, 2 `.appex`, y `MARK_READ_ACTION` presente en el binario de la app (prueba de
que el registro de categoría del `AppDelegate` sí compiló). Orden del número: primero subí
`expo.ios.buildNumber` a 129 (`c78baf83`) y **el IPA salió igual con 128** — con `ios/` commiteado manda el
`CFBundleVersion` de `ios/EGCHAT/Info.plist`; al subirlo a 129 (`c7671cb9`) el build ya reportó 129.
Estado en ASC (`eas submit:status --platform ios --json` → `testFlightBuilds`, bajo `ios`): **129 VALID /
READY_FOR_BETA_TESTING / `READY_FOR_BETA_SUBMISSION`** — o sea subida y procesada pero **sin grupo externo**,
que es clic del usuario en `appstoreconnect.apple.com/apps/6810877584/testflight/ios`; los 124–128 están todos
`IN_BETA_TESTING`, incluido el 128 malo (`bbb45b38`, sin avatar). La prueba en pantalla del avatar sigue
pendiente: hay que enviar un mensaje desde una de las 3 cuentas con `avatar_url` real (REDDINGTON / SILVESTRE /
JAVIER) y verificar en un iPhone con 129; con las otras 10 cuentas toca ver las **iniciales** (`makeInitialsAvatar`).

**129 DISTRIBUIDO (2026-11-04 ~13:30 UTC, tras el clic del usuario):** `submit:status` → `129 … IN_BETA_TESTING`
junto con el 128 malo (`bbb45b38`), así que **en TestFlight hay dos binarios válidos y el número manda**: antes
de diagnosticar un avatar que no sale, comprobar en Ajustes que el teléfono está en 129. El canal `testflight`
le sirve el OTA `01a1a5ca` (mismo JS que `feae6f49`). Quedan por ver en pantalla, en este orden: (1) Update ID
en Ajustes → Acerca, (2) avatar de un texto de una cuenta con `avatar_url`, (3) iniciales verdes con una sin
avatar, (4) que la **miniatura de la foto siga saliendo** — la NSE adjunta primero `message_preview` y después
el avatar con `append: true`, así que el sistema usa el primer adjunto y no debe verse afectada, y (5) corte del
timbre entre dos iPhones.

**Reserva de número (04-nov, `4b565791` en la punta de `timbre-merge-128`):** `CFBundleVersion` del plist nativo
**y** `expo.ios.buildNumber` a **130**, para que ningún rebuild desde esa rama duplique el 129. Verificado por
`057ac7c1` leyendo el commit, y el bump no toca el binario repartible (`90e83355`).

**Hunks de `spaces`/`stories` en `/Desktop/EGCHAT_NATIVA/egchat-api/index.js` NO son de `7c1349ac`** (18 hunks
entre :7153 y :7545, neto 55+/97−, todos en `ensureSpacesTable`/`seedDefaultSpaces`/`GET /api/spaces`/`posts`/
`comments`/`stories`): el árbol principal no se tocó desde esa sesión. **A 09:33 UTC del 04-nov ya no están** —
`git status --porcelain -- egchat-api/index.js` sale limpio, o sea
se revirtieron o se fueron a otro worktree. **Autoría NO medida** (`7c1349ac` propuso «la sesión de los lotes,
`ac9cce0f`» y quedó como hipótesis, no como dato). Regla: antes de achacar una edición de zona ajena, mirar las
rutas reales en las que escribió cada sesión.

**LOS DOS iPhone YA ESTÁN EN 129 (confirmado por el usuario el 2026-11-04 ~13:50 local, frase «si ambos ios
tienen instalados la 129»).** Esa confirmación es la que desbloqueó `VOIP_SIGNAL_ENABLED=1` en Render (ver
[[push-voip-apns-estado]]) — **no se deduce de TestFlight ni de `submit:status`**, que solo dicen que el 129 está
repartible, no instalado. Ojo al método: la fila «Build» de Ajustes → Acerca **no sirve** para esto porque sale
del manifiesto OTA; las lecturas válidas son Almacenamiento del iPhone, la app TestFlight o el recuento de
instalaciones en ASC (ver [[ota-canales-y-verificacion-en-dispositivo]]).

**Pendiente tras esa confirmación:** la prueba visual del avatar en pantalla (texto desde REDDINGTON/SILVESTRE/
JAVIER para foto, y desde una cuenta sin `avatar_url` para las iniciales verdes) y que la miniatura de la foto no
haya retrocedido. El corte del timbre entre los dos teléfonos ya se pudo probar con el canal VoIP real.

**Why:** una sesión entera se fue diagnosticando APNs propios y credenciales de Apple por dar por supuesto que Expo no soportaba notificaciones mutables; el fallo era un nombre de clave y una entitlement mal colocada.
**How to apply:** antes de tocar credenciales de Apple por «las fotos no llegan», comprobar las claves del payload y que `mutableContent` esté en el nivel superior. No dar por hecho que la app instalada tiene el fix: solo llega con una build nueva de TestFlight, no por OTA.

**Estado a 2026-11-03:** el build **126** es el primero que reúne las dos cosas (perfil con App Groups + Communication Notifications y la extensión leyendo `imageUrl`); ya en TestFlight para internos, falta el grupo externo. La prueba de punta a punta —aviso con foto del mensaje y avatar del remitente en el iPhone— sigue pendiente; si fallara, el siguiente sitio es el payload que entrega `exp.host` para ese push concreto, no el código.
