# Design Review: Text-background states + photo fix + text-state feed visibility

**Design:** `02-design.md`  
**Requirements:** `01-requirements.md`  
**Source verified against:** `/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/egchat-mobile/`  
**Verdict:** CHANGES_REQUESTED

---

## Findings

### 1. HIGH — Modal always closes on error, violating FR-5

**Location:** `TextStatusEditorModal` → `handlePublish` block; design section "Why `onClose()` is called only on success".

**Problem:** FR-5 states explicitly: *"On error, an `Alert` is shown; the modal stays open."* The design acknowledges this will NOT happen. `createTextStatus` has a bare `catch` with no rethrow, so its returned `Promise` always resolves (never rejects). Therefore `handlePublish`'s `catch` block never fires, `onClose()` is always called after `await onPublish(...)`, and the modal always closes — even when the publish failed. The design argues this is "acceptable" and "matches `StoryCreatorModal`'s pattern," but it is a direct, documented deviation from a written functional requirement.

**Fix:** Modify `createTextStatus` to rethrow after showing the Alert, or add an explicit success signal:

```ts
// In createTextStatus's catch block:
catch (err) {
  Alert.alert(tr('error'), 'No se pudo publicar el estado de texto');
  throw err;   // ← add this line
}
```

This costs one line. `handlePublish`'s existing `catch` then fires correctly, the modal stays open, and the second `Alert.alert(tr('error'), tr('xtNoSePudoCargar'))` in `handlePublish` would double-alert — so the `handlePublish` catch should only skip the Alert if `createTextStatus` already showed one (e.g., keep the rethrow inside `createTextStatus` and remove the `Alert.alert` from `handlePublish`'s catch):

```tsx
} catch {
  // createTextStatus already showed Alert; modal stays open for retry
}
```

Alternatively, change `createTextStatus` to return a boolean success flag and have `handlePublish` call `onClose()` only on `true`.

---

### 2. MEDIUM — `useSafeAreaInsets()` hook call missing from `TextStatusEditorModal`'s body specification

**Location:** Design section "Internal state (all local, no context, no Zustand)" inside `TextStatusEditorModal`.

**Problem:** The design lists four `React.useState` calls and one `React.useEffect` as the complete hook inventory of `TextStatusEditorModal`, but then uses `insets.top` and `insets.bottom` in layout items 1, 2, and 4. `insets` is never declared. The implementer must add:

```tsx
const insets = useSafeAreaInsets();
```

Since `useSafeAreaInsets` is already imported at the file level (line 14: `import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'`), no new import is needed — but the missing declaration, if not noticed, produces a `ReferenceError` at runtime (or a TypeScript "cannot find name 'insets'" compile error), which contradicts FR-8 (zero `tsc` errors).

**Fix:** Add the following to the hook declarations block in `TextStatusEditorModal`, after the `useState` calls:

```tsx
const insets = useSafeAreaInsets();
```

The design should list this in the "Internal state" section.

---

### 3. MEDIUM — Fix 1 description misrepresents the current state of the file

**Location:** Design section "Fix 1 — Photo `resizeMode` in StoryViewer (FR-1)".

**Problem:** The design says the broken value is `"cover"` and the fix is to change it to `"contain"`. It then immediately hedges: "The implementer must verify the exact current value." The actual file at line 322 already reads `resizeMode="contain"`. The requirements likewise describe the bug as `"cover"` needing to change to `"contain"`. Two interpretations are possible:

1. Fix 1 is already applied in the codebase and needs no code change.
2. The description is directing the implementer to verify — and they may erroneously change `"contain"` back to `"cover"` looking for the supposed bug.

The design fails to reach a conclusion about whether this fix is still needed, leaving the implementer to decide. If Fix 1 is truly already done, omitting it from the change set is correct; if it is somehow present elsewhere (e.g., a second Image branch), the design must specify which exact line to touch.

**Fix:** Read the file and state one of these explicitly:

> Fix 1 is already applied (line 322 reads `resizeMode="contain"`). No code change needed.

or identify the remaining location if another `"cover"` Image branch exists for `story.media_url`. Do not leave this as an open question for the implementer.

---

### 4. NIT — "fourth item" labelling is misleading

**Location:** Design section "Menu entry", first sentence.

**Problem:** The design writes "A fourth item is inserted **before** `xtVerMiEstado`." The existing array has three items (xtSubirFotoVideo, xtAnadirEstado, xtVerMiEstado). Inserting before the last one makes the new item the **third** item and `xtVerMiEstado` the fourth. The design contradicts itself one paragraph later: "The menu entry appears between `xtAnadirEstado` and `xtVerMiEstado`." The clarifying sentence is correct; the opening sentence is not.

