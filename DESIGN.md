---
name: gibstradamus
description: A private, local-only chat desk wearing the vendored Skill Monger system, dark only, with rose as its one signal.
colors:
  graphite-canvas: "rgb(21, 21, 23)"
  sidebar-coal: "rgb(27, 27, 28)"
  layer-2: "rgb(44, 44, 46)"
  layer-3: "rgb(53, 54, 56)"
  elevated-fill: "rgb(67, 69, 74)"
  label-primary: "rgb(249, 250, 251)"
  label-secondary: "rgb(207, 211, 214)"
  label-tertiary: "rgb(173, 178, 184)"
  label-caption: "rgb(129, 133, 140)"
  ink-on-accent: "rgb(21, 21, 23)"
  hairline-l1: "rgba(255, 255, 255, 0.06)"
  hairline-l2: "rgba(255, 255, 255, 0.12)"
  hairline-l3: "rgba(255, 255, 255, 0.16)"
  hairline-l4: "rgba(255, 255, 255, 0.2)"
  hover-wash: "rgba(255, 255, 255, 0.08)"
  active-wash: "rgba(255, 255, 255, 0.14)"
  rose-400: "rgb(233, 134, 183)"
  rose-500: "rgb(198, 69, 140)"
  rose-800: "rgb(85, 55, 69)"
  running-ink: "color-mix(in srgb, rgb(221, 84, 158) 55%, rgb(173, 178, 184))"
  success: "rgb(34, 197, 94)"
  warning: "rgb(245, 158, 11)"
  error: "rgb(242, 90, 90)"
  idle: "rgb(84, 85, 87)"
  menu-material: "rgba(48, 49, 54, 0.64)"
  mask: "rgba(0, 0, 0, 0.5)"
typography:
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif"
    fontSize: "26px"
    fontWeight: 500
    lineHeight: "32px"
  brand:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: "24px"
    letterSpacing: "0.04em"
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: "24px"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "22px"
  body-strong:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "20px"
  prose:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "24px"
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "20px"
  caption:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "18px"
  section-label:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "16px"
  code:
    fontFamily: "'SF Mono', 'JetBrains Mono', 'Fira Code', Consolas, 'Liberation Mono', Menlo, Courier, 'PingFang SC', 'Microsoft YaHei'"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: "19px"
rounded:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  panel: "28px"
  full: "999px"
spacing:
  "2": "2px"
  "4": "4px"
  "6": "6px"
  "8": "8px"
  "12": "12px"
  "16": "16px"
  "24": "24px"
components:
  send-disc:
    backgroundColor: "{colors.rose-400}"
    textColor: "{colors.ink-on-accent}"
    rounded: "{rounded.full}"
    size: "32px"
  send-disc-hover:
    backgroundColor: "{colors.rose-500}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
    typography: "{typography.body}"
  button-outline-hover:
    backgroundColor: "{colors.hover-wash}"
  button-sm:
    backgroundColor: "transparent"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.sm}"
    padding: "0 10px"
    height: "28px"
    typography: "{typography.caption}"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.label-secondary}"
    rounded: "{rounded.sm}"
    size: "28px"
  icon-button-hover:
    backgroundColor: "{colors.hover-wash}"
  session-row:
    backgroundColor: "transparent"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.md}"
    height: "32px"
    typography: "{typography.body}"
  session-row-selected:
    backgroundColor: "{colors.hover-wash}"
  search-field:
    backgroundColor: "transparent"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.md}"
    height: "32px"
    typography: "{typography.label}"
  user-bubble:
    backgroundColor: "{colors.layer-2}"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.xl}"
    padding: "10px 16px"
    typography: "{typography.body}"
  composer-card:
    backgroundColor: "{colors.layer-2}"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.panel}"
    typography: "{typography.prose}"
  back-to-bottom:
    backgroundColor: "{colors.layer-2}"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.full}"
    size: "34px"
  back-to-bottom-hover:
    backgroundColor: "{colors.layer-3}"
  menu-item:
    backgroundColor: "transparent"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.md}"
    padding: "6px 8px"
    typography: "{typography.label}"
  menu-item-danger:
    textColor: "{colors.error}"
  modal-dialog:
    backgroundColor: "{colors.layer-2}"
    textColor: "{colors.label-primary}"
    rounded: "{rounded.panel}"
    width: "380px"
  code-card:
    backgroundColor: "{colors.sidebar-coal}"
    textColor: "{colors.label-primary}"
    typography: "{typography.code}"
