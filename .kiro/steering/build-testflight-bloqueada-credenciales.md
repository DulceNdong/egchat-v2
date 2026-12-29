---
inclusion: auto
name: build-testflight-bloqueada-credenciales
description: iOS de EGCHAT: capacidades/ASC key y perfiles viejos (126, 2026-11-03); el 09-11 las credenciales se resolvieron y el nuevo freno es la cuota Free de builds en la nube
---

**Restrición dura (verificada 2026-11-03, tres veces):** con la App Store Connect API key que EAS tiene guardada, `eas-cli` **no puede** (a) enlazar identificadores de capacidad — imprime `Skipping capability identifier syncing because the current Apple authentication session is not using Cookies` — ni (b) activar capacidades nuevas en un App ID: Apple responde 400 `Unexpected or invalid value at 'data.relationships.bundleIdCapabilities.data.[0].attributes'`, y pasó igual con `APP_GROUPS` y con `USERNOTIFICATIONS_COMMUNICATION`. Consecuencia práctica: **ningún target de extensión debe llevar entitlements nuevas** hasta que la capacidad exista en el portal de Apple. El App ID de la NSE, `com.jallzstores.egchat.EGChatNotifService` (id portal `U2NMDHWU92`), se registró ese día y quedó sin capacidades.

**Segunda trampa, la que mata los reintentos:** cuando Apple responde 500 (durante la mañana del 2026-11-03 fue intermitente y constante), eas-cli imprime `Skipping Provisioning Profile validation on Apple servers … Continuing with local validation result` y **reutiliza el perfil guardado sin leer su contenido**. Relanzar el build es inútil hasta borrar ese perfil en la web: `https://expo.dev/accounts/dutti98/projects/egchat-frontend/credentials` → iOS → target `EGCHAT` (`com.jallzstores.egchat`) → *Provisioning profile* → Remove (**no** tocar el Distribution certificate, es el que firma las builds ya subidas). `eas credentials` es solo interactivo y no tiene `--json`, así que no hay vía no interactiva para inspeccionar o invalidar un perfil.

**Tercer intento, ya con el portal corregido (13:42): idéntico fallo y el MISMO nombre de perfil** (`…2026-11-01T11:40:19.166Z`). Eso cierra la duda: re-enlazar App Groups en Apple **no** basta mientras EAS conserve el perfil viejo; el único camino es borrarlo en expo.dev. Además, en esa fase Apple volvió a dar 500 intermitentes, que es justamente lo que activa el «continuing with local validation result».

**Única alternativa si el botón no aparece:** envolver `eas credentials` en una pseudo-terminal de macOS (`script -q /dev/null eas credentials -p ios`) para poder navegar el menú interactivo; advierte de antemano que ese flujo puede pedir el 2FA de Apple, así que es plan B, no plan A.

**Cómo aplicarlo:** antes de lanzar otro build tras cualquier cambio de capacidades en Apple, comprobar en el log que EAS **genera** un perfil con marca de tiempo del día; si el nombre del perfil sale con fecha antigua, parar y pedir el borrado — no quemar más builds (cada una cuesta ~4 min de EAS y ~6 min de credenciales).

**RESUELTO el 2026-11-03 14:13 — el borrado es la palanca, y funciona.** El usuario borró el perfil guardado en expo.dev (certificado intacto) y el siguiente build salió: `✔ Created Apple provisioning profile` en vez de reutilizar, perfil nuevo `K3SL6WH7M7` creado `2026-11-03T13:02:44`, y build `2d9385a8` **FINISHED** en ~11 min. El IPA firmado lleva `com.apple.security.application-groups = [group.com.jallzstores.egchat]`, `com.apple.developer.usernotifications.communication = true` y `aps-environment = production`; las dos appex embebidas en `CFBundleVersion 126` (Apple exige que el número del bundle anidado coincida con el de la app).

**Por qué el borrado era obligatorio (leído en el fuente de eas-cli 27.2.0):** en `--non-interactive`, si la validación contra Apple lanza excepción —los 500 de App Store Connect— el código pone `areBuildCredentialsSetup = true` y devuelve las credenciales almacenadas tal cual (`SetUpProvisioningProfile.js`, líneas 65/67/73). Con el perfil borrado, `validateProvisioningProfileAsync` corta antes de llamar a Apple por falta de `provisioningProfile` (`validateProvisioningProfile.js:16`) y el flujo cae en la rama de creación (línea 84). **Relanzar sin borrar es siempre inútil**, aunque el portal de Apple esté correcto.

**Anomalía de linaje que conviene recordar:** la build 125 se compiló desde `3d9f981f`, un commit **que no está en `mobile`** (cuelga de `e0f5a4eb` y solo subía el número a 125 e incorporaba el reintento de arranque frío en `app/_layout.tsx`). Compilar desde el tip de `mobile` sin arrastrar ese contenido re-regresaba el bug del llamante que sigue sonando; ya está incorporado en `844a79a2`.