**Fix:** Change the first sentence to: "A new item is inserted between `xtAnadirEstado` and `xtVerMiEstado` (the third position in the resulting four-item array):"

---

### 5. NIT — Requirements description of existing menu is inaccurate (design correctly compensates)

**Location:** Requirements FR-3; design "Menu entry".

**Problem:** FR-3 states the menu "currently shows 'Subir foto/video' and 'Añadir estado'" — implying two items. The actual file has three items (xtSubirFotoVideo, xtAnadirEstado, xtVerMiEstado). The design correctly counts all three and adds a fourth. Because the design is accurate this does not block implementation, but the requirements text is factually wrong. Acceptance criterion 3 also says "alongside the existing two options" when there are three.

**Fix (requirements):** Update FR-3 to: "The existing menu currently shows three options: 'Subir foto/video', 'Añadir estado', and 'Ver mi estado'. Add a fourth option…"

This is a requirements defect surfaced by design review; the design itself handles it correctly.

---

## Verified Assumptions

| Claim | Verified |
|---|---|
| `TEXT_BG_PALETTE` defined at module level with 8 entries, `colors` typed `[string, string]` | ✓ Line 65–74: exactly 8 entries, type `Array<{ id: string; colors: [string, string]; label: string }>` |
| `TEXT_BG_PALETTE[0].colors` is `['#1a1a1a', '#2d2d2d']` | ✓ Confirmed |
| `TEXT_FONT_SIZES` defined at module level, `as const`, 3 entries (16/22/30) | ✓ Lines 75–79, `as const` present |
| `TEXT_FONT_SIZES[1].size` is `22` | ✓ `{ id: 'medium', size: 22, key: 'storiesTextMedium' }` |
| `createTextStatus` signature: `(text: string, bgColors: [string, string], fontSize: number, music?: StoryMusic \| null)` | ✓ Line 995 |
| Broken call site at `~2017`: `await createTextStatus(music)` | ✓ Line 2017 confirmed |
| `caption` is in scope at the broken call site (parameter of outer `onPublish` callback) | ✓ Confirmed: `onPublish(caption, images, videos, music)` at line 2000 |
| `storyParser.ts` filter: `.filter(s => s.media_url \|\| s.type === 'text' \|\| s.caption)` | ✓ Confirmed in storyParser.ts |
| `LinearGradient` imported from `expo-linear-gradient` | ✓ Line 15 |
| `useSafeAreaInsets` imported from `react-native-safe-area-context` | ✓ Line 14 |
| `xtTexto`, `xtPublicar`, `xtEscribeAlgo`, `error`, `xtNoSePudoCargar` exist in all 4 language blocks | ✓ Confirmed in translations.ts (ES/FR/EN/PT all have these keys) |
| `storiesTextSmall`, `storiesTextMedium`, `storiesTextLarge` do NOT yet exist in `translations.ts` | ✓ Confirmed: `grep` returned empty |
| `text-fields` is a valid `MaterialIcons` icon name | ✓ Found in `MaterialIcons.json` glyph map (`"text-fields": 57954`) |
| `showStoryCreator` boolean state already exists; `showTextEditor` does not | ✓ Line 782 has `showStoryCreator`; no `showTextEditor` found |
| `StoryCreatorModal`, `MomentCreateModal`, `LiveStreamModal` are `function` declarations (not arrows) | ✓ Lines 2640, 2097, 2943 all use `function` keyword |
| `createTextStatus` does NOT rethrow from its `catch` block | ✓ Line 1020: bare `Alert.alert(...)`, no `throw` |
| `StoryCreatorModal` uses `presentationStyle="pageSheet"` | ✓ Line 2695 |
| `<LiveStreamModal>` is mounted at line 2046 (after `<StoryCreatorModal>` at ~1998) | ✓ Confirmed ordering |
| `MIcon` wraps `MaterialIcons` from `@expo/vector-icons`; `name` prop typed as `MaterialIconName` | ✓ Confirmed in `src/components/ui/MIcon.tsx` |

---

## Unverified / Wrong Assumptions

| Claim | Status |
|---|---|
| "The current code" for Fix 1 shows `resizeMode="contain"` and "if it reads `'cover'`, change it" — implying `"cover"` is the current value | **WRONG**: the file already reads `"contain"` at line 322. Fix 1 appears already applied. The design leaves this open as a question for the implementer rather than stating the file is already correct. |
| Design lists four `useState` calls as the complete hook inventory of `TextStatusEditorModal` | **INCOMPLETE**: `useSafeAreaInsets()` is used in the layout but not listed among the hook declarations (see Finding 2). |
| "A fourth item is inserted before xtVerMiEstado" (implying the new item is fourth) | **MISLEADING**: inserting before the current third item makes the new entry third, not fourth. The final array has four items but the new entry occupies position three. |
