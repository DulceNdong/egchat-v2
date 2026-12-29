---
inclusion: auto
name: ota-canales-y-verificacion-en-dispositivo
description: Dónde mirar para saber qué OTA recibe un iPhone de EGCHAT: canal por perfil de EAS, manifiesto de u.expo.dev y los campos de Ajustes → Acerca
---

Puntos de comprobación de las actualizaciones OTA de EGCHAT (Expo Update, proyecto `1cf45e7c-dc1f-47e7-88bd-72b70fa4c1c5`, runtimeVersion `1.0.0`):

- **Canal ↔ perfil de build:** cada perfil de `eas.json` fija un canal (`testflight` → canal `testflight`, `production` → canal `production`). El canal embebido en la build instalada se ve con `eas build:list -p ios` (campo *Channel*) — es lo que determina si un update publicado le llega o no.
- **Qué sirve el servidor:** `https://u.expo.dev/<projectId>` **con GET** (POST da 405, `allow: HEAD, GET`) y las cabeceras `expo-platform`, `expo-runtime-version`, `expo-api-version: 1` y `expo-channel-name` devuelve el manifiesto con su `id`. Ese `id` (8 primeros caracteres) es exactamente lo que la app muestra como **Update ID** en Ajustes → Acerca.
- **Publicar sin arrastrar trabajo ajeno:** `eas update` empaqueta el **árbol de trabajo**, no HEAD. Si el worktree comparte sesión con otros cambios sin commitear, crear un worktree temporal detached en el commit propio, enlazar `node_modules` con un symlink y correr ahí `npx eas update --channel <canal> --platform ios --non-interactive`; al terminar, `git worktree remove` (el symlink se borra, el `node_modules` real queda intacto).
- **Trampa al comprobar con curl:** sin `accept: multipart/mixed` el servidor responde «EAS Update clients must accept multipart/mixed responses». Con esa cabecera, el `"id":"<uuid>"` del manifiesto es el iOS Update ID recién publicado.
- **En el dispositivo:** Ajustes → Acerca muestra Versión, Build, Runtime, **Canal OTA** y **Update ID**. «Canal local» = yendo con el JS embebido de la build, sin update aplicada.
- **Aplicación:** la update descargada se aplica en el **siguiente arranque en frío**, no en caliente. Si el bundle viejo no comprueba ni recarga por sí solo, hay que cerrar la app del todo y reabrirla; a veces dos ciclos.
- **El botón «Buscar actualización» puede mentir:** detectaba Expo Go con `!Constants.isDevice`, que daba falso positivo en builds de la App Store. Un aviso de «no disponible en Expo Go» en un TestFlight real era el bug, no el estado del canal.
- **Los assets remotos pueden fallar aunque el JS llegue:** el 2026-10-31 una OTA aplicó el código nuevo pero las imágenes del paquete no se descargaron en el iPhone del usuario (el avatar se veía como un círculo vacío). Que cambie el Update ID no garantiza que las imágenes se pinten. Para imágenes críticas, incrustarlas en el bundle (data URI base64) en vez de depender del CDN de assets.

**LA FILA «BUILD» DE AJUSTES → ACERCA MIENTE MIENTRAS `runtimeVersion` NO CAMBIE (medido 2026-11-04).** La
pantalla mostraba `Constants.expoConfig?.ios?.buildNumber`, y ese valor **viene del manifiesto OTA**, no del
binario. Con `runtimeVersion 1.0.0` fija, un iPhone en 126 que carga el OTA publicado desde el árbol del 129
reporta «Build 129». Por tanto: **nunca usar esa fila para decidir qué binario tiene un teléfono** — ni para
acusar a nadie de haber instalado mal. Formas fiables de leer el `CFBundleVersion` real: Ajustes del iPhone →
General → Almacenamiento del iPhone → EGCHAT (sale del plist instalado), la fila del build dentro de la app
**TestFlight**, o el recuento de **instalaciones por build** en App Store Connect → TestFlight. Y el servidor no
puede ayudar: `expo_push_tokens` **no tiene columna de versión de app** (el `upsert` de registro solo escribe
`user_id, token, token_type, platform, is_active, updated_at`), así que desde la base no se sabe qué binario
corre en cada dispositivo.

Corregido en `75734b37` (rama `timbre-merge-128`): la fila «Build» pasa a `Constants.nativeBuildVersion` y se
añade «Build (OTA)» al lado; `tsc --noEmit` en 0. **Su OTA está deliberadamente en cola** hasta que el usuario
termine las pruebas en curso, porque publicar reemplaza el update vivo a mitad de prueba.

