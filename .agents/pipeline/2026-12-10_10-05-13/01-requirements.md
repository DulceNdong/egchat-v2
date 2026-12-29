# Requirements: Text-background states + photo fix + text-state feed visibility

**Files in scope:** `egchat-mobile/app/stories.tsx`, `egchat-mobile/src/utils/storyParser.ts`  
**Files explicitly out of scope:** server API (`egchat-api/index.js`), any OTA publish, any new package installation.

---

## Summary

Three changes to the stories/estados feature:

1. **Bug fix — photo proportion in StoryViewer:** photos displayed in full-screen are stretched because `resizeMode` is `"cover"`. Change it to `"contain"` so the aspect ratio is preserved.
2. **Bug fix — text-only states invisible in the feed:** `createTextStatus` is called with only `music` as the first argument instead of `(text, bgColors, fontSize, music?)`, meaning the published slide has an empty caption and defaults. Additionally, the `StoryCreatorModal`'s fallback path that calls `createTextStatus` does not pass the text, background colour, or font size gathered in the editor. Fix the call site so text-only states are published with their actual content and therefore pass the `storyParser` filter.
3. **New feature — dedicated text-state editor:** Add a "Texto" entry point in the state-creation flow that opens a full-screen editor modelled on WhatsApp/Instagram text stories. The editor allows composing a text state with a chosen gradient background and font size, then publishes it via the existing `createTextStatus` function.

**Assumptions:**
- `react-native-view-shot` is not in `package.json`; the request instructs us to skip it and publish via `storiesAPI.create` with `caption` + `background_color` directly (the server already accepts this and `StoryViewer` already renders it). No new packages.
- `storyParser.ts` line 90 already includes `|| s.caption` in the filter, so text-only slides with a non-empty caption already pass. The real visibility bug is the broken `createTextStatus` call that publishes an empty caption.
- The `StoryViewer` text-slide rendering path (gradient + caption centred) is already implemented and working. The new editor only needs to call `createTextStatus` with the right arguments.
- `TEXT_BG_PALETTE` (8 gradients) and `TEXT_FONT_SIZES` (3 sizes: 16/22/30) are already defined as module-level constants in `stories.tsx`. They should be reused.
- i18n: new user-visible strings must be added to all four language blocks (ES/FR/EN/PT) in `src/translations.ts`, following the project rule that every agent delivering translated literals must register them.

---

## Functional Requirements

### FR-1 — Bug fix: photo proportion
- In `StoryViewer`, the `<Image>` branch that renders a slide with a non-empty `media_url` (non-video) must use `resizeMode="contain"`.
- The `<Video>` branch is unaffected; it keeps `ResizeMode.COVER`.

### FR-2 — Bug fix: text-state call signature
- The `createTextStatus` callback in the `StoryCreatorModal`'s `onPublish` prop currently passes `music` as the first positional argument (`await createTextStatus(music)`). The function signature is `(text: string, bgColors: [string, string], fontSize: number, music?: StoryMusic | null)`.
- The fix must pass the actual `caption` as `text`, a valid `bgColors` pair (default to `TEXT_BG_PALETTE[0].colors` when no background has been selected by the user), and a valid `fontSize` (default to `TEXT_FONT_SIZES[1].size` = 22) so the published slide has real content.
- After the fix, a text-only state submitted through `StoryCreatorModal` (no images, no videos, caption filled) must result in a `StorySlide` with `type: 'text'`, a non-empty `caption`, and a valid `background_color` pair, which satisfies the `storyParser` filter at line 90.

### FR-3 — New "Texto" entry point in creation flow
- The existing "Mi estado" long-press / menu (currently shows "Subir foto/video" and "Añadir estado") must include a third option labelled with `tr('xtTexto')` (the translation key already exists in all four languages).
- Pressing "Texto" opens a new full-screen `TextStatusEditorModal` without dismissing the main screen.

