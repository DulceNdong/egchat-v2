---
inclusion: auto
name: routes-huerfanos-refactor-abandonado
description: Los 8 ficheros egchat-api-entrega/routes/*.js no se montan ni son montables (3 no parsean, piden pg y 14 tablas ausentes); el bloqueo de la puerta (/api/me/role y users.role) ya se cerró y queda pendiente la capa de negocio
---

Medido el 2026-11-06 contra el árbol que despliega (`egchat-api-entrega`, commit `fb6eaff`). Los 1626 líneas de
`routes/{avatar,company,merchant,official,provider_dashboard,roles,services,wallet_extended}.js` **no las monta nadie**:
no hay un solo `require('./routes/…')` en `index.js`. No es un olvido que se arregle añadiendo `app.use()`:

- `merchant.js`, `services.js` y `wallet_extended.js` **no son JavaScript válido** (anotaciones TS tipo
  `const params: any[]`); `node --check` los rechaza, así que petarían al requerirlos.
- Todos ellos van contra `globalPool`/`require('pg')`, y `index.js` **no crea ningún pool** (`app.set('globalPool'…)`
  no existe; solo hay `app.set('trust proxy', 1)`). El backend vivo habla con la base por PostgREST con `supabase`.
- De las 15 tablas que consultan, solo `service_orders` existe en la copia con forma de producción
  (`egpay_chat_borrar` ← `egpay_secuencia` ← `egpay_pruebas`): faltan `merchant_products`, `merchant_orders`,
  `merchant_payouts`, `service_providers`, `provider_staff`, `company_*` (5), `user_roles`, `user_permissions`,
  `role_permissions`, `wallet_transactions`.

**El defecto de raíz (corregido el mismo 06-11 tras re-medir): no es que vean ceros, es que nadie llega ahí.**
`GET /api/me/role` **sí está escrito**, pero solo dentro de `routes/roles.js` — otro huérfano (ningún
`require('./middleware/…')` tampoco). Medido en la pila de ensayo con token válido: `/api/me/role`,
`/api/users/me/role` y `/api/roles/me` dan **404** los tres, y en `users` **0** de las columnas
`role`/`account_type`/`is_verified`.
El único acceso del menú a todo el área de negocio es «Cuenta Oficial»
([App.tsx:4028](file:///Users/raymonreddintone/Desktop/EGCHAT_NATIVA/egchat-v2/App.tsx#L4028)), condicionado a
`userRole.isAtLeast('official') || hasPermission('services.view_orders')`, y `useRole` pide `GET /api/me/role`
([useRole.ts:54](file:///Users/raymonreddintone/Desktop/EGCHAT_NATIVA/egchat-v2/src/hooks/useRole.ts#L54)) — ruta que no
existe en el backend, y además no puede responderse: `users` **no tiene columna `role`, `is_verified` ni permisos** en la
copia con forma de producción. El hook cae al `catch`, el rol se queda en `'user'` para todo el mundo, incluido el dueño,
y la entrada nunca se pinta. Los `setX([])` de
[MerchantDashboard.tsx:84](file:///Users/raymonreddintone/Desktop/EGCHAT_NATIVA/egchat-v2/src/views/MerchantDashboard.tsx#L84)
existen, pero quedan tapados por lo anterior. Los casos `merchant`/`provider`/`director` de
[App.tsx:4080](file:///Users/raymonreddintone/Desktop/EGCHAT_NATIVA/egchat-v2/App.tsx#L4080) son ramas muertas: ningún
`menuItems` produce ya esos ids.

**Why:** es el rastro de un refactor abandonado que daba por hecho un backend con `pg` directo, un esquema de comercio
que nunca se migró y un RBAC que nunca tuvo columnas donde apoyarse. Confundirlo con «rutas sueltas sin montar» lleva a
un despliegue que revienta al requerir.

**Cómo aplicarlo:** no montar esos ficheros tal cual. El orden real es (1) modelo de rol mínimo —columna en `users` +
`GET /api/me/role`— para que la puerta exista, y solo después (2) las pantallas, que al destaparse mostrarán los 404 que
hoy no se ven. Merchant/proveedor de verdad es un lote nuevo (esquema + endpoints sobre `supabase` + datos reales), no
un parche. Las comprobaciones de tablas hay que rehacerlas contra la base real antes de afirmar nada en producción — ver
[[produccion-sin-via-de-ejecucion-propia]] y [[hoja-ruta-por-partes]].

**Paso 1 ejecutado el 2026-11-06.** En PRODUCCIÓN (`Egchat-nativa / main`) ya existen `users.role` (`text not null
default 'user'`) y la constraint `users_role_check` con los 7 valores del enum; el usuario las pegó desde el SQL Editor.
Nadie tiene rol distinto de `user` todavía (`where role <> 'user'` → 0 filas), y el `UPDATE` por `phone` falló en
silencio por el formato: **grant por `id`**, que se ve entero en el Table Editor. El endpoint está escrito en el árbol de
entrega (+29 líneas, ruta 237→238) y medido en la pila de ensayo: 401 sin token, 200 con rol mínimo para usuario
inexistente y para base **sin** la columna (esa rrama se prueba en una torre aparte: `up_role_previa.sh`, PostgREST 3050
← proxy 3051 ← API 5015 sobre la copia `egpay_role_previa`), los 7 roles con su mapa exacto, y `users_role_check`
rechazando un rol inventado. La puerta de `App.tsx:4028` se abre desde `official` hacia arriba. Ver
[[entorno-pruebas-egpay]].

**Desplegado el mismo 06-11:** `c16afd0` está en `origin/main` y `GET /api/me/role` responde **401 sin token** en
`xlxj` (las rutas inventadas dan 404, así que el 401 prueba que está registrada). El dueño ya tiene rol: `users` de
producción tiene 1 fila con `role='super_admin'` (`e3118f32-…`, `+240555570323`, REDDINGTON), concedida con orden
nominal suya tras localizarla por `id`.

**Efecto colateral medido, es un defecto aparte:** ese usuario tiene **dos cuentas** — `+240555570323` y `555570323` —
porque `auth/register`/`auth/login` no normalizan el prefijo, así que el mismo número crea identidades, monederos y
chats separados (en la lista de producción salían también dos filas de «MIGUEL PRIMO NVONO BIKORO»). Al conceder
roles hay que decidir a cuál de las dos se da, y la comprobación `where role <> 'user'` no distingue cuentas
hermanas. Queda pendiente normalizar el teléfono.
