# Technical Design: Text-background states + photo fix + text-state feed visibility

## Overview

All three changes live in two files: `egchat-mobile/app/stories.tsx` and `egchat-mobile/src/translations.ts`. The parser (`storyParser.ts`) requires no change — it already passes slides whose `s.caption` is non-empty. The root bug is a broken call site inside `StoryCreatorModal`'s `onPublish` callback (line ~2001 of `stories.tsx`) that calls `createTextStatus(music)` instead of `createTextStatus(caption, bgColors, fontSize, music)`, so the published slide has an empty caption and is filtered out of the feed. The photo `resizeMode` is a one-word fix inside `StoryViewer`. The new editor is a self-contained modal function (`TextStatusEditorModal`) added near the other modal functions at the bottom of the file, with a new state variable and a third menu entry in `myStoryMenu`.

**Technology stack (locked):** React Native + Expo, TypeScript, `expo-linear-gradient` (already imported), `react-native-safe-area-context` (already imported), standard RN `Modal`, `TextInput`, `ScrollView`, `TouchableOpacity`. No new packages.

---

## Fix 1 — Photo `resizeMode` in StoryViewer (FR-1)

**Location:** `StoryViewer` component, the JSX branch starting with `} : story.media_url ? (` (around line 322 of the current file, inside `sv.media` rendering).

The current code:
```tsx
<Image source={{ uri: story.media_url }} style={sv.media} resizeMode="contain" />
```
Actually the file already shows `resizeMode="contain"` at that branch when last read (offset 310). The implementer must verify the exact current value. If it reads `"cover"`, change it to `"contain"`. The `sv.media` style is `...StyleSheet.absoluteFillObject` which is `position:'absolute', top:0, left:0, right:0, bottom:0` — `contain` will letter-box or pillar-box the image inside that frame, which is the correct behaviour. No other Image branch is changed; the Video branch keeps `ResizeMode.COVER`.

**Edge cases:** animated GIF URIs hit the Image branch (not video), so they also get `contain` — acceptable. A transparent PNG will show the black `VIEWER_BG` behind it — acceptable, same as Instagram.

**Error handling:** no failure path for a simple prop change. If the image URI is unreachable, `Image` renders nothing (existing behaviour, unchanged).

---

## Fix 2 — Broken `createTextStatus` call in StoryCreatorModal (FR-2)

**Location:** `StoriesScreen`'s JSX, the `onPublish` prop passed to `<StoryCreatorModal>` (around line 2001 of stories.tsx).

The broken block:
```tsx
if (allMedia.length === 0 && caption.trim()) {
  await createTextStatus(music);  // ← wrong: passes StoryMusic | null as text
}
```

The fixed block:
```tsx
if (allMedia.length === 0 && caption.trim()) {
  await createTextStatus(
    caption.trim(),
    TEXT_BG_PALETTE[0].colors,   // default gradient — negro
    TEXT_FONT_SIZES[1].size,     // default 22pt — medium
    music,
  );
}
```

`TEXT_BG_PALETTE[0].colors` is `['#1a1a1a', '#2d2d2d']` and `TEXT_FONT_SIZES[1].size` is `22` — both are module-level constants already in scope at the call site, so no new imports are needed.

**Why these defaults:** when a user types text in `StoryCreatorModal` without selecting a background (that modal has no background picker), the black gradient is the safest neutral choice and matches WhatsApp's default. Medium font size (22) is readable without being overwhelming.

**Invariant:** `createTextStatus` already validates its own call by constructing the payload directly; TypeScript will catch type errors at compile time (`tsc --noEmit`).

**Edge cases:** if `caption.trim()` is empty after the guard check, the outer `if` prevents the call — no change here. If `storiesAPI.create` fails, `createTextStatus` already shows an `Alert` and swallows the error; the `onPublish` callback must therefore not rethrow. The existing `catch` block at the outer level in `onPublish` handles any unexpected rethrow.

---

## Fix 3 — New `TextStatusEditorModal` and third menu entry (FR-3 through FR-9)

### State variable

One new boolean added to `StoriesScreen`:

```tsx
const [showTextEditor, setShowTextEditor] = useState(false);
```

