---
inclusion: auto
name: sondas-supabase-sin-sesion
description: Cómo medir esquema y Storage de producción con la clave publishable, sin sesión ni credenciales nuevas
---

Con la clave publishable que ya vive en `egchat-mobile/src/supabase.ts` (pública por diseño) se puede medir producción **en solo lectura**, sin pedirle sesión ni claves al usuario:

- Esquema: `GET /rest/v1/<tabla>?select=<columna>&limit=1` con `apikey` y `Authorization: Bearer`. `200 []` = tabla y columna existen (RLS sin políticas oculta las filas); `400 42703` = columna inexistente; `404 PGRST205` = tabla inexistente. Así se descubrió que `moment_likes` no tenía `id` ([[espacio-dulce-produccion]]).
- Storage: `GET /storage/v1/bucket/<id>` devuelve "Bucket not found" **aunque el bucket exista**, porque RLS oculta los metadatos (me llevó a una conclusión falsa que hubo que corregir). Usar `POST /storage/v1/object/list/<bucket>` con `{"prefix":"…","limit":n}` para ver objetos, o pedir la URL pública de un archivo conocido.
- Rutas del API sin token: `401` = la ruta existe y pide sesión; `404`/HTML = no hay handler para ese verbo (el like de moments es POST, así que un GET da 404 y no significa que falte).

**Why:** permite distinguir «no existe» de «existe pero RLS» sin credenciales y sin escribir nada, y evita mandarle a él un sondeo SQL para algo que se responde con un GET.

**How to apply:** ante cualquier duda de «¿esto está pegado en producción?», sondear primero por REST/Storage; reservar la escritura y el SQL para el usuario ([[produccion-sin-via-de-ejecucion-propia]]). Cuidado de no confundir un 404 de Storage con ausencia, y no anunciar el resultado sin la sonda que lo distingue.
