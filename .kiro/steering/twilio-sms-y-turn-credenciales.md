---
inclusion: auto
name: twilio-sms-y-turn-credenciales
description: Las dos parejas de credenciales de Twilio que consume el API (SMS/OTP vs TURN), dónde se crean en el Console, datos verificados de la cuenta del usuario y por qué el agente no puede crearlas
---

**Twilio entra en este proyecto por dos caminos que piden credenciales DISTINTAS, y mezclarlos costó
varios turnos el 2026-11-04.** La ruta de SMS/OTP usa `TWILIO_ACCOUNT_SID` + `TWILIO_AUTH_TOKEN` +
`TWILIO_PHONE`; la ruta de WebRTC (`/api/turn-token`, para dar relay TURN/NTS) usa
`TWILIO_ACCOUNT_SID` + `TWILIO_API_KEY_SID` + `TWILIO_API_KEY_SECRET`. Por eso el error real era
`TURN token error: username is required` — no faltaba la cuenta, faltaba la **API key**. Medido además:
el servicio `egchat-api-xlxj` no tiene **ninguna** de las variables de Twilio (ver
[[push-voip-apns-estado]]), así que ninguno de los dos caminos funcionaba por ahí.

**Cuenta del usuario (ella la dio el 2026-11-04):** Account SID `AC84b8…` (completo solo en Twilio Console;
no se publica en el repo — GitHub Push Protection lo bloquea).
Buscado **literal** en todo el repo (sin excluir carpetas, excluyendo `node_modules`/`.git`): **0
coincidencias** — o sea su recuerdo de «Twilio ya estaba configurado antes» no es recuperable desde los
archivos locales; vive solo en el Console. Un string suelto que pegó después,
`FR4HPWPX8TMQJ7DCSCN2UW1H` (24 caracteres, mayúsculas+dígitos), **no encaja con ningún formato de
Twilio**, y la tabla de formas es la que resuelve esas dudas sin tocar secretos: SID de recurso = prefijo
de 2 letras + 32 (total 34, `AC`/`SK`/`MG`/`PN`…), API key secret = 40 mixto, Auth token = 32
mayúsculas+dígitos, número = `+`dígitos.

**Dónde se crean (ruta verificada en la documentación de Twilio, no supuesta):** Console →
*Settings → Account settings → API keys & auth tokens* → **Create API key** → *Friendly name* →
**Standard** (acceso completo, incluye NTS) o *Restricted* → *Next*. El **SID y el SECRET salen en la
pantalla siguiente y el secret se muestra una sola vez**. El Account SID y el Auth token maestro están en
esa misma página (*General credentials*, el ojo revela el token). No hay ningún interruptor que activar
para el Network Traversal Service: se crea el token bajo demanda (`/2010-04-01/Accounts/{Sid}/Tokens`) y
se cobra por uso, ~**$0,60/GB** relayado (centavos por llamada de audio; sube con vídeo). La documentación
pide **API key + secret** para los tokens NTS, no el par maestro.

**DECIDIDO 2026-11-04 (noche): el camino de TURN se CIERRA con Twilio.** El usuario dijo «twilio es pagable,
dame otro que sea gratuito» y el relay pasó a **Cloudflare Realtime TURN** (gratis hasta 1.000 GB/mes): ver
[[push-voip-apns-estado]]. **La tabla de 3 filas `TWILIO_*` que se le preparó esa tarde está anulada y no se le
vuelve a pedir ninguna.** Lo que queda vivo de esta memoria: el Account SID real, las rutas del Console, la
tabla de formas de los identificadores y el hecho de que SMS y TURN pedían parejas distintas — y el hecho de
que, al caer Twilio, el OTP de recuperación **se queda sin canal** (503 honesto; la alternativa propuesta al
usuario es email, y si la aprueba es tarea de la sesión de auth).

**How to apply:** (1) El agente **no puede** crear nada en el Console: el navegador incrustado de Qoder está
sin sesión y `console.twilio.com` devuelve la página de login — y no se le pide su contraseña (ver
[[usuario-nivel-delegacion]]). La entrega correcta es la tabla `CLAVE → valor` con las filas a pegar en
Render y el enlace directo de la pantalla. (2) Pedir **las tres de una vez** (`TWILIO_ACCOUNT_SID`,
`TWILIO_AUTH_TOKEN`, `TWILIO_PHONE`) porque con dos el SMS se queda sin remitente; la API key de NTS
(`TWILIO_API_KEY_SID`/`TWILIO_API_KEY_SECRET`) va después como limpieza de privilegios. (3) Si el OTP
devuelve `2121`/`21211`, es el `TWILIO_PHONE` (número que no es de la cuenta o sin capacidad de salida),
no el código. (4) Antes de afirmar que «Twilio está configurado», comparar los **nombres** de variable que
consume cada ruta: la misma cuenta puede estar montada bajo otras claves. Ver
[[render-api-env-vars]] y [[feedback-verificar-comandos-y-credenciales]].
