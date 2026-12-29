---
inclusion: auto
name: render-api-env-vars
description: API v1 de Render para gestionar el despliegue xlxj (solo GET/PUT de env-vars con array plano) y política de secretos de Lia
---

El despliegue del API se gestiona por la **API v1 de Render** (sin terminal, el usuario
no la usa):

- Servicio: `egchat-api-xlxj` → id `srv-d996ugok1i2s73dommg0` (repo DulceNdong/egchat-v2,
  rama `main`, rootDir `egchat-api`, autoDeploy activo). Team id `tea-d7s675hkh4rs73f5svcg`.
  Hay otro servicio **ajeno** en el mismo equipo: `mi-native-egchat-api` (`srv-d7s79atckfvc73agl9b0`).
- `GET/PUT /v1/services/{id}/env-vars` son las **únicas** operaciones permitidas (POST y
  PATCH devuelven 405). El cuerpo del `PUT` es un **array plano** de `{key, value}`; envolverlo
  (`{"envVars":[...]}`) da 400 «invalid JSON». El PUT reemplaza el set completo: hay que
  leer, fusionar y volver a escribir.
- `POST /v1/services/{id}/deploys` (201) fuerza el redeploy tras cambiar env-vars.
- `GET /env-vars` devuelve **valores completos**: nunca volcar la respuesta; imprimir solo
  nombres y longitudes.

**No existe clave de Render en este Mac (medido 2026-11-04):** `rnd_` da 0 coincidencias en el historial de
shell y en los `.env*` del repo, y el escaneo amplio de dotfiles/`~/.config` lo bloquea el clasificador como
`[Credential Exploration]` aunque el usuario diga «busca, todo está dentro de este mac». Pedirle una API key
**no es la ruta por defecto**: prefiere pegar los valores en el dashboard (pestaña *Environment* del servicio →
*Save Changes*, que lanza el redeploy solo). Para un secreto PEM multilínea, dejarlo preparado en un archivo
del escritorio como **base64 de una línea** y verificar el `round-trip` por SHA antes de entregarlo; el código
acepta base64 y PEM con `\n` literal, pero no lo que Render recorte. La clave de solo crear/revoke vive en
https://dashboard.render.com/u/settings → *API Keys* (se muestra una vez; las *scoped keys* están en early
access y una key normal da escritura a toda la cuenta, así que se revoca en el `•••` de esa misma lista).

**La ruta del pegado manual funciona y es la que él elige (2026-11-04, las 4 vars APNs puestas así).** El
usuario, al ver que ninguna sesión tiene `RENDER_API_KEY`, pidió «dame exactamente qué pegar y lo hago yo mismo»:
se le entrega **una tabla clave → valor** (los valores escalares escritos literales en el chat; el secreto, como
ruta de archivo del Escritorio para que lo abra en TextEdit y lo copie) y el enlace directo de la pestaña
*Environment* del servicio. **El clasificador del entorno bloquea también materializar el secreto por agente**:
`base64 … | pbcopy` sobre el `.p8` salió rechazado como `[Credential Materialization]` («se despeja solo si el
usuario nombra esta acción concreta de credenciales»), igual que el `ls`/`find` de archivos `.p8`
(`[Credential Exploration]`). No reintentar esas dos vías: entregar la tabla y que él pegue.

**El navegador incrustado de Qoder NO llega al panel de entorno de Render (medido 2026-11-04).** La sesión
incrustada está logueada en *patron's workspace → My project (prj-d7s79am7r5hc739p7120) → Production* y **sí**
ve el servicio `srv-d996ugok1i2s73dommg0` (`egchat-api-xlxj.onrender.com`, repo DulceNdong/egchat-v2, deploy
`e2fb998`), pero en su página solo existen Deploys/Compute/Plan: ni «Environment» ni «Secrets» aparecen en el
DOM, y `/env-vars` y `/environment` **redirigen a la raíz del servicio** — el comportamiento de Render cuando
el usuario no tiene permiso sobre los secretos. Conclusión operativa: no gastar turnos navegando ahí; la ruta
buena es que él abra el dashboard en su propio navegador. Extra: cada navegación de `browser-use` puede exigir
aprobación individual, así que explorar por tentativa sale caro.

Ojo con lo que ya está puesto en el servicio: la pestaña *Environment* de `egchat-api-xlxj` traía 8 filas,
incluidas **dos variables APNs que el API desplegado no usa o usa mal** (`APNS_PRIVATE_KEY`, que solo lee la app
vieja `server/`, y `APNS_TEAM_ID` con un team distinto del de la clave). Antes de añadir variables, leer la
captura completa y comparar contra lo que el código de la ruta concreta consume; *Save Changes* lanza el redeploy
solo, y el redeploy **no cambia el commit desplegado** (verificado: `/health` siguió en el mismo sha).

Secretos que se ven en sus capturas: el panel muestra los valores en claro si el icono del ojo está abierto, y
él manda capturas sin tapar — el 2026-11-04 apareció `GROQ_API_KEY` entera en una imagen. Pedir una vez que
oculte los valores antes de capturar (ver [[rotacion-claves-expuestas]]).

Secretos: la `GROQ_API_KEY` de LIA-25 vive **solo** como env var en Render, jamás en código.
En la sesión del 2026-10-30 el usuario pegó su API key de Render en el chat — se le recomendó
rotarla y se borraron las copias locales.

Comprobación de salud de Lia sin credenciales reales: `POST /api/auth/login` con
`{phone:'+240111111111', password:<cualquiera>}` devuelve un JWT local (id `local-…`) que sirve
para llamar `/api/lia/status`; ese id no es UUID, por eso el chat de Lia omite la persistencia
en `lia_conversations` para usuarios locales.

Véase [[topologia-backend-y-builds]].