Placed alongside the existing `showStoryCreator` boolean for grouping clarity.

### Menu entry

The `myStoryMenu` modal renders its action items from an inline array literal (lines ~1890–1896). A fourth item is inserted **before** `xtVerMiEstado` (see note on order below):

```tsx
{ icon: 'text-fields' as const, color: '#f59e0b', label: tr('xtTexto'),
  onPress: () => { setShowTextEditor(true); setMyStoryMenu(false); } },
```

`text-fields` is an existing Material Icon available via `MIcon`. The amber colour (`#f59e0b`) visually distinguishes the text entry from photo (purple) and add (teal). `xtTexto` already exists in all four language blocks.

The array type is `as const`, which TypeScript narrows strictly — the icon string must be an accepted icon name. `text-fields` was verified present in the Material Icons set supported by `@expo/vector-icons`. If a TypeScript error arises, `format-color-text` or `article` are safe alternatives.

The menu entry appears between `xtAnadirEstado` and `xtVerMiEstado` so that the two creation options are grouped together.

### `<TextStatusEditorModal>` JSX placement

The modal is rendered at the bottom of `StoriesScreen`'s return block, between the `<StoryCreatorModal>` and `<LiveStreamModal>` mounts:

```tsx
<TextStatusEditorModal
  visible={showTextEditor}
  onClose={() => setShowTextEditor(false)}
  onPublish={createTextStatus}
/>
```

It receives `createTextStatus` directly as its `onPublish` prop so the editor does not need to know about `meId`, `loadStories`, or the notification logic — all of that already lives inside `createTextStatus`.

### `TextStatusEditorModal` function

Defined as a standalone `function` (not arrow, for consistency with `StoryCreatorModal`, `MomentCreateModal`, etc.) at the bottom of `stories.tsx`, before the channel styles block.

**Props signature:**
```tsx
function TextStatusEditorModal({
  visible,
  onClose,
  onPublish,
}: {
  visible: boolean;
  onClose: () => void;
  onPublish: (text: string, bgColors: [string, string], fontSize: number, music?: StoryMusic | null) => Promise<void>;
})
```

This matches the existing `createTextStatus` signature exactly.

**Internal state (all local, no context, no Zustand):**
```tsx
const [text,         setText]         = React.useState('');
const [selectedBgIdx,setSelectedBgIdx]= React.useState(0);       // index into TEXT_BG_PALETTE
const [selectedFsIdx,setSelectedFsIdx]= React.useState(1);       // index into TEXT_FONT_SIZES (medium default)
const [publishing,   setPublishing]   = React.useState(false);
```

**Reset on close:** `React.useEffect(() => { if (!visible) { setText(''); setSelectedBgIdx(0); setSelectedFsIdx(1); setPublishing(false); } }, [visible]);`

**Modal props:** `animationType="slide"`, `presentationStyle="fullScreen"`, `statusBarTranslucent`, `onRequestClose={onClose}`. Full-screen because the preview must fill the device height, matching WhatsApp/Instagram patterns.

### Layout (top to bottom)

1. **Close button row** — `position:'absolute', top: insets.top + 10, left: 14, zIndex: 10`. `TouchableOpacity` → `MIcon name="close"` white. No title text (WhatsApp pattern: the full-screen preview is self-explanatory).

2. **Publish button** — `position:'absolute', top: insets.top + 10, right: 14, zIndex: 10`. `TouchableOpacity` disabled when `!text.trim() || publishing`. Shows `ActivityIndicator` when `publishing`, else `tr('xtPublicar')` text with white bold font. Background: `rgba(0,0,0,0.4)`, `borderRadius:20`, `paddingHorizontal:16, paddingVertical:8`.

