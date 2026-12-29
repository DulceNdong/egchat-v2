---
inclusion: auto
name: eas-build-workspace-mechanics
description: Mecánica de los builds EAS de EGCHAT en este Mac: worktree limpio, .easignore, node_modules enlazado, /tmp que se purga y campos reales del JSON de eas-cli
---

Cosas que costaron muchas vueltas el 2026-11-03 montando un build de TestFlight desde este Mac:

- **`/tmp` se purga a media sesión.** Un worktree y sus logs en `/tmp/...` desaparecieron a mitad del trabajo y el proceso hijo quedó huérfano. Usar rutas de home: `~/egchat-tf-build` (worktree) y `~/egchat-tf-logs` (logs).
- **`eas build` archiva el árbol local, no el commit remoto** (el proyecto no está conectado a GitHub en EAS), así que el worktree tiene que estar **limpio y en el commit exacto** que se quiere compilar; no sirve compilar desde `~/egchat-mobile-work` porque lleva el WIP de otra sesión. `git worktree add --detach <ruta> <sha>` funciona y, dentro del mismo repo, los objetos ya están (no hace falta `git fetch`).
- El tarball medía **63,9 MB** porque el repo commitea `dist/`, `public/`, `render-cli/`, `.kluster/`, `egchat-mobile/dist-android/`, `egchat-mobile/dist-web/` y `shadow_source.cpp`. Un `.easignore` en la raíz del repo lo bajó a **36,6 MB**. Aun así las subidas fallaban (`write EPIPE`, `ECONNRESET` contra `storage.googleapis.com`) y a veces se colgaban en 0 MB durante 10 min con el proceso al 0 % de CPU: hay que matar y reintentar, no esperar.
- **Un worktree nuevo no tiene `node_modules`** y eas-cli lo necesita para inspeccionar la config: enlazar el del otro worktree (`ln -s ~/egchat-mobile-work/egchat-mobile/node_modules <worktree>/egchat-mobile/node_modules`) basta y viaja excluded por `.gitignore`.
- macOS no tiene `timeout` ni `setsid`. Para un comando largo acotado en segundo plano: `perl -e 'alarm 1500; exec @ARGV' <cmd>`.
- **Campos de `eas build:list --json`:** el número de bundle está en `appBuildVersion` (no hay `number` ni `ios`), el perfil en `buildProfile`, el canal en `updateChannel` (objeto, no string), el commit en `gitCommitHash`, y `logFiles` es una **lista** de URLs, no un mapa. El estado de un build se lee con `build:view <id> --json` → `status` y `error.message`.
- Los logs de Xcode cuelgan de `storage.googleapis.com` **comprimidos con brotli** y la URL firmada caduca en ~15 min: descargar y descomprimir en el mismo paso (`python3` + módulo `brotli`, probando desplazamientos 0/5/13/18/24).
- **Inspeccionar el IPA que salió del build** es la única prueba de lo que de verdad se firmó: la URL de `artifacts.applicationArchiveUrl` caduca, así que curlarla y desmontarla en el mismo paso; `security cms -D -i Payload/EGCHAT.app/embedded.mobileprovision` + `plistlib` dan nombre/fecha del perfil y sus entitlements (App Groups, Communication Notifications, `aps-environment`), y `PlugIns/*.appex/Info.plist` confirma que el número de bundle anidado coincide con el de la app.
- **No verificar código Swift buscando literales en el binario.** Los `String` de ≤15 bytes van en línea (SSO) y no aparecen como ASCII contiguo. Probado el 2026-11-03 con un control compilado locally por `swiftc -O`: `notificationType` (16) aparecía 1 vez; `messageImageUrl` (15), `senderAvatar` (12) y `public.jpeg` (11), **cero** — estando en el fuente, tanto en la forma recta como en la invertida. Concluir a partir de un `grep -c` sobre el Mach-O produce falsos alarmas; la prueba válida es la línea `SwiftCompile … <ruta>.swift (in target 'X')` del log de Xcode.
- **Los dos logs del build cuelgan de `logFiles` (lista) y caducan**: si se espera, Google responde `ExpiredToken` en XML. Descargar los dos archivos (workflow + Xcode) y descomprimir brotli con `python3 -c "import brotli"` de inmediato; el del workflow es JSON por línea y trae el job real ejecutado (`projectRootDirectory`, imagen, `expoBuildUrl`).
- Puede haber **builds locales ajenas colgadas**: se vio un `eas build --platform ios --profile production-device --local` con 3 h de vida, 0 % de CPU y sin `xcodebuild` hijo en el árbol de Desktop. No matarlo sin preguntar; pero sospechar que interfiere con las credenciales.

