# Revisión — Panel admin/soporte (commit c7a3ffe4, rama mobile en ~/egchat-mobile-work)

## Alcance del commit
5 ficheros, todos propios del panel:
- `admin-panel/index.html` (nuevo, 337 líneas, fichero canónico)
- `public/admin/index.html` y `egchat-mobile/public/admin/index.html` (copias byte a byte idénticas al canónico, verificadas con `diff`)
- `vercel.json` y `egchat-mobile/vercel.json` (una línea cada uno: rewrite `/admin` → `/admin/index.html`, colocado **antes** del catch-all `/(.*)`, así que la ruta gana)

No arrastra ficheros ajenos ni trabajo de otras sesiones.

## Comprobaciones del diff

**Sin framework ni dependencias.** Un solo `<style>` y un solo `<script>` inline; cero `<script src>`, cero imports, cero `node_modules`, cero React/Vue/Angular. Vanilla JS en IIFE con `'use strict'`.

**Contraseña no aparece en claro.** El fichero guarda solo dos hashes sha256:
- `USER_HASH = e04da2eb…` = sha256("soporte-tecnico") — verificado con `shasum -a 256`.
- `PASS_HASH = d4fd1392…` = sha256("soporte2026") — verificado igual.
Grep de `soporte2026` en el fichero: 0 coincidencias. El login compara `sha256hex(u)/sha256hex(p)` contra esos hashes.

**La implementación sha256 embebida es correcta.** Se extrajo la función del HTML y se contrastó con `crypto` de Node sobre 4 entradas (incluida una con ñ multibyte): 4/4 OK. El padding (l+9 redondeado a 64, longitud en bits en la última palabra) es el estándar y soporta UTF-8 vía TextEncoder.

**HTML válido y auto-contenido.** Parse con `html.parser` de Python: 0 errores de anidado, 0 etiquetas sin cerrar; `<!DOCTYPE html>`, `lang="es"`, charset UTF-8, viewport. Autocierre correcto (`</html>` presente en el fichero real).

**Contrato con el API.** `API = https://egchat-api-xlxj.onrender.com`; GET `/api/admin/reports` con header `x-admin-key`; PATCH `/api/admin/reports/:id` con `{status}` mapeado a `reviewing/resolved/dismissed` (el `normEstado` traduce las etiquetas en español a los valores del API). Codificación defensiva: `encodeURIComponent(id)`, escape HTML (`esc()`) en todos los campos renderizados de los reportes (evita XSS desde datos del servidor).

**Sesión y x-admin-key en localStorage** (clave `egchat_admin_sesion`, base64), tal como pedía la tarea. El panel exige usuario y contraseña en cada visita: la clave guardada solo se precarga en el campo, no reabre el panel.

**Diseño:** español, responsive (max-width, flex-wrap, overflow-x en la tabla), degradado `#00c9a7 → #0066ff` en `--g/--b` y `linear-gradient(135deg,var(--g),var(--b))`.

## Nota (no bloqueante, dentro del trade-off aprobado)
La autenticación es cliente-side: el fichero es público en `/admin` y el hash de la contraseña es visible para quien descargue el HTML (atacable por fuerza bruta). El acceso real a los datos sigue protegido por el `x-admin-key`, que no viaja en el fichero. Es exactamente el diseño que la tarea aprobó, así que no es un hallazgo.

## Evidencia del coder
El mensaje del commit registra: contraste del sha256 del panel con Node (7/7), `node --check` del JS, JSON de ambos vercel.json válidos, HTML parse OK, sin contraseña en claro, y contrato medido contra producción (GET 403 sin clave). Yo re-verifiqué de forma independiente los puntos críticos (hashes, implementación sha256, HTML, identidad de copias, rewrites) sin re-ejecutar suites.

## Veredicto
Sin bloqueos. El cambio cumple la tarea: panel estático auto-contenido, credenciales hasheadas, contrato GET/PATCH con x-admin-key, ruta /admin en ambos vercel.json, y el commit no arrastra nada ajeno.
