---
inclusion: auto
name: eas-submit-testflight
description: eas submit a TestFlight funciona sin 2FA (usa la ASC API key de EAS) pero el CLI se queda colgado esperando; lanzarlo en segundo plano
---

`eas submit --platform ios --profile testflight --non-interactive --id <buildId>` en
`egchat-mobile-work/egchat-mobile` **no pide el 2FA de Apple**: el log muestra
`✔ App Store Connect API Key already set up` (Key ID `3BF3STDAP3`, guardada en los
servidores de EAS) y luego `✔ Scheduled iOS submission`. Después el proceso se queda en
`Waiting for submission to complete` y no sale solo — a los 7 min hay que matarlo, el
envío ya está en cola en Apple.

**Why:** en una sesión anterior se interpretó ese cuelgue como falta de credenciales de
Apple y se dio el envío por bloqueado; no lo está.

**How to apply:** lanzar el submit sabiendo que hay que cortarlo (o en segundo plano) y
verificar el resultado en el enlace `expo.dev/accounts/dutti98/projects/egchat-frontend/submissions/<id>`,
no por el código de salida. El proyecto Expo es `egchat-frontend`, el ASC App ID
`6810877584` y el bundle `com.jallzstores.egchat`.

**Sí hay comandos de estado** (corregido el 2026-11-03, eas-cli 27.2.0): existen
`eas submit:list / submit:view <submissionId> --json / submit:status / submit:retry /
submit:cancel`, aunque **no** existe `eas submission:list`. El proceso de submit puede
morir en mitad de `- Submitting` sin escribir línea `rc=`; el envío lo ejecutan los
servidores de Expo, así que no concluir un fallo por el proceso muerto: consultar
`submit:view` (dio `status: FINISHED`) y sobre todo `eas submit:status --platform ios`,
que lista por build el estado real, p. ej. `1.0.0 (126) — internal: ready for beta
testing, external: ready for beta submission` con su fingerprint.

**Lo que la CLI NO puede hacer:** asignar un build a un **grupo externo** de TestFlight.
`eas` solo tiene `submit` (subir el binario) y `testflight` (leer feedback/choques). El
«internal: ready for beta testing» llega solo al subir —el equipo de desarrollo ya lo ve—,
pero un externo queda invisible hasta que alguien lo añade en App Store Connect
(prerelease → grupo → pestaña **Builds** → ➕ → elegir `1.0.0 (NNN)` → Done; puede exigir
*Test Information* la primera vez). Eso son clics del usuario: ver
[[usuario-nivel-delegacion]] y [[distribucion-ios-solo-testflight]].

Véase [[build-testflight-bloqueada-credenciales]] y [[topologia-backend-y-builds]].

**Patrón que funcionó el 2026-11-03:** cuando el asignado al grupo externo depende de sus
clics, montar un vigilante en segundo plano (`bucle` con `eas submit:status --platform ios |
grep "(NNN)"` cada ~90 s, salir al leer `external: in beta testing`) y avisar solo con el
cambio confirmado — él lo pidió explícitamente («dime cuando el vigilante confirme») y
aguantó 40 min sin preguntar. El 126 cambió a `external: in beta testing` a las 17:48.
Conviene repetir la comprobación una vez más tras el aviso: una lectura aislada puede
pillarse entre estados.