---

# Design System: gibstradamus

**This is not gibstradamus's own system.** The app wears **Skill Monger**, vendored in `static/design-system/` and specified in full upstream at `gdh-dev/DESIGN.md`, which is the authority for every token, class and rule. Skill Monger's UI is ported from DeepSeek Harness under the MIT licence; the notice and non-affiliation statement are in `static/design-system/NOTICE.md`, which must stay. **Never edit `static/design-system/` by hand**; it is a copy. This file records only the subset gibstradamus ships and how it uses it, so a new screen stays consistent. Where this file and upstream disagree about the system, upstream wins; where they disagree about gibstradamus, the shipped code wins.

## Overview

**Creative North Star: "The Graphite Workbench"**

The North Star is Skill Monger's, inherited unchanged. gibstradamus is one bench of it: a private chat with a local model, two columns on a graphite canvas. A coal sidebar lists sessions; the centre holds one transcript column over a composer card. Surfaces separate by small tonal steps and 0.5px white hairlines, corners follow the system's superellipse scale, and text is the platform sans at 12 to 14px. Nothing glows and nothing is set large; the one headline is the 26px name on the empty new-session screen.

Rose is the only colour with a voice. It fills exactly one control, the send disc, and otherwise appears as link ink, the focus ring, and the rose-tinted ink of a reply in progress. Everything else is ash on graphite, with green, amber and red reserved for state.

The interface stays quiet about its machinery: it never names the model, offers no picker, and shows the context window only as a small bar and a percentage. Conversations are called sessions everywhere.

**Key Characteristics:**
- Dark only, graphite canvas, depth by tone and hairline.
- Two-column frame: 280px sidebar, 56px rail, drawer on narrow windows.
- One transcript column, composer always seated beneath it.
- Rose as a signal; one rose fill on the whole screen.
- System sans at 14px, weights 400 and 500.
- Every hover gated on `(hover: hover)`; every motion has a reduced-motion fallback.

## Colors

Graphite and ash neutrals, one rose signal, three state colours. Components read the system's `--sm-alias-*` and `--sm-specific-*` tokens; the names below are this file's slugs for the resolved values.

### Primary
- **Rose Signal** (rose-400): the send disc's fill, link ink in replies, and the 2px focus ring.
- **Rose Press** (rose-500): the send disc under the pointer.
- **Running Ink** (running-ink): the rose-and-ash mix that colours the running status row ("Working for 32s") while a reply streams.
- **Rose Shadow** (rose-800): the ground of the hero's small "Local" badge, its only use.

### Neutral
- **Graphite Canvas** (graphite-canvas): the page and the centre column.
- **Sidebar Coal** (sidebar-coal): the sidebar column; the same value is the code block's well.
- **Layer 2** (layer-2): the user bubble, the composer card, the delete dialog, the Back to bottom button and the skip link.
- **Layer 3** (layer-3): hover of the floating Back to bottom button.
- **Elevated Fill** (elevated-fill): the inline rename field in a session row.
- **Ash Labels** (label-primary, label-secondary, label-tertiary, label-caption): titles and reply text; thinking text, snippets and icon buttons; timestamps, date headings, the status pill and the meter; the composer placeholder.
- **Hairlines** (hairline-l1 to hairline-l4): l1 strokes the row menu, l2 the composer card, l3 the sidebar's right edge and outline buttons, l4 the search field and rename field.
- **Washes** (hover-wash, active-wash): the hover and selected fill of rows and icon buttons, the meter's track, and the press of a ghost button.
- **Menu Glass** (menu-material): the row menu's translucent fill over a blurred backdrop.
- **Mask** (mask): the dim behind the delete dialog and the drawer.

