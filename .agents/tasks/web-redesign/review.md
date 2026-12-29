# Web app visual redesign: soft palette, SVG icons, card-based settings

The change rewrites the presentation layer of the mobile-bridge web client (`app/web-app.tsx`, web-only route) around a new palette (#0F1629 base, teal #00D4AA plus blue/purple/gold accents) with CSS gradients, glass cards, and inline SVG icons replacing every emoji glyph in the chrome. The shell drops the old decorative third column in favor of a two-column layout: a redesigned sidebar (gradient wordmark, teal active rail, balance pill, user footer) and the section content. Each section was restyled — chat list gains search/filter, own messages render as teal gradient bubbles, the wallet balance card moves to a gold gradient with Enviar/Recargar buttons and transaction cards, LIA gets a purple identity with the real `/lia-avatar.jpg` (asset confirmed present in `public/`), services become a 2x3 grid with per-service gradient chips, and settings are rebuilt as a profile card plus a 2x2 accordion of section cards. All business logic anchors are verifiably intact: QR generate/poll login, password login with phone normalization, 10s chat polling and 4s message polling, wallet balance/transaction fetches (30s balance refresh), LIA history and chat calls, session check via `getToken`, logout clearing `egchat_token` plus reload, and the narrow-screen redirect.

Watch for: backend phone-validation messages are now masked by a generic error mapper (confirmed), the chat header fabricates an "En línea" presence dot (confirmed), several new hover-styled controls remain non-functional (confirmed), and the commit lives only on the local `timbre-merge-128` branch so nothing is published to the web until it is pushed (likely).

**Verdict**: APPROVED

## High-level view

The redesign is presentation-only: every data path (authAPI/chatAPI/walletAPI/liaAPI, QR polling against the xlxj API, both polling intervals, the localStorage session key `egchat_token` that `src/api.ts` reads) appears unchanged in the diff.

The web shell is now two columns. The old `RightPanel` (a static "versión web / región CEMAC" filler) is deleted and its information value moves into the settings footer; sidebar state (`section`, `user`, `balance`) is lifted into a new `Sidebar` component that receives props instead of reading closure state, with a native fallback branch that stays unreachable because the root redirects non-web platforms.

Fidelity of feedback is the main behavioral cost. A new `friendlyError` mapper collapses login failures into two canned strings, which hides the server's specific Spanish validation messages (phone digit windows, unsupported prefix). The chat header also gains a permanent green "En línea" dot that no API call backs.

Affordances outran behavior in the wallet and chat headers: Enviar/Recargar render as gradient buttons with pointer cursors and hover glow but have no handlers, and the header's search/profile chips are inert Views. This matches the visual-only scope of the task, but the added hover states now promise interactivity the old flat rows didn't.

Verification is recorded rather than re-run (per review constraints): tsc clean for this file, web export EXIT=0 with redesign markers present in the bundle. The commit is one commit ahead of `origin/mobile` on a local branch, so the public web build does not include any of this yet.

<details>
<summary>Issues (5)</summary>

1. **Backend validation messages masked** (confirmed) — `friendlyError` only recognizes fetch/invalid/401 patterns, so the API's specific 400 texts (phone digit count, unsupported prefix) now render as "No se pudo iniciar sesión. Inténtalo de nuevo.". Pass server messages through when they are already user-facing Spanish, or extend the mapping.
2. **Fabricated presence indicator** (confirmed) — every private chat header shows a green dot plus "En línea" with no presence data from the API. Use a neutral subtitle ("Chat privado") or wire it to real online status.
3. **Hover affordances without handlers** (confirmed) — wallet Enviar/Recargar gradient buttons, chat header search/profile chips, and service cards all show pointer cursors (and hover effects) but no click behavior. Either wire them up in a follow-up or visually demote them so they don't read as buttons.
4. **Emoji still on the web surface** (confirmed, minor) — the login country `<select>` renders flag emoji in option labels; the SVG icon work covers navigation and action icons but not this control. If "sin emoji" is meant strictly, swap flags for ISO country codes.
5. **Redesign not yet published** (likely) — the commit exists only on local `timbre-merge-128`; the deployed web builds from the pushed `mobile` branch, so this is invisible in production until pushed (which also triggers the Vercel redeploy workflow).
</details>

<details>
<summary>Details</summary>

### Business logic preservation, verified where the diff could have broken it

The only logic-layer import change is the removal of `clearToken`, which the old file imported but never called — logout in both versions is `authAPI.logout()` followed by `localStorage.removeItem('egchat_token')` and a reload, matching the key `src/api.ts` reads (`TOKEN_KEY = 'egchat_token'`). The QR path still POSTs `${QR_API}/api/auth/qr/generate`, polls `/poll/:token` every 2s, clears the interval on expiry, and stores the token in localStorage on success; the root guard still redirects non-web platforms and narrow viewports to `/welcome`. No `expo-linear-gradient` import exists — all gradients are CSS strings applied to raw `div`/`span` nodes guarded by `Platform.OS === 'web'`, with RN `StyleSheet` fallbacks for every new component (`Sidebar`, `LogoImg`, `LiaAvatar`, bubbles, settings cards), so the native-bridge route stays loadable.

### Error mapping hides server reasons

`friendlyError` classifies failures into "no connection" and "bad credentials" buckets and falls back to a generic retry string for everything else. The backend's register/login validation (digit-window rules per country, unsupported-prefix rejection) returns specific Spanish 400 bodies that previously reached the user verbatim; under the new mapper they all collapse to "No se pudo iniciar sesión. Inténtalo de nuevo.". The LIA send path was similarly flattened — the assistant now answers with a fixed apology instead of surfacing the request error, which makes server-side LIA failures indistinguishable from model refusals during debugging.

### Decorative controls that promise interaction

The wallet's Enviar/Recargar buttons are web `div`s with gradient backgrounds, pointer cursors, hover lift (`eg-card-hover`), and glow shadows, but no `onClick`; the old flat Views were equally inert, so this is pre-existing deadness that the redesign has now styled into explicit affordances. The same pattern appears in the chat panel header (search and profile chips as inert Views) and in the services grid (`cursor: 'pointer'`, hover border/background change, no handler). Settings rows are plain Views inside the accordion and at least don't carry pointer styling, though they also do nothing when tapped.

### Presence and identity claims in the chat header

The conversation header replaces the previous "Chat privado / N miembros" subtitle with a green status dot plus "En línea" for every non-group chat, regardless of any online status the API returns (none is fetched in this file). Combined with the hardcoded "Verificado" badge in the settings profile card — also present before the redesign — the web surface now makes two unverifiable claims about the user's counterpart; only the "En línea" one is new to this diff.

### Asset and layout risks in the web-only branches

`/lia-avatar.jpg` and `/egchat-logo.png` both exist in `egchat-mobile/public/`, so the new `<img>` sources resolve in the exported static bundle; each image component keeps an `onError` fallback (initials bubble / "LIA" circle / emoji logo), so a missing asset degrades instead of breaking. The own-message bubble and LIA assistant bubble render raw HTML `div`s nested inside RN `View`/`ScrollView` trees — a pattern the file already used for login and services, and the recorded export succeeded, but no browser screenshot evidence exists for the message-list layout at long conversation lengths (scroll anchoring, bubble max-width interaction with RN flex containers). The QR canvas keeps its fixed 236px render inside a 260px white plate, which leaves a margin but scans the same payload. GLOBAL_CSS is injected twice (login screen and shell both mount `WebStyle`), duplicating the style tag harmlessly.

### Test coverage

Recorded, not re-run per review constraints: `tsc --noEmit --skipLibCheck` reports zero errors attributable to `app/web-app.tsx` (the repo's ~500 pre-existing errors elsewhere are unchanged and out of scope), and a temporary copy exported with `expo export --platform web` at EXIT=0, with the bundle grep-confirmed to contain the redesign markers (`eg-glass`, `egchat-gradient-name`, `#00D4AA`, `CEMAC Transfers`, `MiTaxi`, `lia-avatar.jpg`). The worktree is clean and the commit touches exactly one file, honoring the scope restriction. Not tested: any browser rendering of the new layouts (login card, chat three-pane bubbles, wallet cards, settings accordion), QR scan-through from a real phone against the redesigned page, and behavior of the search filter against large chat lists. Those remain visual smoke checks for the user on the deployed web build.
</details>

<details>
<summary>File map</summary>

- `egchat-mobile/app/web-app.tsx` — sole file changed (+1145/−526): new palette/gradient constants, SVG icon set with native emoji fallback, redesigned sidebar/chat/wallet/LIA/services/settings sections, glass CSS, friendlier error mapping, settings accordion state; business-logic blocks unchanged.

Full diff: `git -C /Users/raymonreddintone/egchat-tf-build show 0dfda876`.
</details>