**MIGRACIÓN DE PROYECTO INCOMPLETA, MEDIDA EL 2026-11-06 (esto anula el `1cf45e7c` de arriba para lo futuro).**
`app.json` tenía `extra.eas.projectId = fbed710e-d18c-417b-ab31-0dc18bc13338` pero `updates.url =
https://u.expo.dev/1cf45e7c-…`. Inspeccionando el IPA de la build 130 (terminada el 5-nov) salió
`EXUpdatesURL => 1cf45e7c`, `EXUpdatesRuntimeVersion => 1.0.0` y cabecera `expo-channel-name: testflight`: **las
builds 130 y 133 se construyeron en el proyecto nuevo pero siguen mirando OTA al proyecto viejo**, así que ningún
OTA publicado en `fbed710e` les llega. Con `eas` logueado como `reddington12000`, publicar en `1cf45e7c` da
`Entity Not Authorized: AppEntity[1cf45e7c] (action = READ)` — ese proyecto es de otra cuenta Expo (`dutti98`), y
su canal `testflight` aún sirve el update `01a1a6c6-31c6-7582-b3ee-bffc8cce8595` de 2026-11-04 13:36, que es el JS
que llevan los teléfonos instalados. En el proyecto nuevo (`fbed710e`) quedó publicado el grupo
`b54d0234-56da-48c6-a5b6-5a0d618e0fb4` (iOS `01a1b1b9-24fa-7aff-b7a8-ffcc27250dd0`, commit `45a714dc`), que no
aplica hasta la build siguiente. Arreglado en `mobile@71b82e21` (una línea: `updates.url` = el projectId); a partir de la **próxima
build** el OTA de `fbed710e` sí aplica. Consecuencia práctica: para saber si un update llega hay que leer
`EXUpdatesURL` del IPA, no el panel de eas ni la fila «Build» de Ajustes.

**OTA DEL 09-11 (pedido «quiero por ahora las actualizaciones en OTA»): publicado y verificado.**
Update iOS **`01a1bf70-9919-7ca5-a3b0-926feb669393`** (grupo `8442b5ab`) en `fbed710e`/canal
`testflight`, runtime 1.0.0, desde el worktree propio `~/egchat-ota-0711` (detached `09cf51cd` + los
5 ficheros del candado de teléfono copiados de `egchat-mobile-work`, node_modules enlazado).
Manifiesto verificado con curl: el canal ya sirve `01a1bf70`. **Aplica en el primer arranque de la
build 143** (la que prepara `b35c2252`); el JS es el mismo que lleva su árbol. Detalle cosmético: el
clip de app.json de esa OTA lleva buildNumber 132 → la fila «Build (OTA)» mostrará 132 y la nativa 143.
**Re-medido el 09-11:** la sesión es Owner de `reddington120`, `reddington12000` y
`reddington120s-organization` y AUN ASÍ `1cf45e7c` da `Entity Not Authorized (action=READ)` — ese
proyecto es de `dutti98`, **ajeno a las tres cuentas**; estar en la organización (como dijo el
usuario) no lo abre. Su canal testflight sigue sirviendo `01a1a6c6` (04-11), el JS de las builds
130/133 instaladas. Vías para llegar a esos iPhone sin build nueva: acceso a `dutti98`, transferencia
del app, o instalar la 143. Veredicto dado al usuario: la 143 es la vía rápida; no perseguir dutti98
sin acceso previo.

**Cómo aplicar:** antes de decir «la OTA ya está en los teléfonos», verificar las dos puntas (manifiesto del canal + Update ID que reporta el dispositivo) **y la parte visual en pantalla**; si una imagen no aparece, sospechar de la descarga de assets antes que del componente. Cuando la pregunta sea «qué binario tiene este teléfono», ir a las tres lecturas de arriba y no a Ajustes → Acerca. Recordar que **los dos iPhone de pruebas deben quedar en el mismo bundle**; una llamada entre código viejo y nuevo no demuestra nada. Relacionado con [[build-testflight-bloqueada-credenciales]], [[topologia-backend-y-builds]], [[push-voip-apns-estado]] y [[lia-identidad-nina]].

**OTA DEL 09-11 (la de LIA) — publicada, pero invisible para los iPhone instalados.**
Grupo **`510f59c7-d35b-46e6-be9e-3434656fa0c8`**, iOS **`01a1bfc1-b1a4-7c0a-8209-ed7fb9af2a19`**,
canal `testflight`, runtime 1.0.0, proyecto `fbed710e`. `eas update` hay que lanzarlo desde
**`~/egchat-ota-0711/egchat-mobile`**: desde la raíz del worktree el error es engañoso («npx expo install
expo-updates») porque no hay `package.json` ahí. `eas build:list -p ios` el 09-11: la última build
**terminada** es la **133** (5-nov, commit `595f0e5f`, canal testflight) y su `app.json` lleva
`updates.url = 1cf45e7c` → no recibe ninguna OTA de `fbed710e`; **la build 143 no existe todavía**.
Consecuencia al responder «¿ya puedo probar?»: lo que vive en servidor (respuestas de LIA) sí se prueba
en la 133 porque su API es xlxj; la voz, el comentario en la imagen, los chips y **el icono** necesitan
build nueva — el icono nunca viaja por OTA. `splash.png` es byte a byte el mismo fichero que `icon.png`
y **no está referenciado** en `app.json` (ni `expo.splash` ni plugin de splash): basta cambiar
`assets/icon.png`. Como `eas update` empaqueta el árbol, lo publicado puede no estar commiteado: el 09-11
los cambios de cliente se commitearon después (`0ca3d104` LIA, `4692e6c3` icono) en la **rama local
`lia-0711`** del worktree, cuyo `origin` es `DulceNdong/egchat-v2` y no se empujó. Al responder «¿está en
el commit?»: API = commit+push+producción; cliente = OTA+commit local.

