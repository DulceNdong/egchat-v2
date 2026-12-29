# Review — EGCHAT Business redesign + 4 bug fixes

Range reviewed: coder's business work as present at `egchat-mobile` HEAD (`bbabfcb0`), including the API additions in `egchat-api/index.js` introduced by the same commit series (Phase 3–9 + redesign + orders commits). The supplied `HEAD~1...HEAD` diff only contains the orders commit, so each focus item was verified against the current files and the server routes they call.

Verification evidence available: commit subjects/bodies only. None of the business commits records a tsc run, a build, or any functional probe against the new endpoints. A narrow spot-check (`npx tsc --noEmit`) was run because checklist item 8 claims compilation; it fails (finding 6).

## Blockers

### 1. Web dashboard can never load a company (focus item 2 fails)
- `egchat-api/index.js:11656-11674` — `GET /api/business/my-company` resolves the owner's row and answers `res.json(data)`: the company object itself, never `{ company: ... }`.
- `app/business/web-dashboard.tsx:152-153` — `const co = await apiFetch<{ company: Company }>('/api/business/my-company', ...); setCompany(co.company);` and the gate at line 154 (`co.company?.status === 'approved'`) never sees a company.
- Consequence: an approved owner who logs into the browser dashboard always lands on the "No tienes empresa registrada" screen (`web-dashboard.tsx:193-205`); KPIs, catalog, operations, payments and wallet never load. The prescribed pattern (`apiFetch<Company>(...)`, `setCompany(co.id ? co : null)`) is absent.
- Correction: `const co = await apiFetch<Company>('/api/business/my-company', { headers: h }); setCompany(co?.id ? co : null); if (co?.status === 'approved') { ... }` — mirroring the working native code in `app/business/index.tsx:89` (`setCompany(json.id ? json : null)`), which is the one focus item that is correct.

### 2. Employee invitations always rejected; server roles not represented (focus item 3 fails)
- `app/business/employees.tsx:15` — `type EmployeeRole = 'owner' | 'admin' | 'manager' | 'staff' | 'viewer'`; the role selector at line 191 offers `['staff', 'manager', 'admin', 'viewer']` and the default invite role is `'staff'` (line 57).
- `egchat-api/index.js:11776` — `validRoles = ['admin','branch_manager','sales','cashier','warehouse','accountant','employee','auditor']`; any other role gets `400 INVALID_ROLE`.
- Consequence: inviting with the default (or with `manager`/`viewer`) fails on every attempt; the owner cannot add staff from the redesigned screen. Additionally, rows returned by the server whose `role` is one of the real roles (`sales`, `cashier`, …) index `ROLE_LABELS[emp.role]` (`employees.tsx:309`) → `undefined`, so those employees render with a blank role label.
- Correction: make `EmployeeRole`, `ROLE_LABELS`, `ROLE_COLORS` and the selector use exactly `['employee','admin','branch_manager','sales','cashier','warehouse','accountant','auditor']` (plus read-only `owner`), default `'employee'`.

### 3. Dashboard KPIs and recent operations are structurally zero (focus item 4 fails, server side)
- `PEGAR_business_TODO.sql:139-158` — `business_operations` has column `operation_type` (CHECK `sale/refund/expense/transfer/other`); there is no `type` column. `business_catalog_items` is the catalog table keyed by `company_id`.
- `egchat-api/index.js:12065-12066` — the dashboard route selects `'id, type, amount, currency, created_at'` from `business_operations` → PostgREST rejects the column; the error object is discarded (no `error` check), so `recentOperations` is always `[]`.
- `egchat-api/index.js:12077-12080` — monthly revenue filters `.eq('type', 'sale')` on the same nonexistent column → revenue always `0`.
- `egchat-api/index.js:12057-12060` — products are counted from `.from('catalog_items').eq('business_id', ...)`: wrong table name and wrong column (the working catalog route at `index.js:12264-12267` uses `business_catalog_items` / `company_id`) → products always `0`.
- `app/business/dashboard.tsx:266` — the client renders `op.description || (op.type === 'sale' ? 'Venta' : 'Operación')`; the interface at line ~23 declares `type`. The prescribed `op.type || op.operation_type` fallback is absent, and the server never returns `type` anyway.
- Consequence: the screen the user asked to see ("cómo se ve el dashboard de gestión después de ser aceptada") shows 0 ingresos, 0 productos and "Sin operaciones este mes" for a company with real data.
- Correction: in the dashboard route select/compare `operation_type`, count products from `business_catalog_items` by `company_id`, and handle query errors instead of discarding them; in `dashboard.tsx` type the row as `operation_type` and label via `op.operation_type ?? op.type`.

