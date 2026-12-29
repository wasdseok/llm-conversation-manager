# Changelog

## 1.2.1 — 2026-12-27

- Restored support for the redesigned ChatGPT, Claude, and Gemini pages: conversation list, message, menu, and generation-state markup all changed.
- Found the ChatGPT history scroller again; its links now sit deeper than the previous search limit, which had stopped scans at the first visible rows.
- Accepted one page section per exchange, so conversations with several turns export again.
- Left provider labels, timestamps, toolbars, and suggestion cards out of exported messages, and kept paragraph, list, and table line breaks.
- Added a Chrome-based test with reduced copies of the current provider markup.

## 1.2.0 — 2026-08-15

- Added a ChatGPT indexed-turn fast path that skips the full sweep after a stable bottom-boundary probe.
- Replaced repeated full-conversation verification passes with one fail-closed top-to-bottom rendered-DOM pass for Claude, Gemini, and ChatGPT fallback cases.
- Reduced stability parsing to short rendered-text samples and one parse per changed scroll window; each uncached conversation now uses one fresh temporary-tab navigation instead of a current-page read followed by a second tab read.
- Added safe overlap, route, streaming, and final-window checks; results now declare `bounded-indexed` or `bounded-rendered` completeness metadata.
- Added ordered export concurrency capped at two temporary tabs while keeping deletion strictly serial.
- Moved short export-settle delays out of throttled inactive page timers and into the local extension background worker.
- Added rendered-geometry coverage and message-window identity checks so fully rendered pages can jump to the end while stalled virtualized pages fail closed instead of exporting an incomplete transcript.
- Added a 10-minute in-page memory cache for re-exporting the same normalized conversations in another format, capped by least-recent use at 250 conversations and 64 MiB.
- Pinned cache hits at the start of each batch so a large sequential re-export cannot evict its own pending hits.
- Kept the Chrome Web Store build free of private service APIs, cookie access, and authentication-token access.
- Bound each fresh export to the requested route plus an active conversation ID, rendered-surface ID, or exact freshly loaded title before accepting its messages.

## 1.1.0 — 2026-08-14

- Added separate select-all and clear-selection actions for the current title-search results, including matches beyond the rendered-row limit.
- Added an explicit **Show next** control so every loaded conversation can be displayed without rebuilding an unbounded list at once.
- Reworked list discovery to scan every relevant scroll container in both directions and require two stable ID passes before reporting completion.
- Ignored small layout jitter at list boundaries, stopped repeated edge scroll events, and kept partial-scan counts synchronized with late-discovered rows.
- Fail closed after an account, workspace, project, or Gem context change and expose an explicit page-reload recovery action before managing the new scope.

## 1.0.0 — 2026-07-31

- Initial Manifest V3 release.
- Added current-list scanning with virtual-row accumulation, context invalidation, and stable multi-selection.
- Added selected-conversation export to JSONL, Markdown, and static HTML.
- Added serial, fail-closed deletion scoped to each target's native menu and confirmation dialog.
- Isolated the manager in a closed Shadow DOM and required trusted user input for destructive confirmation.
- Added Korean and English UI.
- Added local-only privacy design, Store listing worksheet, and submission validator.