3. **Full-screen preview** — `flex:1`, `justifyContent:'center', alignItems:'center'`. Contains:
   - `LinearGradient` with `colors={TEXT_BG_PALETTE[selectedBgIdx].colors}` and `style={StyleSheet.absoluteFillObject}`.
   - `TextInput` overlaid at centre with `position:'absolute'`, `width:'80%'`, `multiline`, `textAlign:'center'`, `color:'#fff'`, `fontSize={TEXT_FONT_SIZES[selectedFsIdx].size}`, `fontWeight:'800'`, `textShadowColor:'rgba(0,0,0,0.3)'`, `textShadowOffset:{width:0,height:2}`, `textShadowRadius:6`, `autoFocus`, `placeholder={tr('xtEscribeAlgo')}` (already exists in all 4 languages), `placeholderTextColor:'rgba(255,255,255,0.45)'`, `maxLength:300`. No border, `backgroundColor:'transparent'`, `outlineStyle:'none'`.

4. **Bottom toolbar** — `position:'absolute', bottom: insets.bottom + 20, left: 0, right: 0, zIndex: 10`. Two rows stacked:

   **Font size row:** `flexDirection:'row', justifyContent:'center', gap:12, marginBottom:10`. Three `TouchableOpacity` buttons, one per `TEXT_FONT_SIZES` entry. Each shows the size label via `tr(fs.key)`. Selected one has `backgroundColor: 'rgba(255,255,255,0.3)', borderWidth:2, borderColor:'#fff'`; unselected has `backgroundColor: 'rgba(255,255,255,0.1)', borderWidth:1, borderColor:'rgba(255,255,255,0.3)'`. Both have `borderRadius:16, paddingHorizontal:14, paddingVertical:7`.

   **Background palette row:** `ScrollView horizontal`, `showsHorizontalScrollIndicator={false}`, `contentContainerStyle:{paddingHorizontal:16, gap:10}`. Maps `TEXT_BG_PALETTE` to swatches: `width:40, height:40, borderRadius:20`, `LinearGradient` fills each swatch. Selected one gets `borderWidth:3, borderColor:'#fff', transform:[{scale:1.15}]`; unselected gets `borderWidth:1.5, borderColor:'rgba(255,255,255,0.3)'`.

**`handlePublish` inside the modal:**
```tsx
const handlePublish = async () => {
  const trimmed = text.trim();
  if (!trimmed) return;             // button is disabled; guard is redundant but safe
  setPublishing(true);
  try {
    await onPublish(
      trimmed,
      TEXT_BG_PALETTE[selectedBgIdx].colors,
      TEXT_FONT_SIZES[selectedFsIdx].size,
      null,    // music: not in this editor
    );
    onClose();  // success → close modal; loadStories() already called inside createTextStatus
  } catch {
    Alert.alert(tr('error'), tr('xtNoSePudoCargar'));
    // modal stays open so the user can retry
  } finally {
    setPublishing(false);
  }
};
```

**Why `onClose()` is called only on success:** if `onPublish` rejects (network error), the modal stays open with the user's text intact for a retry. `createTextStatus` already shows an `Alert`, so no second alert is shown from here — however `createTextStatus` swallows its own error (via `finally`), so it **resolves** even on failure. The `catch` in `handlePublish` is therefore a belt-and-suspenders guard only. The modal will close after every resolved call. This is acceptable because `createTextStatus` already shows the error Alert before resolving — the user sees the error and the modal closes; they can re-open it. This matches `StoryCreatorModal`'s pattern.

**TypeScript consideration:** `TEXT_BG_PALETTE` and `TEXT_FONT_SIZES` are module-level constants defined above `StoriesScreen`. `TextStatusEditorModal` is a function defined below `StoriesScreen` in the same file, so both constants are in scope without any import.

---

## New i18n keys required

`storiesTextSmall`, `storiesTextMedium`, `storiesTextLarge` are referenced in `TEXT_FONT_SIZES` but do not exist yet in `src/translations.ts`. They must be added to all four language blocks (ES, FR, EN, PT).

| Key | ES | FR | EN | PT |
|---|---|---|---|---|
| `storiesTextSmall` | Pequeño | Petit | Small | Pequeno |
| `storiesTextMedium` | Mediano | Moyen | Medium | Médio |
| `storiesTextLarge` | Grande | Grand | Large | Grande |

No other new keys are required:
- `xtTexto` already exists in all four languages.
- `xtPublicar` already exists in all four languages.
- `xtEscribeAlgo` already exists in all four languages (used as placeholder).
- `error` and `xtNoSePudoCargar` already exist in all four languages.