### State
- **Success** (success): the "Ollama local" dot and a checked task-list item.
- **Warning** (warning): the context meter from 80% full.
- **Error** (error): the "Ollama offline" dot, the context meter from 95%, a failed turn's dot and title, rename and delete errors, and the Delete menu item.
- **Idle** (idle): an unchecked task-list item's dot.

### Named Rules
**The Rose Is a Signal Rule.** Rose marks where attention or action lives: the send disc, links, the focus ring, a reply in progress. It never fills a button, a row, a badge or a surface on a new screen. Destructive and primary actions here are outline buttons, not coloured ones.

**The Graphite Ink Rule.** A glyph on the rose disc is graphite (ink-on-accent), never white.

**The State Speaks Twice Rule.** A state colour never works alone: the meter changes its number's ink as well as its bar, the Ollama dot sits beside the words "Ollama local" or "Ollama offline", a failed turn pairs its red dot with a title.

## Typography

**Body Font:** the platform system sans (`-apple-system`, Segoe UI, PingFang SC ... Arial, sans-serif)
**Code Font:** SF Mono, JetBrains Mono, Fira Code, Consolas ... with no bare `monospace` tail

**Character:** an operating-system voice with no brand face. Hierarchy comes from tone and a single step of weight, not from size.

### Hierarchy
- **Headline** (500, 26px/32px): the name on the empty new-session screen, beside the sparkle mark. The only text above 18px.
- **Brand** (600, 18px/24px, 0.04em): "gibstradamus" in the sidebar's brand row. A mark, not a text style.
- **Title** (500, 16px/24px): the delete dialog's heading.
- **Body Strong** (500, 14px/20px): the session title in the conversation header, which is the page's `h1` but keeps the crumb's size.
- **Body** (400, 14px/22px): session rows, the user bubble, buttons, dialog copy.
- **Prose** (400, 14px/24px): reply markdown, with 16px between paragraphs; strong text is 600.
- **Label** (400, 13px/20px): the reasoning row and its summary, expanded thinking text, the failed-turn row, menu items, the search field.
- **Caption** (400, 12px/18px): small buttons, the status pill, the context percentage, search status, snippets, reply metadata.
- **Section Label** (500, 12px/16px, tertiary ink): the date headings in the session list (Today, Yesterday, Previous 7 days, Older).
- **Code** (11px/19px blocks, 12px inline): code cards and inline code, in the code stack.

### Named Rules
**The Two Weights Rule.** UI text is 400 or 500. 600 belongs to the brand name, strong markdown text and a failed turn's title.

**The Tabular Figures Rule.** Anything that counts while you watch (the running clock, "Thought for 19s", the context percentage, token counts, times) sets `font-variant-numeric: tabular-nums` so it does not jitter.