- **El número de build lo fija el plist nativo commiteado, NO `app.json`.** `ios/EGCHAT/Info.plist` lleva
  `CFBundleVersion` a mano y, con `ios/` versionado, eso manda: `3467a3a8` lo dejó en 128 y el bump de
  `expo.ios.buildNumber` a 129 (`c78baf83`) salió igualmente con 128 en el IPA. Corregido en `c7671cb9`
  (129 en el plist), y ahí sí `eas build:list` reporta `appBuildVersion 129`. Mi explicación anterior
  («`autoIncrement: false` hace que EAS reutilice el número registrado») era **falsa**. Regla: quien lanza
  la build sube ese plist **antes** de construir.
- **`eas submit:status` hay que leerlo entero:** tres builds distintas (`9aef8481`, `d0e39f70`, `c78baf83`)
  pueden llevar el mismo número y solo una está en ASC.
- **Antes de dar por hecho que una build está en TestFlight hay que leer los DOS estados:** `internalState`
  y `externalState` en `eas submit:status --platform ios --json`. El 128 pasó de `READY_FOR_BETA_SUBMISSION`
  a `IN_BETA_TESTING` en media hora sin que nadie me lo dijera, y el número 128 que ya repartieron es el
  build malo (`bbb45b38`, sin el registro de la categoría del avatar).

**Vía local (`eas build --local`): de nuevo la principal desde el 09-11**, porque la nube de `reddington120`
quedó bloqueada por la cuota del plan Free (renueva el 2026-12-01; ver
[[build-testflight-bloqueada-credenciales]]). No consume cuota:
`cd <árbol> && npx eas-cli build --platform ios --profile testflight --local --non-interactive`.

- **Certificados (diagnóstico preciso 07-11, dos builds fallidos):** expo.dev guarda un `iPhone Distribution:
  JALLZ STORES` válido (huella `A8AE5A6D…`, serie `3F8BB637…`, expira oct 2027) que EAS importa a un
  keychain temporal. Pero en el **llavero login** hay un `Apple Distribution: JALLZ STORES` **revocado**
  (hash `DD33FE81…`, serie `52069A83…`, CSSMERR_TP_CERT_REVOKED). xcodebuild lo pesca **por nombre**
  y lo prefiere al del keychain temporal → los 3 targets (EGCHAT, NotifService, Share) fallan con
  «Signing certificate is invalid». **Fix: borrar DD33FE81 del llavero login** (el clasificador lo
  bloquea sin orden explícita del usuario; pedir «borra el certificado revocado del llavero»).
  Hay un segundo cert en login (`2FC22097…`, serie `395F250E…`) sin clave privada asociada — no interfiere.
  Firmar por Xcode a pelo NO vale; hace falta la vía eas-cli con el keychain temporal.
