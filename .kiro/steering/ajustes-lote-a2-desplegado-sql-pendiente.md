---
inclusion: auto
name: ajustes-lote-a2-desplegado-sql-pendiente
description: Ajustes A2 cerrado en base el 07-11 — las 7 filas del pegado salieron verdes (cuentas_ya_borradas=1); backend desplegado; quedan photo_/status_visibility solo guardadas y la parte de cliente
---

Estado del paso «ajustes» de la hoja de ruta, medido el **2026-11-06**:

- **Código desplegado:** `f3db052` en `DulceNdong/egchat-api@main`, servido por `xlxj`
  (`/health` → `commit: f3db052e`). Las seis rutas que la app ya llamaba y devolvían 404
  existen ahora: `/api/auth/privacy` (GET/PATCH), `/api/auth/read-receipts`, `/api/auth/sessions*`
  (register, heartbeat, lista, `all-except-current`, `:sessionId`), `/api/contacts/blocked`,
  `/api/auth/request-data-export` y `DELETE /api/auth/delete-account`.
- **La base de producción aún NO tiene los objetos** (`user_preferences`, `device_sessions`,
  `data_export_requests`, `users.deleted_at`, ni las columnas de fondo del Lote A1). Hasta que el
  usuario pegue el DDL, los ajustes siguen sin persistir en el móvil. El código tolera la ausencia:
  las lecturas se van por el default y el comportamiento es el de antes del despliegue, así que
  **desplegar antes que el SQL es seguro** — pero no es «terminado».
- **Secuencia de tres pegados preparada, ensayada en `egpay_limpia` y entregada por portapapeles**
  (archivos en `~/egpay-pruebas`): 1º `PEGAR_sondeo_A2.txt` (7 filas `medida | valor`, solo lectura:
  existencia de las tablas + rastro de la cuenta de prueba), 2º `PEGAR_A1_A2_v2.txt` (130 renglones,
  A1+A2 juntos con **una sola rejilla de 9 filas**, idempotente y re-pegable), 3º
  `PEGAR_limpieza_cuenta_prueba.sql`. El 3º va el último porque consulta `users.deleted_at`, que crea
  el 2º. A 18:45 del 6-nov el usuario **todavía no había pegado el 1º**.

**Qué preferencias mandan de verdad y cuáles no (decisión tomada al medir, no olvido):**

- `last_seen_visibility` y `read_receipts_enabled` **sí se obedecen**: la visibilidad se aplica en
  `/api/chats/:chatId/participants` (único punto medido donde `last_seen` salía a otros usuarios;
  `nadie` → null, `contactos` → solo si el que mira lo tiene en su agenda) y las confirmaciones en
  `applyChatRead` (con ellas apagadas el mensaje ajeno queda `sent`, aunque al lector se le limpie el
  badge). Probado vivo con dos usuarios de prueba.
- `photo_visibility` y `status_visibility` **solo se guardan**: exigirlos obligaría a recorrer todas
  las rutas que devuelven `avatar_url` y las de momentos/estados, y los estados son el siguiente paso
  de la hoja de ruta. Queda como hueco declarado, no como trabajo hecho.
- `DELETE /api/auth/delete-account` es **borrado lógico con guarda de saldo**, nunca físico: el candado
  `ledger_journals_immutable` impide borrar o reasignar un asiento y `ledger_entries` es `RESTRICT`.
  El borrado físico de un usuario con movimientos es imposible por diseño.

**Parte de cliente todavía abierta** (lo que toca comprobar antes de dar «ajustes al 100%»): si
`app/ajustes/dispositivos.tsx` y `app/_layout.tsx` llaman de verdad a `registerSession`/`heartbeatSession`
y escuchan `session_revoked`, y si Privacidad rehidrata desde `GET /api/auth/privacy` al abrirse (hoy solo
lee AsyncStorage). Los demás menús de Ajustes (tema, idioma, notificaciones, almacenamiento, copias) siguen
solo locales — medido, no arreglado.

**Why:** el usuario pidió el trabajo por partes y «primero resuelve todos los problemas»; dar Ajustes por
terminado con el DDL sin pegar sería mentirle, y darlo por terminado sin la enforce de `photo_visibility`
sería volver a entregar un selector decorado, que es justo el defecto que este lote venía a cerrar.

**Actualización del 2026-11-06 (cierre del bloque):** el **índice único de A1-b sí está aplicado en
producción** — la autocomprobación devolvió `indice_unico=1`, `parejas_duplicadas=0`, 82 filas de
participantes, 0 sin pareja y 0 con fondo guardado, así que el 500 de `onConflict` ya no puede darse.
El cliente de ajustes se empujó como `09cf51cd` en `origin/mobile` (rebase sobre los 3 commits de la
otra sesión; `tsc --noEmit` limpio en los 4 archivos propios; los errores preexistentes de
`egchat-api/index.js` no se tocaron). Lo que sigue **sin confirmar** es el DDL de las tablas de A2
(`user_preferences`, `device_sessions`, `data_export_requests`, `users.deleted_at`): a las 18:45 del
6-nov el primer pegado de la secuencia no se había ejecutado, y no hay captura posterior que lo
desmienta. El dueño ya tiene `role='super_admin'` por `id`.

**Cierre del 2026-11-07:** el usuario pegó `PEGAR_ajustes_A2.txt` (40 líneas, SHA `1e787b28a860`) en
producción y las 7 filas salieron exactas: `preferencias_columnas` 6 de 6, `sesiones_columnas` 10 de 10,
`sesiones_indice_unico` 1, `exportacion_columnas` 6 de 6, `usuarios_deleted_at` 1, `indices_nuevos` 3 de 3,
`cuentas_ya_borradas` 1 (una cuenta ya tenía `deleted_at`, coherente con la limpieza del incidente). Con
eso el DDL de A2 deja de estar pendiente.

**How to apply:** al retomar ajustes, preguntar primero por los valores del sondeo (sin ellos no se sabe si
la base ya cambió), y no volver a afirmar que «las rutas ya funcionan en el móvil» sin el SHA del pegado 2
ejecutado. Para la mecánica del incidente de producción asociado ver
[[sandbox-arrancar-api-sin-upstream-es-produccion]], y [[entrega-sql-por-portapapeles]] para el formato de la
entrega. Relacionado con [[hoja-ruta-por-partes]] y [[huecos-medidos-fuera-del-cartera]].

**Actualización del 2026-11-07:** el pegado único `PEGAR_ajustes_A2.txt` (40 líneas, SHA-256
`1e787b28a860`, autocomprobación de 7 filas) se re-entregó por portapapeles justo después de cerrar el
lote 4 de mensajes; sigue **sin pegar**: él respondió pidiendo que el agente lo ejecutara en el editor y
no hay vía (ver [[produccion-sin-via-de-ejecucion-propia]]). Valores esperados de las 7 filas:
`preferencias_columnas` 6 de 6, `sesiones_columnas` 10 de 10, `sesiones_indice_unico` 1,
`exportacion_columnas` 6 de 6, `usuarios_deleted_at` 1, `indices_nuevos` 3 de 3, `cuentas_ya_borradas` 0.
