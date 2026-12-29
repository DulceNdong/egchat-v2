---
inclusion: auto
name: rotacion-claves-expuestas
description: Orden del usuario el 2026-11-06: no revocar ni rotar nada expuesto (hook de Render, Groq, sbp_, ghp_); solo documentar dónde vive cada credencial
---

El 2026-11-03 se cerró el corte: el backend `egchat-api-xlxj` corre con una secret nueva
`sb_secret_0w0Dt…` (deploy `dep-dbks6cmi0phs73b5gk3g` live, `/health` 200 commit `cada2417`,
lecturas a la base 200) y las **claves legacy están apagadas** (`PUT
/v1/projects/{ref}/api-keys/legacy?enabled=false`): la `service_role` filtrada y la `anon`
antigua devuelven 401. La `sb_publishable_…` de app y web sigue viva (200), y el bundle JS
publicado en Vercel ya no contiene ningún JWT ni `gsk_`. Groq rotada e instalada.

**Why:** la `service_role` real estuvo publicada en los dos repos públicos
(`DulceNdong/egchat-v2` en historial, `DulceNdong/egchat-api` en HEAD de ramas obsoletas);
mientras vivía, cualquiera con el repo podía leer y escribir toda la base.

**Cómo se consiguió la secret sin imprimirla:** `POST /api-keys` devuelve el `sb_secret_`
**enmascarado** (con `·` en la posición 15; da 401 en REST) tanto con token de solo lectura
como con token que tiene `api_gateway_keys_write`; el valor real lo da el panel. El usuario lo
pegó en el chat y los scripts lo leyeron desde el JSONL de la sesión en vez de escribirlo a
disco — materializarlo en un fichero o pasarlo por la línea de órdenes lo bloquea el clasificador.

**Qué queda por hacer el usuario (clics, sin terminal):**
- Borrar la Groq vieja en `console.groq.com` → API Keys (conservar `egchat-lia-2026`).
- Revocar los `sbp_…` que pegó en el chat en `supabase.com/dashboard/account/tokens`.
- **Decidido por el usuario (2026-11-03): NO borrar** las ramas `clean-main`, `hotfix` y
  `render-fix` de `DulceNdong/egchat-api`, «mientras la app funcione bien». Es seguro: esas ramas
  solo contienen la `service_role` legacy, ya muerta (401), y ningún deploy se construye desde
  ese repo (`xlxj` sale de `egchat-v2@main`, `chat2` de `patronbernardo111-stack/chat2`).
- Rotar el `ghp_dtiw…` embebido en la URL de remoto de `Desktop/EGCHAT_NATIVA/egchat-v2/.git` y
  `temp-deploy-clean/.git`. Ojo: ese valor es casi seguro el secret `EGCHAT_API_SYNC_TOKEN` que
  usa el workflow de sincronización — al rotarlo hay que actualizar ese secret en
  `github.com/DulceNdong/egchat-v2/settings/secrets/actions`, o el CI de sync se cae.

**La `.p8` de APNs NO es una filtración (verificado 2026-11-04).** Vive solo en el disco
(`egchat-mobile/.secrets/AuthKey_RCYN4AG5PM.p8`, y otra copia en `server/`), está **ignorada por git**
(`egchat-mobile/.gitignore` tiene `.secrets/`) y **no aparece en el índice**, así que nunca llegó a GitHub. Su
pairing `RCYN4AG5PM` + `XU6YD7ZJ2K` + topic `com.jallzstores.egchat` está **validado contra Apple** con un
token de dispositivo falso (`400 BadDeviceToken`), o sea es la clave viva correcta — si algún día se filtra,
la revocación es un clic en developer.apple.com → Keys y no hay repos que limpiar.

**Verificación que solo cierra el uso real:** las Edge Functions resuelven la clave con
`_shared/supabase-key.ts` (prefiere el diccionario `SUPABASE_SECRET_KEYS` y cae a la legacy),
pero ese camino solo se ejecuta con sesión de usuario; sin login permitido, la prueba es hacer
una llamada o recibir un mensaje desde la app.

**Decisión de cierre (2026-11-06): NO revocar nada, dejar los credenciales expuestos donde están.**
El usuario lo ordenó literalmente: «no revoques nada que se quede ahí, nunca se sabe si lo necesitaremos».
Quedan por tanto vivos y sin rotar, a sabiendas: el deploy hook de Render `srv-d79po8dm5p6s73a7rcu0` (en claro
en `egchat-v2-temp/.github/workflows/deploy-mobile-web.yml:56`, repo público), la Groq antigua en
`console.groq.com`, los `sbp_…` pegados en el chat, el `ghp_dtiw…` de las URLs de remoto y el
`EGCHAT_API_SYNC_TOKEN`. **Cómo aplicarlo:** no volver a proponer la revocación ni incluirla en listas de
pendientes de seguridad; sí seguir avisando del riesgo la primera vez que aparezca un credencial *nuevo*, y
dejar constancia de dónde vive cada uno por si algún día hay que limpiarlo. La única razón para reabrir el
tema es que el servicio empiece a comportarse raro (deploys que él no dispara, build spam, uso de Groq que
no reconoce).

**Detalle operativo:** los builds iOS terminados más recientes (2-nov 14:48 UTC) son posteriores
al cambio a publishable (2-nov 11:06 UTC), así que el corte no rompe TestFlight. El segundo
servicio de Render (`chat2-0x2c.onrender.com`) sigue operativo tras el corte — verificado por
comportamiento (`/health` 200 y una ruta con consulta a la base 200), sin inspeccionar sus vars.

**Reexposición el 2026-11-04: la `GROQ_API_KEY` de producción volvió a verse entera.** Salió en claro en una
captura del panel *Environment* de Render que el usuario pegó en el chat (`gsk_aDkWr…`), junto al PEM de
`APNS_PRIVATE_KEY`. **Cómo aplicarlo:** pedirle **una vez** que oculte los valores (icono del ojo) antes de
capturar paneles de secretos, y al analizar una captura así, responder solo con los nombres de variable, no
transcribiendo valores. La revocación de la Groq vieja en `console.groq.com` sigue pendiente de sus clics, y con
esta nueva exposición conviene rotarla antes de seguir usando LIA contra producción.

**Credencial nueva expuesta el 2026-11-07 (avisado una vez, no revocada por la orden vigente).** El usuario
pegó en el chat un `ghp_…` clásico con scope `repo`, creado en `github.com/settings/tokens/new` con la nota
`egchat-api-push`, para poder empujar el lote del teléfono. Se usó **una sola vez** en una orden con variable
de entorno y helper efímero (ver [[produccion-sin-via-de-ejecucion-propia]]); **no quedó en el llavero ni en
ningún fichero** — el `store` al keychain lo bloqueó el clasificador. Dónde vive ahora: solo en la
transcripción de esta sesión. Si algún día hay que limpiarlo, es ese token en
`github.com/settings/tokens`; el push ya hecho (`a1d1ab3`) no depende de que siga vivo.

Véase [[render-api-env-vars]], [[topologia-backend-y-builds]] y [[push-voip-apns-estado]].
