---
inclusion: auto
name: mensajes-lote-4-desplegado-sql-pendiente
description: Lote 4 de mensajes cerrado el 07-11 — backend 13b5cabf en xlxj y DDL pegado en producción con las 9 filas verdes (foraneas_reaccion 2 de 2) tras corregir el choque text/uuid
---

Estado del **lote 4 de mensajes**, medido el **2026-11-06**:

- **Backend desplegado:** `13b5cabf` en `DulceNdong/egchat-api@main`, servido por `xlxj`
  (`/health` → `commit: 13b5cabf`). Contiene además lo de la otra sesión (`GET /api/me/role`).
- **Medido antes de subir:** 47 comprobaciones en una torre aislada (`up_msg4.sh`:
  PostgREST 3050 ← proxy 3051 ← API 5020 sobre `egpay_msg4`, copia de `egpay_limpia`), 47 correctas.
  Incluye 401 sin token, 403 para miembros/ajenos, 400 para roles y plazos inválidos y 404 para
  enlaces malos.
- **Rutas que la app ya llamaba y devolvían 404, ahora reales:** `PATCH /api/chats/:id`
  (renombrar), `POST /api/chats/:id/leave`, `DELETE /api/chats/:id/participants/:userId`,
  `PATCH …/participants/:userId/role`, `PATCH …/settings` (solo `broadcast_mode`),
  `POST …/invite-link` + `POST /api/chats/join`, `PATCH …/ephemeral`,
  `GET/POST/DELETE /api/messages/:id/reactions`, `GET …/receipts`, `GET /api/messages/search`,
  `PATCH /api/messages/:id`. `POST /api/user/avatar` **ya existía**: el duplicado se retiró.
- **Decisiones de diseño que no se ven en el código:** los efímeros se aplican **al leer** (el plazo
  vive en `chats.ephemeral_seconds`, vale para todos y no depende de que el emisor lo configure); la
  búsqueda y los acuses se limitan a los chats donde participo; los acuses salen de
  `message_reads.last_read_message_id`/`read_at`, no de una fila por mensaje.
- **Esquema con trampa:** `messages.chat_id` y `chat_participants.chat_id` **no declaran FK** a
  `chats`. Borrar un chat deja mensajes y participaciones huérfanos. Por eso `leave` limpia
  `messages` cuando el grupo se queda sin nadie; cualquier limpieza de fixtures debe borrar
  participantes y mensajes **antes** que el chat.
- **DDL aplicado el 07-11:** el pegado original (`PEGAR_mensajes_4.txt`, 122 líneas) falló en producción
  con `42804`: `message_reactions.message_id` era `text` y `messages.id` `uuid`. La versión corregida
  `PEGAR_mensajes_4_fix.txt` (135 líneas, SHA-256 `138a92ee72e9`) convierte la columna a `uuid` solo si
  todas las filas parsean, y crea la FK solo si el tipo cuadra; validada en local con filas válidas y con
  una malformada, e idempotente. Pegada en producción: las 9 filas salieron exactas, `foraneas_reaccion`
  **2 de 2** (no había filas malformadas). Crea `message_reactions`, `chats.broadcast_mode`,
  `chats.ephemeral_seconds`, `chats.invite_token`, `messages.edited_at` y dos índices.

**Why:** la app anunciaba «has salido del grupo» y «admin asignado» sin que el servidor hiciera nada,
porque `fetch` no lanza con un 404 y el cliente solo comprobaba excepciones. Cerrar el lote exige
código y base; con el DDL sin pegar, reacciones, ajustes del grupo, enlace de invitación y efímeros
responden 500 aunque el resto del chat funcione.

**How to apply:** no dar mensajes por terminado hasta leer la rejilla de 9 filas del pegado. Las
lecturas de los caminos que ya existían usan `select('*')` a propósito, así que desplegar antes del
DDL es seguro y no deja la pantalla de mensajes vacía — pero los endpoints nuevos sí dependen de sus
columnas. Antes de tocar el borrado de chats, recordar que no hay FK de cascada. Ver
[[entorno-pruebas-egpay]] para la torre y [[entrega-sql-por-portapapeles]] para el formato.