- **Perfil viejo (segundo bloqueante 07-11):** el perfil guardado en expo.dev (`*[expo] com.jallzstores.egchat
  AppStore 2026-11-04T18:32:52`) **no lleva App Groups ni Communication Notifications**. El build lo
  descarga y xcodebuild rechaza los entitlements. Fix: el usuario borra el perfil en expo.dev
  (https://expo.dev/accounts/reddington120/projects/egchat-frontend/credentials → iOS → Delete) y EAS
  lo regenera con las capacidades correctas. Misma palanca que el 126 (ver [[build-testflight-bloqueada-credenciales]]).
- **TUI de credenciales bajo expect:** `eas credentials:configure-build --platform ios` sí responde a
  flechas + Enter bajo `expect` (4×`\033[B` + `\r` = testflight; `n\r` = no Apple login). Muestra
  «All credentials are ready» con validación mínima (no comprueba entitlements ni OCSP). No usar
  `script -q` con `</dev/null` (EOF inmediato mata la TUI).
- **`autoIncrement` en local no es fiable:** el 07-11 no subió el número y hubo que ponerlo a mano; el
  09-11 sí lo subió (140 → 141 → 142). Regla: dejar `app.json` por encima de la última build que haya en
  TestFlight (las subidas por otra herramienta no cuentan para EAS) y confirmar el «Bumping…» en el log.
  Ojo: sigue mandando el plist nativo si `ios/` está commiteado en el árbol — en `egchat-src-0711` no lo
  está (prebuild).
- **Capturar el log completo a archivo, nunca `| tail`:** el primer intento falló con «Run fastlane
  step failed with an unknown error» y el `tail -40` se comió el log real; EAS purga sus temporales
  (`/var/folders/.../eas-build-*`) al terminar, así que no queda rastro. Redirigir a
  `~/egpay-pruebas/eas-local-build.log` y leerlo en caliente.
- Entorno validado el 07-11: Xcode 16.2, CocoaPods 1.17.0 (clavado con el pin del perfil), eas-cli
  27.4.1, Expo 54.0.37 / RN 0.81.5, sesión Expo `reddington12000` (Owner), 51 GB libres. Árbol de
  build: `/Users/raymonreddintone/egchat-src-0711` (detached en `origin/mobile` `09cf51cd`) con
  `npm ci` hecho. El perfil `testflight` de eas.json ya lleva `channel: testflight` y
  `distribution: store`, y las 18 `EXPO_PUBLIC_*` se inyectan desde `env` del perfil.
- Los `.expo/xcodebuild*.log` del worktree pueden ser de **otro proyecto** (se vio uno de
  `egchatfrontend`, el Capacitor viejo de Desktop): comprobar la ruta del log antes de diagnosticar.
- **Ficheros del candado de teléfono copiados al árbol de build (07-11):** la otra sesión entregó 5
  ficheros WIP desde `~/egchat-mobile-work/egchat-mobile` (phonePlan.ts nuevo 1952 B, login.tsx,
  register.tsx, forgot-password.tsx, translations.ts con 4 claves `authPhoneDigitsWrong`). Copiados
  a `egchat-src-0711/egchat-mobile` mismas rutas; NO commiteados en el worktree compartido (orden
  expresa de la otra sesión). La otra sesión verificará `authPhoneDigitsWrong` en el main.jsbundle
  del IPA antes del submit.
- **CSR de repuesto generado (07-11):** `~/egpay-pruebas/cert/dist.csr` + `dist.key` (RSA 2048,
  CN=EGCHAT Distribution, O=JALLZ STORES). No se usó: el iPhone Distribution de expo.dev sigue válido.

**Cierre medido 2026-11-09 (relevo a la sesión `b35c2252`, dueña del build 143 cloud):**
- **Cert revocado BORRADO del login** con la frase nominal del usuario. Tras el borrado no queda
  ninguna identidad de distribución válida en login: el `A8AE5A6D` que apareció brevemente en
  `find-identity` era el keychain **temporal** del build local aún vivo; el cleanup lo destruyó.
  El segundo cert (`2FC22097…`) sigue sin clave privada. En cloud/local, EAS importa el p12 válido
  de expo.dev a su keychain temporal y ya no compite con el revocado.
- **`ios/` NO se debe borrar aunque vaya a haber prebuild:** `plugins/withShareExtension.js` dice
  literalmente que **no crea el target EGChatShare**; el `ios/` commiteado (48 archivos) trae las dos
  extensiones completas. La otra sesión lo restauró de HEAD tras mi `rm -rf`. Versión **143** igualada
  en los 6 sitios (pbxproj ×6 + Info.plist), `autoIncrement` apagado; 143 sin consumir en ASC.
- **TUI de credenciales, ruta completa navegada bajo expect** (`log_file` + sleeps + flechas; los
  spawns sin `expect "…"` no vuelcan nada): `credentials` → perfil (4×abajo = testflight) → `n\r` al
  Apple login → `Build Credentials` (Enter) → 4×abajo = `Provisioning Profile: Delete one from your
  project` → Enter → confirmación Y/n. **El clasificador bloquea el `y` final** si el usuario no
  nombró el perfil (una petición de otra sesión no cuenta). `credentials:configure-build` en cambio
  solo muestra status y sale: no escribe nada.
- **Cuotas EAS medidas el 09-11** (`eas account:usage`, ciclo 01-11→01-12): reddington120 16/30 usadas
  (14 libres), reddington12000 0/30, reddington120s-organization 0/30. Solo reddington120 tiene el
  proyecto `fbed710e` y las credenciales Apple guardadas.
- **5 ficheros del candado verificados byte a byte** (`diff -q`) en el árbol de build; buildNumber
  final **143** (yo lo dejé en 140, la otra sesión lo subió). El árbol `egchat-src-0711` pasó a ser
  zona exclusiva de `b35c2252`: no volver a tocarlo.

**Medido 2026-11-09 en `~/egchat-ota-0711/egchat-mobile`:**
- **`--local` sí acepta credenciales remotas:** imprime «Distribution Certificate is not validated for
  non-interactive builds» y acto seguido «Using App Store Connect API Key… Fetching Apple provisioning
  profiles» y continúa. No consume la cuota de la nube.
- **`autoIncrement` SÍ funciona en local** (corrige la nota del 07-11): 140 → 141 (intento del usuario)
  → **142**. Aun así, conviene mirar la última build de TestFlight antes: los números subidos por otra
  herramienta no cuentan para EAS y uno menor lo rechaza Apple.
- El build local copia el árbol a `/var/folders/.../eas-build-local-nodejs/<id>/build/egchat-mobile` y corre
  `npm ci --include=dev`; `expo doctor` se salta por timeout. Hay que capturar el log completo a archivo.
- **`pod install` depende de `repo1.maven.org` y su velocidad es errática, no un cuelgue fijo:** el
  09-11 una pasada se quedó 15 min en `[ReactNativeCore] Setting up…` con un `curl … react-native-artifacts
  … to /dev/null` colgado (medido 301 y 294 B/s; un rango de 2 MB no acaba en 20 s) y al matar ese curl
  siguió sola. Horas después, el mismo `pod install` dentro del build `--local` bajó el artefacto a
  ~5 MB/s y pasó sin drama. Regla: mirar el proceso `curl` antes de declarar cuelgue, matarlo, y no
  reescribir el diagnóstico. Con `Pods/` ya instalado (1,5 GB con `ReactNativeCore-artifacts`),
  `expo run:ios --no-install` evita repetirlo.
- **El build `--local` hace `CONFIGURE_EXPO_UPDATES` y escribe la URL de expo-updates en el plist nativo
  del árbol temporal**, aunque `.easignore` excluya `ios/`: el binario local sí nace con el
  `updates.url` de `app.json`. Orden de etapas observado en el 142 (09-11):
  `PREPARE_CREDENTIALS` → `PREBUILD` → `RESTORE_CACHE` → `INSTALL_PODS` →
  `CALCULATE_EXPO_UPDATES_RUNTIME_VERSION` → `CONFIGURE_XCODE_PROJECT` → `CONFIGURE_EXPO_UPDATES` →
  `EAGER_BUNDLE` → Xcode. Sirve para decir en qué etapa va sin adivinar.
- **El simulador de este Mac está inservible:** `simctl boot` cuelga, `CoreSimulatorService` no está en el
  dominio `gui` del usuario y `open -a Simulator` no lo arregla. No gastar tiempo reproduciendo en
  simulador; ir al dispositivo físico (y desbloqueado).
- **`.easignore` excluye `ios/`** (línea 5): los builds de nube hacen prebuild desde `app.json`, así que
  editar `ios/EGCHAT/Supporting/Expo.plist` solo afecta a los builds locales.

**Enlazar el proyecto a la organización y qué exige (2026-11-09):**
- `eas init --account reddington120s-organization --non-interactive` **rechaza** si `extra.eas.projectId`
  ya apunta a otro dueño («Pass --force to re-link…»). Hay que borrar primero
  `expo.extra.eas.projectId` del `app.json` y volver a correrlo; entonces imprime el projectId nuevo
  (`6ec282e1…`) y lo escribe él solo. `--force` no hace falta y evitaría revisar el enlace.
- **EAS introspecciona el `ios/` LOCAL aunque `.easignore` lo excluya de la subida**: por eso pide
  credenciales para `EGCHAT`, `EGChatNotifService` y `EGChatShare` al configurar el target, y avisa
  «Specified value for ios.bundleIdentifier in app.json is ignored because an ios directory was detected».
  Los plugins `withShareExtension` y `withNotificationServiceExtension.js` recrean los tres targets en el
  prebuild del servidor, así que las credenciales de las extensiones son necesarias igualmente.
- **El build `--local` está bloqueado en este Mac por un defecto del sistema, no por EAS:** `xcodebuild`
  se queda en `IOPMAssertionCreateWithName` (0 % CPU, 10+ min), y el fallo es de toda la máquina —
  `caffeinate -u -t 1` tampoco vuelve, `pmset -g assertions` se corta tras la fecha y `configd` gira al
  ~80 % desde el arranque (MacBookPro11,3 con macOS 14.6, modelo no soportado/parcheado). El propio
  `caffeinate` lanzado desde su sesión GUI tampoco terminó. Fix del usuario: `sudo pkill powerd` (pendiente
  de confirmar); alternativa, plan Starter de EAS. Mientras siga así, la única vía es la nube.

Ver [[build-testflight-bloqueada-credenciales]], [[eas-submit-testflight]] y [[topologia-backend-y-builds]].