**RECURRENCIA 2026-11-07 (build local, dos intentos fallidos):** el perfil regenerado el 2026-11-04
(`*[expo] com.jallzstores.egchat AppStore 2026-11-04T18:32:52.675Z`) tampoco lleva App Groups ni
Communication Notifications — xcodebuild lo rechaza en los 3 targets. Además, el certificado que
xcodebuild elige es el **revocado del llavero login** (`Apple Distribution`, serie `52069A83`, hash
`DD33FE81`), no el `iPhone Distribution` válido que EAS importa al keychain temporal. Doble palanca:
**Cierre del 2026-11-09:** (1) **HECHO** — el usuario dijo «borra el certificado revocado del llavero»
y `DD33FE81` se eliminó del login keychain (el clasificador exige esa frase nominal; una petición de
otra sesión no lo desbloquea). (2) **PENDIENTE** — el borrado del perfil en expo.dev: la TUI navegada
bajo expect llegó a la confirmación «Delete the provisioning profile…? (Y/n)» y el clasificador la
bloqueó (`Secret-Store Writes`) porque solo el usuario puede nombrar el perfil. El gesto pending son
**3 clics**: https://expo.dev/accounts/reddington120/projects/egchat-frontend/credentials → iOS →
*Provisioning profile* → **Remove** en **EGCHAT, EGChatNotifService y EGChatShare**, sin tocar el
Distribution certificate. Tras el «ya» del usuario, la sesión `b35c2252` lanza el cloud build **143**
(reddington120, 14 libres) y el submit. El App ID **sí** tiene ambas capacidades (el perfil development
del 16-oct lleva groups + comm=True), así que regenerar el perfil borrado debería incluirlas.
La TUI `credentials:configure-build` dice «All credentials are ready» porque solo valida expiración,
no entitlements ni OCSP — no fiarse de ese veredicto.

**CIERRE 2026-11-09: credenciales RESUELTAS, el bloqueo pasó a ser la cuota del plan Free.**
El usuario corrió él mismo en su Terminal `npx eas-cli@latest build --platform ios --profile testflight` y ahí
sí se dibujaron los prompts; mi shell no tiene TTY y el CLI se quedaba mudo tras «Using remote iOS credentials».
Respondió Y a certificado y Y a perfil:
- Certificado de distribución nuevo, serie `57869D9C3F1E75E62C84DDCD55EBE718`, expira el 09-11-2027, equipo XU6YD7ZJ2K.
- Perfil `46DFNB9V93`, activo, para EGCHAT, EGChatNotifService y EGChatShare.

Con eso desaparece la palanca de borrar perfiles en expo.dev: no volver a pedirla.
**Bloqueo inmediato siguiente:** `reddington120` agotó las builds iOS del plan Free del mes
(«This account has used its iOS builds from the Free plan this month», renueva el **2026-12-01**), así que
`eas build` en la nube no arranca ni con credenciales válidas. Salida sin coste: build **local**
(`--local`, ver [[eas-build-workspace-mechanics]]); el submit a TestFlight no consume esa cuota. La
única vía de pago que ofrece el propio CLI es `eas billing:subscribe starter --account reddington120`;
se prefirió el build local. El usuario pegó él la salida del CLI (incluido el `setlocale: LC_CTYPE` de
su bash) y no hace falta pedirle más: el siguiente paso suyo es solo instalar desde TestFlight.

**CAMBIO DE PROYECTO A LA ORGANIZACIÓN (2026-11-09, orden «usa esta organizacion»).** Para esquivar la
cuota Free de `reddington120` se pasa el build al proyecto `@reddington120s-organization/egchat`
(`projectId 6ec282e1-bbe9-4f66-98ba-8ece54592e47`), que el usuario confirmó con «All credentials are ready
to build @reddington120s-organization/egchat». `app.json` quedó con `slug: egchat`, `owner:
reddington120s-organization` y `updates.url` = ese projectId. Canal y rama `testflight` creados allí por el
propio `eas build`. **Bloqueo nuevo, específico de este proyecto:** el target principal sí tiene
credenciales, pero `EGChatNotifService` y `EGChatShare` **no tienen certificado ni perfil asignados** en la
organización; en `--non-interactive` eso corta con `Distribution Certificate is not validated for
non-interactive builds` y luego `Failed to set up credentials / Run this command again in interactive mode`
(`SetUpDistributionCertificate.runNonInteractiveAsync` lanza `MissingCredentialsNonInteractiveError`
cuando el target no tiene cert). Salida: **una sola corrida interactiva** en su Terminal (ver
[[usuario-nivel-delegacion]]) con `npx eas-cli build --platform ios --profile testflight`; los prompts son
todos sí por defecto: `Would you like to proceed?` → Enter (árbol sucio, continúa sin commitear),
`Reuse this distribution certificate?` → Enter, `Would you like to reuse the original profile?` → Enter.
Si aparece el multiselect de revocar certificados, Enter sin marcar nada. El mensaje «All credentials are
ready to build @org/egchat (com.jallzstores.egchat)» que él pegó traía **un solo bundle id en paréntesis**:
venía de un árbol sin extensiones (los builds 141/142 de ese proyecto son SDK 53, de otro checkout), así
que no probaba nada sobre las extensiones.

Ver [[notif-foto-ios-cadena-real]], [[eas-build-workspace-mechanics]], [[topologia-backend-y-builds]] y [[eas-submit-testflight]].
