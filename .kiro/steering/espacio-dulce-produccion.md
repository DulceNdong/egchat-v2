---
inclusion: auto
name: espacio-dulce-produccion
description: Estado real de Espacio Dulce en producción al 2026-11-11 — tablas, moment_likes sin id, bucket stories vivo y qué falta probar
---

Espacio Dulce (moments) corre sobre el proyecto Supabase `fqfxtjnfhvpggssbymdn`, el mismo del API y de la app ([[topologia-backend-y-builds]]).

- Las tablas `moments`, `moment_comments`, `stories` existen y `moments` tiene `images`/`videos`. El lote E1 (05-11) **no las creó desde cero**: ya había tablas del viejo `EJECUTAR_TODO_EN_UN_PASO.sql`, y `create table if not exists` no reformó las que existían. Trampa general: pegar E1 sobre una base parcial deja huecos de columnas que el DDL del repo no repara.
- `moment_likes` **no tiene columna `id`**: nació con PK compuesta `(moment_id, user_id)`. El API pedía `id` y por eso el like fallaba en producción (primer toque con contador 0, segundo con error). Arreglado en código y no con DDL (commit `b734ef0`, desplegado el 11-11; `/health` = `b734ef01`): la clave real es el par y añadir `id` habría sido una mutación innecesaria.
- Bucket `stories` existe y está en uso: archivos reales `stories/<userId>/<timestamp>.jpeg` desde el 21-10 con `cache-control 86400` y lectura pública 200. Su SQL de creación **no está en el repo de entrega** (solo en `egchat-v2-temp/`), así que no asumir que una migración del repo lo recrea.
- La prueba en dispositivo no exige OTA nueva: el árbol OTA está en `a4f49d79` (09-11) y `moments.tsx` no cambia desde `b7637585` (04-11).
- `/api/channels` da 404 y da igual: el cliente no la llama (ver [[routes-huerfanos-refactor-abandonado]]).

**Why:** el estado de la base no coincide con el DDL del lote, y el fallo se disfrazaba de "like que no cuenta" en vez de error de columna.

**How to apply:** antes de tocar Espacio Dulce, medir contra producción qué columnas existen de verdad ([[sondas-supabase-sin-sesion]]); si el código puede usar la clave real existente, corregir código antes que pedirle SQL. Lo único pendiente al 11-11 es la prueba del flujo por el usuario en el iPhone (texto, foto, like doble, comentario, refresco, borrado).
