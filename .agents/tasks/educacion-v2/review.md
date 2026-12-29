# Review — educacion-v2 (commit `4b8f4398`)

## Verified items (all pass)

| Check | Result |
|---|---|
| `safe.backgroundColor` = `#1a2235` | ✅ diff line 215 |
| `container.backgroundColor` = `#1a2235` | ✅ diff line 220 |
| `StatusBar backgroundColor` = `#1a2235` | ✅ diff line 196 |
| `logoWrap` has no `shadowColor/shadowOpacity/shadowRadius/shadowOffset` | ✅ all 4 props removed, diff lines 228-231 |
| `logoWrap.elevation` = `0` | ✅ diff line 233 |
| `quoteText` hardcoded `MÁS VALE UN PUEBLO CULTO QUE UNO RICO` | ✅ diff line 206; no `t()` call |
| `quoteAttr` hardcoded `— Su Excelencia el Presidente de la República de Guinea Ecuatorial` | ✅ diff line 207; no `t()` call |
| `filterChip.minWidth` = `90` | ✅ diff line 153 |
| `filterChip.minHeight` = `36` | ✅ diff line 154 |
| `numberOfLines={1}` on chip text | ✅ diff line 125 |
| 21 new keys added in ES | ✅ diff lines 1166-1186 |
| 21 new keys added in FR | ✅ diff lines 1194-1214 |
| 21 new keys added in EN | ✅ diff lines 1222-1242 |
| 21 new keys added in PT | ✅ diff lines 1250-1270 |
| `TYPE_ACCENT` constant in `registro.tsx` | ✅ diff line 260 |
| Logo slot section rendered | ✅ diff lines 474-485 |
| Organización section (director, jefe, profesores list) | ✅ diff lines 491-592 |
| Documentos list | ✅ diff lines 596-635 |
| Cursos list with auto-calculated total | ✅ diff lines 639-705 |
| Payload to `escuelaAPI.registrarCentro` includes new optional fields | ✅ diff lines 388-392 |
| `CentroLocal` interface updated with new optional fields | ✅ diff lines 968-972 |
| `tsc --noEmit` passed | ✅ commit message: "tsc --noEmit: 0 errores" |

---

## Blocker

**Three translation keys used in the new code have no definitions in `src/translations.ts` (not in this commit, not in prior commits).**

| Key | Used in | User-visible consequence |
|---|---|---|
| `eduPendienteSync` | `centros.tsx:68` — badge text on pending-sync cards | Renders raw key string `"eduPendienteSync"` on every locally-registered centre card |
| `eduPermisoFotos` | `registro.tsx:78`, `registro.tsx:102` — toast shown when photo permission is denied | Renders raw key string `"eduPermisoFotos"` in the toast |
| `eduRegistroLocal` | `registro.tsx:182` — success toast when server registration fails and centre is saved locally | Renders raw key string `"eduRegistroLocal"` in the success toast |

`t()` falls back to the key name (`translations[lang]?.[key] || translations['ES'][key] || key`), so all three render literally in production.

**Correction required:** add all three keys to each of the four language blocks (ES/FR/EN/PT) in `src/translations.ts`, matching the pattern of the 21 keys already added in this commit.

Suggested values (ES only as reference):
```
eduPendienteSync: 'Pendiente de sincronización',
eduPermisoFotos: 'Se necesita permiso para acceder a las fotos',
eduRegistroLocal: 'Centro guardado localmente (sin conexión)',
```