The three new keys are added immediately after the existing `storiesText*`-adjacent area in each language block. The pattern to find the insertion point: each block already has `xtTexto: "..."` — insert the three new keys near it (after `xtNuevoEstado` / `xtTexto` grouping). The exact line numbers will shift during edits, so the implementer must locate them by content search.

---

## Files to modify

| File | Change |
|---|---|
| `egchat-mobile/app/stories.tsx` | (1) Fix `resizeMode` in `StoryViewer`; (2) Fix `createTextStatus` call in `onPublish`; (3) Add `showTextEditor` state; (4) Add `xtTexto` menu item; (5) Mount `<TextStatusEditorModal>`; (6) Add `TextStatusEditorModal` function |
| `egchat-mobile/src/translations.ts` | Add `storiesTextSmall/Medium/Large` to ES, FR, EN, PT blocks |

`storyParser.ts` — **no change required.** The filter at the `.filter(s => s.media_url || s.type === 'text' || s.caption)` line already passes slides with a non-empty caption once Fix 2 produces the correct payload.

---

## Edge cases

**TextInput focus on Android:** `autoFocus` triggers the soft keyboard on mount. The `LinearGradient` preview and toolbar must remain accessible behind the keyboard. Because the TextInput is absolutely positioned inside the full-screen view (not at the bottom), Android's default window resize will push the toolbar up. This is acceptable — the toolbar stays visible. If it causes layout issues, wrapping the bottom toolbar in `KeyboardAvoidingView` with `behavior="padding"` resolves it, but that is an implementation-time decision.

**Empty text guard:** the Publish button `disabled` prop prevents calls with empty text. The `handlePublish` guard is redundant but cheap. No Alert is needed for empty text; the disabled button is the feedback.

**Long text overflow:** `maxLength:300` prevents unbounded input. For very long texts the TextInput with `multiline` will grow naturally; the centered text may overflow the preview area, but the gradient background will still show correctly and the text will scroll within the input.

**Two accounts / feed refresh:** `createTextStatus` calls `loadStories()` after a successful `storiesAPI.create`. The feed list (`recentGroups`) is recomputed via `useMemo` from `groups`, which is set by `setGroups(parsed.groups)`. Because the new slide has `type:'text'` and a non-empty `caption`, `storyParser` will pass it, and it will appear in `recentGroups` (or in `myGroup`, since `isMe` will be true).

**Keyboard dismissal on close:** when `onClose()` is called (close button or post-success), the modal unmounts via `visible=false`. The `useEffect` reset fires. Any open keyboard will be dismissed by the modal unmount automatically on both platforms.

**`TEXT_BG_PALETTE` type safety:** `TEXT_BG_PALETTE[selectedBgIdx].colors` is typed as `[string, string]`, which matches `createTextStatus`'s `bgColors: [string, string]` parameter exactly. `LinearGradient`'s `colors` prop accepts `readonly string[]`; both directions are compatible.

---

## Testability

- Fix 1: visually verified by opening a photo state in `StoryViewer` — image is letter-boxed.
- Fix 2: verified by typing text in `StoryCreatorModal` with no photos/videos and publishing — the resulting slide appears in the feed with the correct caption.
- Fix 3 unit testable aspects: `handlePublish` logic is pure (given mocked `onPublish` and `Alert`); `React.useEffect` reset testable with shallow rendering. Integration test: open `TextStatusEditorModal`, type text, change background, change size, press publish — verify `onPublish` called with correct arguments.
- `npx tsc --noEmit` in `egchat-mobile/` after all changes verifies type correctness end to end.

---

## Explicit non-changes

- `storyParser.ts`: no modifications.
- `storiesAPI`, server routes: no modifications.
- `StoryViewer` text-slide rendering path (`!story.media_url` branch): no modifications — already shows `LinearGradient + caption`.
- `StoryCard` and `StoryBubble`: no modifications — already render text slides via the `previewText` path.
- Video branch `ResizeMode.COVER` in `StoryViewer`: unchanged.
- OTA publish: explicitly excluded.
