# CONTINUACIÓN — Integración del mini app Fiscal en la rama `mobile`
Fecha: 2026-12-28
Tarea original: `.agents/tasks/fiscal-2026-11-12/` (brief, diagnostico, tests-results, INFORME_FINAL)

## Decisiones del usuario en esta sesión
- Integración por la vía más segura (worktree propio, sin tocar el worktree compartido sucio).
- Los 3 `PEGAR_fiscal_*.sql` **ya están pegados en Supabase** (schema `fiscal` + 19 tablas + 22 áreas en producción).
- Mini app **activado**: `FISCAL_ENABLED = true`.

## Estado encontrado al retomar
- **Backend**: los 58 endpoints `/api/fiscal/*` ya estaban integrados y pusheados a `origin/main` de `egchat-api` (HEAD `741925d` = `origin/main`, commits fiscales debajo). Desplegado en Render.
- **Cliente**: la rama `mobile` (`origin/mobile` `086b755d`) NO contenía el módulo. En el worktree compartido `egchat-mobile-work` había una copia parcial SIN commitear (untracked + WIP de otras sesiones). Se verificó que esa copia era byte-idéntica a la rama commiteada `fiscal-miniapp` (`943ea81c`).
- **Corrección al informe anterior**: `src/api.ts` NO necesitaba cambios (el diff real `7772b8ef..943ea81c` solo toca `servicios.tsx` +9 y `translations.ts` +2.344). El módulo usa su propio cliente `src/fiscal/api.ts` + `getToken` existente. La mención de "+206/−3 en src/api.ts" en tests-results.md era inexacta.

## Trabajo realizado
1. Worktree propio creado: `/Users/raymonreddintone/egchat-fiscal-integrate`, rama **`fiscal-mobile`**, desde `origin/mobile` `086b755d`. `node_modules` enlazado (solo lectura) del worktree compartido; `package.json` idéntico entre ambas bases.
2. Copiados `app/fiscal/` (60 pantallas) y `src/fiscal/` (7 librerías) desde la rama commiteada `fiscal-miniapp`.
3. Aplicado el parche de `servicios.tsx` (sección `govServices` + tarjeta `fiscal` + `ROUTE_SERVICES`) — aplicó limpio con 3-way.
4. Aplicado el parche de `translations.ts` con 4 conflictos (mobile añadió claves `biz*` en los mismos puntos de inserción). Resueltos conservando AMBOS lados; verificado que cada lado solo contenía lo suyo y que no se introdujeron duplicados.
5. **Errores corregidos detectados en la auditoría nueva** (existían en la rama fiscal original, el audit anterior solo contaba paridad):
   - 4 claves i18n huérfanas usadas sin definir: `fiscalExpedienteAccionError`, `fiscalLicenciasVencidas`, `fiscalLicenciasPorVencer` (añadidas en ES/FR/EN/PT) y `fiscalInformesTasaPagoMedio` (errata en `app/fiscal/informes/tasas.tsx`; corregido al key existente `fiscalInformesTasasPagoMedio`).
6. `FISCAL_ENABLED = true` en `src/fiscal/config.ts`.
7. Commit **`43899ec2`** en `fiscal-mobile`: 68 ficheros, +13.131 líneas. SIN PUSH (pendiente orden nominal «enpuja»).

## Verificaciones ejecutadas (evidencia)
| Prueba | Resultado |
|---|---|
| `npx tsc --noEmit` (worktree integración, Node 20.18.0) | 502 errores, **set idéntico al baseline limpio de `origin/mobile`** (comparado firma a firma ignorando nº de línea) → **0 errores nuevos**; 0 en `app/fiscal/*` y `src/fiscal/*` |
| Baseline `tsc` sobre `086b755d` limpio (worktree temporal, ya eliminado) | 502 errores preexistentes (business, stories, chat, translations PT `bizPay*`/`djc*`, etc.) |
| `npx expo export --platform web` | **EXIT 0**, bundle 6.51 MB |
| Auditoría i18n paridad fiscal | **573 claves × 4 idiomas** (570 originales + 3 nuevas), paridad ES/FR/EN/PT OK, 0 duplicados nuevos |
| Auditoría claves huérfanas (`t()` en 66 ficheros fiscales → 506 claves usadas) | **0 huérfanas** tras corrección |
| Icono `gobierno` de la tarjeta | Ya existía en `servicios.tsx` (usado por `impuestos`) |
| Gate `FISCAL_ENABLED` | `true`, consumido en `app/fiscal/index.tsx` |
| Backend producción sin token (solo lectura): `me/roles`, `areas`, `empresas`, `tasas`, `admin/dashboard` | **401 los 5** — rutas desplegadas y protegidas |