### FR-4 — Text status editor UI
- The editor is a full-screen modal (`animationType="slide"`, `presentationStyle="fullScreen"`).
- It contains:
  - A live preview area that fills most of the screen, showing the typed text centred on the currently selected gradient background.
  - A multi-line `TextInput` overlaid on the preview (or positioned below it), with white text, auto-focused on open.
  - A horizontal scrollable palette of the 8 `TEXT_BG_PALETTE` gradients rendered as small colour swatches. The selected one is visually indicated (border or scale).
  - A row of 3 font-size buttons corresponding to `TEXT_FONT_SIZES` (Small/Medium/Large). The selected size is visually indicated.
  - A "Publicar" button that is disabled when the text field is empty.
  - A close/back button that dismisses the modal without publishing.

### FR-5 — Publishing from the text editor
- Pressing "Publicar" calls `createTextStatus(text.trim(), selectedBg.colors, selectedFontSize, null)`.
- While publishing (`uploading === true`), the button shows an activity indicator and is non-interactive.
- On success the modal closes and the feed reloads (via the existing `loadStories()` already called inside `createTextStatus`).
- On error, an `Alert` is shown; the modal stays open.

### FR-6 — Preview in the feed (StoryCard / StoryBubble)
- Text-only slides already render a gradient + caption in `StoryCard` via the existing `previewText` path in `StoryCard`. No change required here; it must continue to work after FR-2.

### FR-7 — Viewer rendering of text states
- `StoryViewer` already renders text-only slides with a `LinearGradient` + centred caption. No change required beyond the FR-1 `resizeMode` fix.

### FR-8 — TypeScript
- Running `npx tsc --noEmit` in `egchat-mobile/` must produce zero errors after all changes.

### FR-9 — i18n
- New translation keys introduced for the editor (e.g., button labels, placeholders) must be added in all four language blocks (ES, FR, EN, PT) of `src/translations.ts`.
- Existing key `xtTexto` ("Texto" / "Texte" / "Text" / "Texto") must be used for the menu entry; no new key needed for it.

---

## Non-Functional Requirements

- **No new dependencies.** `react-native-view-shot` is absent from `package.json`; the implementation must not add it or any other package.
- **No server changes.** The server already accepts `{ url: '', type: 'text', caption, background_color, font_size }` in the `media` array. The client must not modify any API endpoint or payload shape beyond what `createTextStatus` already sends.
- **No OTA publish.** The implementation step ends at a local commit; the step prompt explicitly rules out publishing an OTA.

---

## Acceptance Criteria

1. Opening `StoryViewer` on a photo state: the image is letter-boxed/pillar-boxed to fit the screen without cropping, and no portion of the image extends beyond the screen bounds.
2. Posting a state with only caption text via `StoryCreatorModal` (no photos, no videos) results in a slide visible in the feed carousel and list with the caption text shown; the slide type is `text` in the parsed data.
3. The "Mi estado" action menu contains a "Texto" (or locale-equivalent) option alongside the existing two options.
4. Tapping "Texto" opens the text editor full-screen.
5. The editor shows a live preview: the typed text appears centred on the selected gradient background in real time.
6. All 8 background gradients are selectable and the preview updates immediately on selection.
7. All 3 font sizes are selectable and the preview text size updates immediately.
8. The "Publicar" button is disabled (non-interactive) when the text field is empty or contains only whitespace.
9. Posting from the text editor results in a state visible in the feed within the same session (after `loadStories()` returns).
10. `npx tsc --noEmit` exits with code 0 after the changes.
11. No existing functionality in `stories.tsx` (video playback, reactions, reply, moments, live, channels) regresses.
12. All new user-visible strings exist in ES, FR, EN, and PT in `src/translations.ts`.

---

## Out of Scope

- `react-native-view-shot` capture-and-upload flow (no package available; direct API publish is the approach).
- Server-side changes of any kind.
- Animated text effects, stickers, or drawing tools beyond what is described.
- Font family selection (only size selection is required).
- Story expiry, deletion, or analytics flows.
- OTA publish or TestFlight build.
- Any screen other than `app/stories.tsx` and `src/utils/storyParser.ts` (and `src/translations.ts` for i18n strings).
