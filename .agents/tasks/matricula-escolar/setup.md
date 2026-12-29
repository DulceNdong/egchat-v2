# Setup — Workflow Matrícula Escolar

## 1. Ruta del index.js del API

El directorio `egchat-api-entrega` **no existe** en este workspace.

El `index.js` principal del API (el más completo, 14 924 líneas) se encuentra en:

```
/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/egchat-api-temp/index.js
```

Otros candidatos encontrados (máximo 3 niveles desde la raíz del workspace):

| Ruta | Líneas |
|------|--------|
| `/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/egchat-api-temp/index.js` | 14 924 |
| `/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/server/index.js` | 9 504 |
| `/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/temp-deploy-clean/index.js` | 8 180 |

El API desplegado en producción (`xlxj`) sale de `DulceNdong/egchat-api@main`, cuyo clon local
es `egchat-api-temp/index.js`.

---

## 2. Estructura de `app/servicios/`

El directorio `app/servicios/` **no existe todavía** en:
```
/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/egchat-mobile/app/servicios/
```

Por tanto `app/servicios/escuela/` tampoco existe.

Los servicios actuales están dispersos como archivos sueltos en `app/`:
- `app/servicios-diarios.tsx` — servicios generales
- `app/cemac.tsx` — transferencias CEMAC
- `app/seguros-salud.tsx` — seguros
- `app/mitaxi.tsx` — taxi
- `app/barcos.tsx` — transporte marítimo
- `app/bancos.tsx` — servicios bancarios
- `app/supermercados.tsx` — supermercados
- `app/ocio.tsx` — ocio

La pantalla de matrículas escolares será una **pantalla nueva** que se creará en
`app/servicios/escuela/` como parte de este workflow.

---

## 3. Últimas claves del bloque ES en translations.ts

El bloque `ES:` ocupa las líneas 7–3557 del archivo (3 550 claves aproximadamente).
Las últimas claves antes de cerrar el bloque son (en orden, líneas ~3546–3557):

```ts
xtModuloNoDisponible: "módulo no disponible",
// wave6-lia
liaListen: "Escuchar",
liaReadingFile: "Leyendo archivo...",
liaAttachHint: "LIA puede leer fotos, PDF, Word, Excel, TXT y CSV",
// moderacion
accSuspTitle: 'Cuenta inhabilitada',
accSuspReason: 'Motivo',
accSuspMessage: 'Tu cuenta ha sido temporalmente inhabilitada por el equipo de soporte.',
accSuspReqs: 'Para rehabilitar tu cuenta debes:',
accSuspLogout: 'Cerrar sesión',
accSuspContact: 'Contactar con soporte:',
```

**Últimas 3 claves del bloque ES:** `accSuspReqs`, `accSuspLogout`, `accSuspContact`

Los cuatro bloques de idioma (`ES`, `FR`, `EN`, `PT`) comparten las mismas claves en el mismo
orden. Las claves nuevas para matrículas escolares deben añadirse **al final de cada bloque**,
justo antes de la llave de cierre `},`, siguiendo el patrón de comentario de sección:
```ts
// escuela-matricula
escMatriculaTitle: '...',
...
```

---

## 4. Resumen ejecutivo para pasos siguientes

| Dato | Valor |
|------|-------|
| API index.js | `/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/egchat-api-temp/index.js` |
| `app/servicios/escuela/` existe | **NO** — hay que crearlo |
| Últimas 3 claves ES | `accSuspReqs`, `accSuspLogout`, `accSuspContact` |
| Total líneas translations.ts | 14 161 |
| Total bloques de idioma | 4 (ES, FR, EN, PT) |
