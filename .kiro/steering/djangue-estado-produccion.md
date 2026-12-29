---
inclusion: auto
name: djangue-estado-produccion
description: 07-11: Djangue desplegado en producción — esquema aplicado (7 tablas, 22 tandas antiguas), commit d7bfaa14 en xlxj y las 19 rutas responden 401 en vez de 404
---

El 2026-11-07 se aplicó en la base real el esquema de Djangue (`PEGAR_djangue_esquema.txt`): 7 tablas,
25 columnas en `djangue_groups`, 11 en `djangue_contributions`, 9 en `djangue_payouts`, 10 índices y
`chats.group_type` presente. Las 9 filas de control salieron como se esperaba.

**Despliegue (07-11):** commit `d7bfaa1` empujado a `DulceNdong/egchat-api@main` y `/health` de xlxj ya lo
sirve (`d7bfaa14`); las 19 formas de ruta (18 de `/api/djangue*` más `/api/upload/djangue-logo`) medidas contra
producción devuelven 401 sin token (antes 404). Falta la prueba con login real desde la app.

**Re-sondeado el 2026-11-10 con `/health` = `438a298f`:** `my-list`, `member-view`, `secretary-view`,
`ensure-chat` y `pay` siguen en 401. `/api/djangue/:id/contributions` da 404 **por diseño**: no es una ruta,
los aportes del turno vienen dentro del objeto del grupo y el cliente no la llama.

La foto de los datos que ya existían (diagnóstico de solo lectura, mismo día):

- **22 grupos, 24 miembros**, todos `active` y con `turn_order` puesto (0 sin turno).
- **0 grupos sin monedero**: `djangue_wallets` ya tiene fila para cada uno, no hay que sembrar nada.
- **0 aportes y 0 entregas**: nunca se cobró ni se pagó por estas tandas.
- **Los 22 grupos tienen `chat_group_id` nulo**: el chat del djangue nunca se vinculó (probablemente el
  alta antigua insertaba en `groups` y la tabla real es `chats`). El cliente tolera el nulo —muestra
  «Chat no disponible»— y `POST /api/djangue/:id/ensure-chat` es lo que lo resuelve.

`djangue_members` tiene 7 columnas: `id, group_id, user_id, turn_order, status, joined_at, role`. La
séptima es `role` (inofensiva) y **no existe `turn_number`**, así que el disparador de sincronización que
trae el pegado queda inerte; la columna viva es `turn_order`.

**Why:** el esquema se creó con dos formas históricas (`turn_order` en el repo del API, `turn_number` en
`djangue_tables_only.sql` del móvil) y la forma real solo se supo midiendo; además había datos previos que
no se pueden recrear.

**How to apply:** al verificar en producción, usar solo conteos agregados, nunca listar nombres ni
teléfonos. Si una tanda muestra «Chat no disponible», el arreglo es `ensure-chat`, no volver a pegar el
esquema. Relacionado: [[hoja-ruta-por-partes]], [[topologia-backend-y-builds]].
