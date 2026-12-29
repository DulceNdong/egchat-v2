---
inclusion: auto
name: sandbox-arrancar-api-sin-upstream-es-produccion
description: El .env de egchat-api apunta al Supabase REAL; arrancar `node index.js` a mano (sin SUPABASE_URL local) escribe en producción, y el candado del libro hace ese daño irreversible
---

`/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/egchat-api/.env` lleva `SUPABASE_URL=https://fqfxtjnfhvpggssbymdn.supabase.co` y la `SUPABASE_SERVICE_KEY` **de producción**. El sandbox solo existe porque `~/egpay-pruebas/up_limpia.sh` sobreponen al arrancar: `PORT=… SUPABASE_URL=http://localhost:3001 SUPABASE_SERVICE_KEY=$(cat service-key.txt)`. **Cualquier `node index.js` lanzado a mano sin esas dos variables habla contra la base real**, aunque el proceso se llame «instancia de prueba» y el puerto sea 5011.

**Why:** el 2026-11-06 arranqué `PORT=5011 node index.js` para probar las rutas nuevas de Ajustes; el `POST /api/auth/register` de la batería creó en producción un usuario (`+240999000001`), su `wallets` y el asiento `OPENING-<uuid>` de 5000 XAF (con `WALLET_MODE` ausente el default es `sandbox`, así que el abono de bienvenida corre). `updateUserVersions` y el init de buckets también se ejecutaron contra lo real.

**El daño no se puede deshacer con DELETE.** `trg`/`ledger_journals_immutable` rechaza borrar asientos, cambiar su `status`, su `user_id` o su identidad, y `ledger_entries_account_fkey` es `RESTRICT`: `delete from users` salta `la identidad contable del asiento … no se modifica`. La única salida contablemente correcta es `ledger_reverse_journal(p_journal_id, p_admin_id, p_reason)` — deja el saldo a cero, marca `reversed`, añade el asiento `REV-…` y **`ledger_verify_chain()` sigue dando `rotos=0`** (medido en `egpay_limpia` montando el caso a mano). Después queda `users.deleted_at` (columna del Lote A2) para neutralizar la cuenta: el código desplegado rechaza el login si viene puesta.

**Cómo se propaga el error, además del alta:** la misma instancia ejecuta al arrancar `updateUserVersions`
(un `UPDATE users` sin filtro que PostgREST rechaza, o sea inofensivo por accidente) y el init de buckets de
storage, que puede crear o poner público un bucket real. Por eso la comprobación no es «el endpoint que llamo
es inofensivo» sino «qué `SUPABASE_URL` tiene este proceso».

**Estado del incidente (2026-11-06 18:45):** sin resolver. La limpieza está preparada en tres pegados
(sondeo de lectura → DDL del Lote A2 → `~/egpay-pruebas/PEGAR_limpieza_cuenta_prueba.sql`) y la reversión
ensayada dos veces en `egpay_limpia` con el teléfono sustituido: revierte el `OPENING-…`, deja saldo 0, marca
`deleted_at`, y `cadenas_rotas` sigue en 0; la segunda pasada es idempotente. El usuario aún no ha pegado el
primero. Ver [[ajustes-lote-a2-desplegado-sql-pendiente]].

**How to apply:** para levantar una instancia de prueba usa siempre `~/egpay-pruebas/up_api_prueba.sh <puerto>` (rechaza upstreams que no sean localhost y exige `service-key.txt`); no relances el API a mano. Antes de tocar una ruta que escriba, comprueba en qué base escribe mirando `SUPABASE_URL` del proceso o el log de arranque, y si el endpoint es `register`/`login`/cualquier `POST` de dinero, asume producción hasta ver `localhost:3001`. Y si algo cae en lo real: no intentes borrarlo — mide con un sondeo de lectura, ensaya la reversión en `egpay_limpia` con el teléfono sustituido, y entrega el pegado por el portapapeles según [[entrega-sql-por-portapapeles]]. Relacionado con [[produccion-sin-via-de-ejecucion-propia]] y [[entorno-pruebas-egpay]].