## Pasos pendientes del usuario
1. **Push del cliente** (orden nominal «enpuja»):
   ```bash
   cd /Users/raymonreddintone/egchat-fiscal-integrate
   git push origin fiscal-mobile:mobile
   ```
   (El workflow redespliega Vercel; para iOS/Android hace falta OTA o build posterior.)
2. **Asignar roles fiscales** en `fiscal.user_roles` (sin rol, el usuario ve la pantalla institucional pero sin acceso a los portales). Primer admin central: insertar el `user_id` propio con rol `fiscal_admin_central`.
3. **Catálogo de tasas**: sigue vacío por diseño; el admin central carga los importes oficiales de la Ley de Tasas (nunca inventados).
4. **Bucket `fiscal-documentos`** en Supabase Storage (privado) para habilitar la subida de documentos.
5. **Autorización EGPay**: el pago de liquidaciones queda en `iniciado` hasta conectar el libro mayor de EGPay (decisión explícita pendiente).
6. **Push global de notificaciones**: hoy locales; activar canal `fiscal` en APNs/FCM si se desea (decisión pendiente).

## Push y OTAs (orden «empuja» + «publicar las otas», 2026-12-28)
- **Push cliente**: `fiscal-mobile` → `mobile` en `DulceNdong/egchat-v2`, fast-forward `086b755d..43899ec2`. HTTPS falló con 403 («You must verify your email address» de la cuenta credencial HTTPS); se pusheó por **SSH** (`git@github.com:DulceNdong/egchat-v2.git`) sin cambiar la config del remote. Vercel redespliega la web.
- **Riesgo detectado y evitado**: las OTAs vivas de testflight/preview provenían de worktrees con WIP SIN commitear (logo build 185, acciones de grupo, visor multimedia, dashboard tipado, videollamadas, alertas Android). Publicar desde `fiscal-mobile` limpio habría revertido ese contenido en los testers. El usuario eligió **añadir fiscal a los worktrees OTA actuales** (solo añadidos, sin commitear nada allí).
- Fuentes OTA confirmadas por `gitCommitHash` de `eas update:view`:
  - **testflight** ← `.ota-mobile` (rama `ota-testflight-mobile`, commit `5186e284` + WIP).
  - **preview** ← `NATIVA/egchat-mobile` (rama `main`, commit `b941da12` + WIP).
- Adición fiscal en ambos (idéntica): carpetas `app/fiscal/` + `src/fiscal/` desde `fiscal-mobile` (flag=true, errata corregida), bloque i18n de 573 claves × 4 insertado al final de cada bloque de idioma, tarjeta + ruta en `servicios.tsx` (parche aplicó limpio).
- Verificaciones en ambos worktrees antes de publicar: **0 claves huérfanas**, paridad 573×4, 0 duplicados nuevos; `tsc --noEmit` idéntico a su baseline previo (.ota-mobile: 0 errores; NATIVA: 1 error preexistente en `app/_qr-scanner.tsx`).
- **OTA testflight publicada**: grupo `803e7e8c-ec71-4425-8801-3b124bd0cd79`, android+ios, runtime 1.0.0, commit `5186e284*`.
- **OTA preview publicada**: grupo `a9941738-c183-49f3-bde6-020a9143cdca`, android+ios, runtime 1.0.0, commit `b941da12*`.
- Canales verificados con `eas channel:list`: ambos apuntan a los grupos nuevos.
- El canal `production` no tiene updates (sin builds enganchados); no se publicó ahí.

## Notas
- El worktree compartido `egchat-mobile-work` NO se tocó: su copia sin commitear del módulo sigue ahí como estaba (WIP del usuario/otras sesiones). Al pushear `fiscal-mobile:mobile`, esa copia quedará redundante y podrá limpiarse manualmente.
- La rama `fiscal-miniapp` original (`egchat-fiscal-client`, `943ea81c`) queda intacta como histórico.