### 4. Visual identity applied to a minority of the Business screens (focus item 5 fails)
Token scan per screen (`#1A1D2E` background, `#FF6B2C` accent, `Animated.loop` logo):
- Full set present: `index.tsx`, `dashboard.tsx`, `admin-panel.tsx`, `web-dashboard.tsx`.
- Dark/orange present but no rotating logo: `company.tsx`, `directory.tsx`, `orders.tsx` (0 `Animated.loop`; `orders.tsx` imports no `Animated` at all).
- No EGCHAT token at all (old light/blue theme): `_layout.tsx`, `branches.tsx`, `branch-detail.tsx`, `catalog.tsx`, `employees.tsx`, `operations.tsx`, `payment.tsx`, `plans.tsx`, `qr.tsx`, `register.tsx`, `settings.tsx`, `status.tsx`. `employees.tsx` still accents with the old blue `#00B4E6` (`employees.tsx:150-200`) and light Tailwind neutrals.
- `dashboard.tsx` (palette at lines 21-36), `orders.tsx` (lines 16-19) and `web-dashboard.tsx` (palette at lines 15-33) use light backgrounds (`#f5f7fa` / `#F5F7FA` cards) with `#1A1D2E` only as text color — the reverse of the requested dark identity.
- Consequence: the user's requirement "todos deben tener los colores típicos de EGCHAT y su logo siempre girando" is met on roughly 4 of the Business screens; the rest keep the previous look and no spinning logo.
- Correction: extract the shared dark palette + spinning-logo header (the `Animated.loop` block already in `index.tsx:63-72`) into one component and apply it to every screen under `app/business/`, replacing the `#00B4E6`/light palettes.

### 5. Duplicate i18n keys in all four language blocks (focus item 7 fails)
- ES block (`src/translations.ts:8-3866`), FR (`3868-7705`), EN (`7707-11544`), PT (`11546+`): each block carries 26 duplicated `biz*` keys. The six named keys are duplicated everywhere — ES `bizSalesTab` 28/70, `bizTotalEmployees` 21/75, `bizNoOps` 18/79, `bizSaved` 17/90, `bizPublicProfileDesc` 27/88, `bizNoBranches` 102/179 (FR 3885/3930 etc., EN 7724/7769 etc., PT 11563/11608 etc.).
- Later duplicates silently override earlier ones (JS object literal semantics): e.g. ES `bizSalesTab` ends as `'Ventas'` instead of `'Catálogo'`, and `bizPublicProfileDesc` swaps text between the two definitions.
- Correction: delete the earlier duplicate of each pair in all four blocks (the Phase-3 second definitions are the intended survivors per the dashboard screens), then re-run the duplicate-key audit required by the project's i18n rule (0 duplicates, 4 blocks of equal size).

### 6. TypeScript does not compile — new errors introduced by this change (focus item 8 fails)
- Spot-check `npx tsc --noEmit` (workspace root `egchat-mobile`): exit code 2 with 490 errors, of which 104 are `TS1117 An object literal cannot have multiple properties with the same name`, all in `src/translations.ts` and all pointing at the duplicated `biz*` keys of finding 5 (e.g. lines 3885-3953, 7902-7904, 11608-11743).
- The remaining ~386 errors are the pre-existing NativeWind `className` typing noise spread across screens and are not attributable to this change; the `TS1117` set is entirely new.
- Also, the commit messages record no verification at all for the business work (no tsc, no build, no endpoint probe), so the required verification evidence is missing on its own.
- Correction: resolve finding 5 and re-run `npx tsc --noEmit` until no `TS1117` remains in `src/translations.ts`.

### 7. Orders commit: automatic order chat is created but the order message never lands
- `egchat-api/index.js:13055-13060` — the auto message inserts `{ chat_id, sender_id, content: orderMsg, type: 'text' }`. The `messages` body column is `text`, not `content` (`server/full_dependencies.sql:85-93`; every other read/write of messages uses `text`, e.g. `index.js:1459`, `index.js:1662-1668`). PostgREST rejects the insert (unknown column), and the surrounding `catch (chatErr)` logs it as non-fatal.
- Consequence: the headline behavior of commit `bbabfcb0` ("pedidos con chat automático") silently degrades — buyer and seller get an empty chat with no order details, no `chats.updated_at` bump and no participant notification.
- `egchat-api/index.js:13041` — new chats are inserted with `type: 'direct'`, a value used nowhere else; the normal private-chat flow creates `type: 'private'` and deduplicates with `.eq('type', 'private')` (`index.js:~1890`, `index.js:1915-1918`). Consequence: when either user later opens the ordinary "chat with seller" flow, the lookup misses the order chat and a second, duplicate direct chat is created for the same pair. The existing-chat scan in the orders route also matches any 2-participant chat regardless of type, so an order message can land in an unrelated 2-member chat.
- Correction: insert the message with `text: orderMsg` (plus `status: 'sent'`, `chats.updated_at` update and the same participant notification the normal send route performs), and create/reuse chats with `type: 'private'` using the same dedupe query as `/api/chats/private`.

## Non-blocking observations
- Focus item 6 (imports) holds in substance: the Business screens additionally use `@react-native-async-storage/async-storage`, `@react-navigation/native` (`useFocusEffect`), `react-native-svg`, `react-native-qrcode-svg`, `expo-sharing` and `expo-file-system`, but all are already declared dependencies of the app (`egchat-mobile/package.json:19-65`) and no dependency file was modified — no new external library was added to the project.
- `app/business/index.tsx:89` correctly implements focus item 1 (`setCompany(json.id ? json : null)`), including the `res.ok` guard before parsing.

## Verdict
CHANGES_REQUESTED — findings 1-7 remain.
