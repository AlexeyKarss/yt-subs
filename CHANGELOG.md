# Changelog

**English** · [Русский](CHANGELOG.ru.md)

## 1.3.2

- English interface, primary documentation, public homepage and store screenshots; Russian document alternatives remain available.
- Store submission materials: original 16/32/48/128 icons, screenshots, promotional artwork, listing text and privacy answers.
- Bilingual public privacy policy and a link from the popup.
- Real installed-MV3 test in an isolated Chromium profile: Chrome APIs, sender metadata, CSP, storage, captions, alignment and off/on.
- Trust the exact extension origin and popup URL, including popup pages opened in a tab; reject page-origin commands.
- Package only the four explicitly allowed PNG icons; continue rejecting unexpected files.

## 1.3.1

- Internal security audit: aggregate caption-text, segment, window and transcript budgets, plus indexed active-cue lookup.
- Bounded streaming reads, decompressed-byte limits, timeout/concurrency limits and no redirects for extension caption requests.
- Reject XML DTD/ENTITY declarations, excessive depth/nodes and nested caption elements; validate stored ID types.
- Rate-limit page messages and parsing; do not serialize arbitrary diagnostics.
- Ignore synthetic keyboard events from the page.
- Separate popup/content privileges and restrict storage.local to TRUSTED_CONTEXTS.
- Bound search highlighting, debounce input by 120 ms, and add security/fuzz/package checks, pinned Actions, Dependabot and CodeQL configuration.

## 1.3.0

- Optional YT style sampling for native caption appearance/position, cached samples in gaps, and styling-only fallback.

## 1.2.0

- Global power switch with dynamic injection and cleanup.
- Independent tabs, per-video steps and memory for ten nonzero-offset videos.
- Compact header/settings, step on the left and offset on the right.

## 1.1.1

- Selected track name, automatic-caption marker and translation direction.

## 1.1.0

- Scrollable/searchable transcript, current-fragment highlight and two-click alignment without seeking.
- Removed the artificial ±600-second offset limit.

## 1.0.1

- Capture early/binary caption responses and ask the player to reload its selected track when needed.

## 1.0.0

- Manual offset, step, Z/X, popup, OSD and local persistence.