**The Two Sizes of Text Rule.** Conversation text (messages, the composer's readouts, the error page) is sized from `--sm-content-font-size` and its deltas, so one setting can scale it. Chrome (the sidebar, the skip link) keeps fixed pixel sizes.

**The Heading Keeps Its Row Rule.** A semantic heading (`h1` session title, `h2` "Sessions", `h3` date group) takes `font: inherit` and `margin: 0` and wears the design-system part's type. Document structure never changes the visual size.

## Layout

The frame is the system's app frame with two columns: sidebar and centre. The page owns the geometry and writes it inline: `280px minmax(0, 1fr)` by default, a 56px rail when the window is under 1024px or the owner collapses it (the choice is remembered), and under 768px a zero-width column with the sidebar as a drawer, `min(280px, 100vw - 48px)` wide, over a mask, with the centre made inert. Cmd/Ctrl+B toggles the sidebar; Cmd/Ctrl+K expands it if needed and opens search; Escape closes the drawer. A skip link, off screen until focused, jumps to the message box.

The sidebar stacks a brand row (sparkle mark, name, collapse toggle), then one section: a header row holding the "Sessions" label with the search and new-session icon buttons at its end, then the list. Opening search replaces the label and the new-session button with a full-width 32px field on the same row. Rows are 32px, grouped under date headings; rows carry a 12px leading pad, a 6px label gap and a 3px paint inset from the system's sidebar tokens.

The centre is a header (the session title, and a small "Reconnect Ollama" ghost button only while Ollama is down) over a scrolling body. The transcript is one centred column 64% of the centre's width, never narrower than 680px or wider than 880px; below a 744px centre the page sets the column to the centre's width less 64px (at least 260px). The composer card sits beneath it on the same axis, 32px wider. User bubbles align right and stop at about 70% of the column. Replies run the full column. Rows in the flow sit 4px apart within a turn, 12px after a response and 16px at a turn's tail. An empty session centres the hero (mark, name, composer) in the same seat.

Rhythm is the system's 2px/4px grid: 4, 6, 8 and 12px inside components, 16 and 24px around them. Controls keep fixed heights: 36px button, 32px row and field, 28px icon button and small button, 24px code-card action.

## Elevation & Depth

Depth is tonal. A surface is higher because it is one layer lighter, and it is separated by a 0.5px white hairline, not by a visible shadow. The floating parts take the system's elevation trios, in which the hairline does the work and the two soft shadows are nearly invisible on graphite.

### Shadow Vocabulary
- **Stroke** (`0 0 0 0.5px var(--sm-elevation-stroke-color)`): the hairline alone.
- **Panel** (stroke + `0 3px 8px rgba(0,0,0,.03), 0 0 16px rgba(0,0,0,.02)`): the Back to bottom button and the skip link.
- **Prominent** (stroke + `0 3px 8px rgba(0,0,0,.04), 0 0 20px rgba(0,0,0,.05)`): the row menu and the delete dialog.
- **Soft** (stroke + `0 4px 16px rgba(0,0,0,.03), 0 0 24px rgba(0,0,0,.03)`): the composer card.

### Named Rules
**The Hairline Does the Lifting Rule.** To separate, draw the 0.5px stroke through `--sm-elevation-*`; to lift further, step up a layer. Never add a darker or larger shadow.

## Shapes

Corners come from the system's fixed scale and curve along `superellipse(1.5)` where the engine supports it: 4px for skeleton bars, 8px for icon buttons, small buttons and the rename field, 12px for rows, buttons, menu items and the search field, 16px for search-result rows and the menu, 20px for the user bubble, 28px for the composer card and the dialog. True rounds (the send disc, Back to bottom, the meter bar, state dots, the "Local" badge) pair a 999px or 50% radius with `corner-shape: round`.

Borders are 0.5px hairlines, drawn as box-shadow on floating surfaces and outline buttons and as literal strokes on fields. No surface has a thicker edge or a coloured side stripe.

## Components

Use the vendored part first. Every class below is a design-system class (`sm-*`); the app's own additions are small local rules in a component's `<style>` block, under names without the `sm-` prefix.

### Buttons
- **Outline** (36px, 12px radius, l3 inset hairline, 8% wash on hover): every text action the app has: Cancel and Delete session in the dialog, "Start a new session" on the error page. The small size (28px, 8px radius, 12px text) is Retry on a failed turn.
- **Ghost small**: "Reconnect Ollama" in the header, shown only while Ollama is unreachable.
- **Icon buttons** (28px, 8px radius, secondary ink, 8% wash on hover; 36px in the rail): sidebar toggle, search, new session, the row's "more" trigger (24px), copy and regenerate under a message, wrap and copy on a code card (24px). Each has an `aria-label`; copy swaps to a check for one second.
- **Disabled:** 40% opacity.
- No filled primary button ships. The near-white primary exists upstream; reach for it only when a screen has one clear main action that is not sending.

### Session rows
- **Row** (32px, 12px radius): title in primary ink, ellipsized; at rest the trailing slot shows a short relative time in tertiary ink, or the 14px spinner while that session is replying. Hover and the open session take the 8% wash; the "more" trigger appears in the trailing slot.
- **Focus:** the row, not the link inside it, wears the ring (inset 2px), so the ring covers the trigger too.
- **Rename** happens in place: the title becomes a field on the elevated fill with an l4 hairline; Enter or blur saves, Escape cancels, and an error line in error ink sits under the row.
- **Search results** are 48px two-line rows on the 16px radius: title, then the matching passage in secondary ink with the matched words in primary ink at weight 500 and no highlight fill. Arrow keys move the active row, which takes the same wash.
- **Empty and loading:** "No sessions yet" under a 24px glyph, centred; two skeleton rows while a search runs; "No sessions match ..." as a status line.

### Menus and dialogs
- **Row menu:** the system's translucent menu surface, anchored under its trigger, with Rename, a separator, and Delete in error ink. It is a native popover; local zero-specificity resets remove the browser's popover chrome so the system's rules win.
- **Delete dialog:** the 380px modal on layer 2 with the 28px radius, a 16px title that asks the question, one sentence naming the session and the consequence, and two outline buttons. Cancel takes focus first. Deleting always asks.

### Composer
- **Card:** layer 2, 28px radius, l2 hairline with soft elevation. A text area that grows with the draft over a tool row. With keyboard focus the card, not the text area, wears the rose ring; pointer focus shows the caret only.
- **Status pill** (tool row, left): a 10px state dot and "Ollama local" or "Ollama offline" in 12px tertiary ink. No fill, no border.
- **Context meter** (tool row, right): a 56px by 4px capsule bar on the wash track and a percentage in 12px tabular type. Tertiary grey until 80%, warning amber from 80%, error red from 95%, bar and number together. It is a `role="meter"` with a spoken value.
- **Send disc:** a 32px rose circle with a graphite arrow, the only rose fill in the app; rose-500 on hover, 40% opacity when there is nothing to send. While a reply runs the same disc holds a stop glyph.
- **Placeholder:** caption ink, one line.

### Transcript
- **User message:** a right-aligned bubble on layer 2 (20px radius, 10px 16px padding) with the time and a copy button beneath it.
- **Reasoning row:** one quiet 24px line in tertiary ink: a think glyph, "Thinking" or "Thought for 19s", a 2px dot, then a one-line plain summary that ellipsizes. It steps to secondary ink under the pointer and opens in place to the thinking text as compact markdown, one tier under the reply (13px, secondary ink). Open, it shows its chevron at rest.
- **Reply:** markdown across the full column in primary ink. Links are rose with a small globe glyph and open in a new tab.
- **Task lists:** bullets are replaced by the system's 10px state dots, green for done and grey for open, centred on the item's first line; a done item's text drops to secondary ink.
- **Code card:** the code well with a header row (language in the code face, tertiary ink; wrap and copy actions), wrapped by default.
- **Running status:** while a reply streams, its action row's place is held by the still sparkle mark and a shimmering label in running ink: "Working", then "Working for 32s", or "Waiting for Ollama for 12s" when nothing has arrived after five seconds.
- **Failed turn:** a 13px row with a red dot, a red 600-weight title, the explanation in secondary ink, a small outline Retry beside the title, and the raw cause on one ellipsized line in the code face.
- **Tail actions:** copy, regenerate (latest reply only), then tertiary metadata: "Stopped" if it was, the token count, the time. Always visible on the latest reply; on earlier ones they fade in on hover or focus.
- **Back to bottom:** a 34px floating round button on layer 2 with panel elevation, shown only when the reader has scrolled away from the tail, seated above the composer at the column's end edge.
- **Announcing:** the transcript is a labelled region and never a live region. One visually hidden polite status element speaks a finished reply ("gibstradamus replied: ...") or "Reply stopped."; errors are `role="alert"`.

### Settings panel
- **Frame:** the system's settings root: a centred 824px panel on layer 2 over the mask, a 212px rail of pages, and a close button. Under 768px it fills the window and the rail becomes a strip. It opens from the Settings row at the sidebar's foot (a 36px button in the rail) and with Cmd/Ctrl+comma; Back and Escape close it and focus returns to the row.
- **Pages** are a title and titled group cards. Text settings are the system's fields (label, 34px input or a taller text area, a hint that becomes the error in error ink). They save when focus leaves them; a quiet "Saving…" then "Saved" sits beside the close button.
- **Dials** are settings rows with a three-stop segmented control, every control the same 312px so they read as one column; the row's description says what the chosen stop tells the model. Under a narrow panel the control drops below its label.
- **What the model is told** is a folded read-only block with a token estimate in tabular figures.
- **Context page:** two read-only rows (the window asked for, and the one loaded, in warning ink with a sentence beside it if they differ), the system's context-meter bar split into Character and notes (the system tint), Messages (the messages tint) and Free, with a swatch row for each, and a two-stop control for what happens when a session is full.

### Full session and compaction
- **Notice:** when a session is full, the system's composer notice sits above the card on the same axis, solid on layer 2 with an l2 hairline because the transcript scrolls under it. It says what happened and offers an outline "Compact and continue" and a ghost "New session". Sending is disabled while it shows.
- **Marker:** the system's "Context compacted" row sits in the transcript after the last message the summary covers. It opens in place to show the summary in secondary ink, so the owner can read exactly what the model was given.

### Empty and error pages
- **New session hero:** the sparkle mark and the name on one centred line with a small "Local" badge, an Ollama notice beneath it only when Ollama is down, then the composer.
- **Error page:** a centred column in the conversation root: a 16px/24px title at weight 500 (the dialog-title role), one line of secondary text, and an outline button back to a new session.

### Icons
Inline SVG from the system's sprite (`<svg class="sm-icon"><use href="#sm-icon-..."/></svg>`), drawn in `currentColor`, 14 or 16px in rows and 18px in the rail. The sparkle glyph stands in as the app's mark.

### Motion
Short and quiet, all from the system's sheets: 100ms colour changes, 120ms hover fills, 180ms for the search field opening, 200ms for the dialog, 300ms for the sidebar's collapse and the drawer. The only loops are the row spinner (1.5s), the running label's shimmer, and the search skeleton (2s). Each stops or shortens under `prefers-reduced-motion`. The context meter's bar grows over 200ms on the system's quint ease-out.

## Do's and Don'ts

### Do:
- **Do** build a new screen from `static/design-system/` parts first; check upstream `gdh-dev/DESIGN.md` for a part before writing a rule.
- **Do** put any local rule in the component's `<style>` block under a class name without the `sm-` prefix, reading `--sm-*` tokens for every colour, radius and elevation.
- **Do** load the system through the single import in `src/routes/+layout.svelte`; `sm.js` and the icon sprite are loaded once in `src/app.html`.
- **Do** call conversations "sessions" in every label, heading, message and `aria-label`.
- **Do** gate every hover behaviour behind `@media (hover: hover)` and give every transition or animation a `prefers-reduced-motion` fallback in the same block.
- **Do** keep the focus ring: 2px rose via `--sm-focus-ring-width` and `--sm-focus-ring-color`, on the container that reads as the control (the row, the composer card).
- **Do** pair a state colour with words or a number, and set changing numbers in tabular figures.
- **Do** keep headings semantic (`h1` title, `h2` section, `h3` group) while inheriting the part's type.

### Don't:
- **Don't** edit anything under `static/design-system/`, and don't remove `NOTICE.md`; don't use DeepSeek's names, marks or typeface anywhere.
- **Don't** add a light theme or a theme switch; the app is dark only.
- **Don't** fill anything but the send disc with rose, and don't put white ink on rose.
- **Don't** show the model's name or offer a model picker; the context meter is the only model readout.
- **Don't** make the transcript, or any part that streams, a live region; the one announcer speaks finished replies.
- **Don't** add a type size to the ramp above or set anything larger than the 26px hero headline, and don't use weights other than 400 and 500 outside the cases in The Two Weights Rule.
- **Don't** add a visible shadow, a thicker border or a coloured edge to lift a surface; step up a layer and draw the hairline.
- **Don't** invent a class that begins with `sm-`; that prefix belongs to the vendored system.