**INCIDENTE DEL 09-11: la app abre negra y no es el código de hoy.**
- El iPhone XR tiene instalada la build **139** (`devicectl device info apps`), que **no existe en
  `fbed710e`** (la última terminada es la 133 del 5-11) → salió de otro pipeline, ajeno a EAS.
- Su log `dev.expo.modules.core.logging.expo-updates.txt` (copiable con `devicectl device copy from`
  del `appDataContainer`) repite en cada arranque `AppController appLoaderTask didFinishWithLauncher`
  + `checkCompleteUnavailable` → corre **en modo embebido, sin URL de updates**: ninguna OTA le llega.
- El `ios/EGCHAT/Supporting/Expo.plist` del repo apuntaba a `1cf45e7c` (corregido a `fbed710e` el 09-11);
  para la nube da igual, porque `.easignore` excluye `ios/` y EAS prebuild-ea desde `app.json`.
- Informes del sistema (dominio `systemCrashLogs`): la 133 el 09-11 10:14 dio **90 s de CPU en 149 s** con la
  pila dentro de Hermes; a las 07:09 abortó (SIGABRT) por excepción ObjC en
  `ObjCTurboModule::performVoidMethodInvocation` sobre `com.meta.react.turbomodulemanager.queue`. No hay
  `.ips` de la 139.
- El árbol actual empaqueta limpio para iOS (`expo export --platform ios` → EXIT=0, 2.263 módulos) y el login
  se pinta en web: no falta ningún módulo nativo en el repo.
- `devicectl device process launch --console` exige el iPhone desbloqueado («…because the device was not
  unlocked»); sin eso no hay log de arranque del binario bueno.

**EL HOGAR DE LAS OTAS PASA A LA ORGANIZACIÓN EL 09-11 (orden «usa esta organizacion»).** `app.json` quedó
con `updates.url = https://u.expo.dev/6ec282e1-bbe9-4f66-98ba-8ece54592e47` y `owner:
reddington120s-organization` (antes `fbed710e`, personal). Consecuencia: la próxima build —la que se
lanzará tras la corrida interactiva de credenciales— **no verá nada de lo publicado en `fbed710e`**, ni la
OTA de LIA `510f59c7` ni `8442b5ab`: eso no viaja entre proyectos. La build lleva el JS embebido del árbol
actual, así que funcionalmente sí incluye LIA; pero **cualquier OTA futura hay que publicarla en `6ec282e1`**
(rama/canal `testflight` ya creados allí). Antes de responder «la OTA ya está», comprobar el manifiesto
contra ese projectId, no contra el personal. Lo demás de esta nota (leer `EXUpdatesURL` del IPA, la fila
«Build» que miente, la OTA de assets) sigue igual.

**VERIFICADO EL 10-11 DENTRO DE LOS BINARIOS (build iOS 145 = `7ea9bd53`, APK Android 132 = `c6f26099`,
ambos commit `a4f49d79`).** Se descargaron el IPA y el APK y se leyó la configuración embebida:
`Payload/EGCHAT.app/Expo.plist` da `EXUpdatesURL = u.expo.dev/6ec282e1-…`, `expo-channel-name: testflight`,
`EXUpdatesRuntimeVersion 1.0.0`; el APK lo confirma en `assets/app.config` (misma URL, `versionCode 132`).
O sea: **los dos binarios ya apuntan al proyecto de la organización** y reciben las OTA publicadas allí.
El mismo manifiesto (`u.expo.dev/<projectId>` con `expo-platform`, `expo-runtime-version`,
`expo-channel-name` y `accept: multipart/mixed`) sirve el iOS `01a1c4b0-8864-7410-…`. Ojo: **los assets del
CDN no se pueden bajar con curl normal** — `assets.eascdn.net/...` responde 403 «Unauthorized asset request»
incluso con cabeceras de Expo; para saber si un cambio de JS está en la OTA, comparar el `main.jsbundle`
embebido del IPA (que sí se puede leer) con el código del árbol y fiarse del mensaje/commit de `eas update:list`.
Comprobado así que la 145 embebida **no** lleva «E G chat» y la OTA `e13a6227` sí.

**OTA DEL 10-11 (PIN: cambio de PIN y copia local):** grupo `1433f6df-6d9d-45a3-b91c-5e4373e319c9` en
`6ec282e1`/canal `testflight`, iOS `01a1c511-4925-712d-8991-9f7a94ca902e`, Android
`01a1c511-4925-7d8a-9266-3037a59a6205`; los dos manifiestos respondieron HTTP 200 con ese `expo-update-id`
(sondear con `expo-platform`, `expo-runtime-version: 1.0.0`, `expo-channel-name: testflight` y
`accept: multipart/mixed,application/expo+json,application/json`). `eas update` la marcó sobre
**`a4f49d79*`**: el asterisco = árbol de trabajo sucio incluido en el bundle, o sea que los cambios de
cliente pueden no estar commiteados y aun así viajar en la OTA.
