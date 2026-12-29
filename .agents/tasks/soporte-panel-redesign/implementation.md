# Soporte panel redesign — implementación (paso 1)

## Cambios

### `/Users/raymonreddintone/egchat-api-entrega/index.js` (NO commiteado)
- Nueva ruta `GET /api/admin/users/:userId` junto a `/api/admin/reports` (~línea 10538):
  protegida por `x-admin-key` (o `?key=`) vía `isAdminKeyValid`, devuelve
  `id, full_name, phone, avatar_url, role, online_status` de la tabla `users`
  (`.maybeSingle()`, 404 si no existe, 403 sin clave).
- CORS: `x-admin-key` ya estaba en `allowedHeaders` (el fix del error del usuario
  no se rompió). Añadido `'PATCH'` a `methods` — faltaba y el panel cambia estados
  con `PATCH /api/admin/reports/:id`.

### `/Users/raymonreddintone/egchat-mobile-work/admin-panel/index.html` (rediseño completo)
- Layout: sidebar (Dashboard / Reportes con contador de pendientes / Usuarios placeholder),
  header con gradiente #00c9a7→#0066ff + logout, fondo #f8fafc, cards de estadísticas
  grandes con iconos emoji.
- Al cargar reportes: fetch de `GET /api/admin/users/:id` para reportado y reportante,
  cacheado por userId dentro de la sesión (mapa + dedupe de peticiones en vuelo).
  Muestra avatar circular 40px (imagen o iniciales sobre color derivado del id),
  nombre completo y teléfono en vez de UUIDs.
- Filas expandibles: clic abre el detalle con foto+nombre+teléfono de ambas partes
  (+ rol y estado online), motivo completo y detalles, fecha/hora, ID del reporte
  en pequeño, y botones grandes «Marcar en revisión» / «Resolver» / «Descartar».
- Badges suaves: open→Pendiente (amarillo), reviewing (azul), resolved (verde),
  dismissed (gris). Botón del estado actual queda deshabilitado.
- Búsqueda por nombre/teléfono/motivo/detalles + filtro por estado
  (todos/pendiente/en revisión/resuelto/descartado).
- Credenciales sin cambios: `soporte-tecnico` / `soporte2026` (hashes SHA-256
  verificados en cliente) y `x-admin-key` en localStorage (`egchat_admin_sesion`).

## Verificación ejecutada
- `node --check /Users/raymonreddintone/egchat-api-entrega/index.js` → exit 0.
- `<script>` extraído del HTML y `node --check /tmp/panel_script.js` → exit 0.
- Ejecución del script completo en VM sandbox con DOM/ls stubs → sin errores.
- Parse HTML (html.parser) → sin errores de anidado.

## Nota
Sin deploy ni push en esta fase. La ruta nueva de usuarios necesita que el API
se despliegue para que el panel en producción la vea.
