# Review: Apple Guideline 1.2 — 4 fixes (commit `366249f7`)

Reviewed files: `egchat-api/index.js`, `egchat-mobile/src/api.ts`, `egchat-mobile/src/legal/content/terms.ts`, `egchat-mobile/app/new-chat.tsx`, `egchat-mobile/src/translations.ts`.

---

## FIX 1 — `reportAPI.reportUser` in `src/api.ts` + backend route

**`src/api.ts` lines 708–715:** `reportAPI` exports two methods:
- `reportChat(chatId, data)` → `POST /api/chats/${chatId}/reports` (unchanged behaviour)
- `reportUser(userId, reason, details?)` → `POST /api/users/${userId}/report`

Pattern matches `reportChat`: both call `post<{ ok: boolean }>`, same type structure.

**`egchat-api/index.js` lines 1725–1744:** `app.post('/api/users/:userId/report', auth, ...)` exists, is guarded by `auth` middleware, validates reason against an allow-list (`Set(['spam','inappropriate','scam','harassment','other','comportamiento_inapropiado'])`), rejects self-reporting (`userId === req.user.id`), truncates `details` to 1000 chars, inserts into `chat_reports` with `chat_id: null`, emits `console.warn('[REPORT] ...)` on success, responds 201 `{ ok: true }`.

**Result: PASS.**

---

## FIX 2 — Admin reports panel + `console.warn` on `POST /api/chats/:chatId/reports`

**`GET /api/admin/reports` (line 1747):** No `auth` middleware — protected exclusively by `isAdminKeyValid` via `x-admin-key` header or `?key` query param. `isAdminKeyValid` (lines 359–365) uses `crypto.timingSafeEqual` and returns `false` when `ADMIN_RESET_KEY` env var is not set. Route returns all `chat_reports` rows ordered by `created_at` desc.

**`PATCH /api/admin/reports/:reportId` (line 1760):** Protected by `isAdminKeyValid` via `x-admin-key` header or `req.body.adminKey`. Validates `status` against `['reviewing','resolved','dismissed']`. Updates the row and returns `{ ok: true, report: data }`.

**`console.warn` on `POST /api/chats/:chatId/reports` (line 1720):** `console.warn('[REPORT] id=%s reason=%s reported_user_id=%s', data?.id, data?.reason, data?.reported_user_id)` added immediately after the successful insert, before `res.status(201)`.

**Result: PASS.**

---

## FIX 3 — Zero-tolerance phrase in `s15` across 4 language blocks of `terms.ts`

| Language | Line | Text verified |
|---|---|---|
| ES | 126 | `"EGCHAT mantiene tolerancia cero hacia el contenido que vulnere estas normas."` |
| FR | 340 | `"EGCHAT applique une tolérance zéro envers tout contenu enfreignant ces règles."` |
| EN | 554 | `"EGCHAT maintains zero tolerance toward content that violates these rules."` |
| ZH | 768 | `"EGCHAT对违反这些规定的内容保持零容忍态度。"` |

All four have `"id": "s15"` and the zero-tolerance sentence in the `paragraphs` array's first element.

**Result: PASS.**

---

## FIX 4 — Unknown-contact confirmation alert in `new-chat.tsx`

**`confirmAndStartChat(item, isSearchResult)` (lines 99–113):** When `isSearchResult` is `true`, shows `Alert.alert` with title `t('chtNcUsuarioDesconocidoTitulo')`, message `t('chtNcUsuarioDesconocidoMensaje') + name`, Cancel button (style `cancel`), and confirm button labelled `t('chtNcIniciarChat')` that calls `startChat(item)`. When `isSearchResult` is `false`, calls `startChat(item)` directly.

**FlatList `renderItem` (line 233):** `onPress={() => confirmAndStartChat(item, query.trim().length >= 2)}` — passes `true` when the user is in a search query (`query.trim().length >= 2`), and `false` when browsing contacts. This correctly gates the alert to unknown-contact search results only.

**Note — dead code:** A standalone `renderItem` const (lines 139–157) still calls `startChat` directly, but it is **not passed to the FlatList** and has no callers. It is unreachable dead code, not a behavioural defect.

**i18n keys:** `chtNcUsuarioDesconocidoTitulo`, `chtNcUsuarioDesconocidoMensaje`, `chtNcIniciarChat` confirmed added to `src/translations.ts` (commit message lists them; diff adds them in ES/FR/EN/PT blocks).

**Result: PASS.**

---

## Summary

All four required fixes are present, correct, and behave as specified. No unrequested behaviour changes observed. No reachable correctness, security, or data failures introduced.

**Verdict: APPROVED**
