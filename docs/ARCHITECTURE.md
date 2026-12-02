# Architecture

**English** · [Русский](ARCHITECTURE.ru.md)

The installable extension uses vanilla JavaScript without a bundler or runtime npm dependencies. A small MV3 service worker owns dynamic injection and serializes local ten-video memory. Version 1.3.1 added resource budgets and trust-boundary hardening; 1.3.2 adds store assets, an English interface and real installed-extension verification.

| File | Responsibility |
|---|---|
| background.js | Conditional MAIN/ISOLATED registration, cleanup and centralized settings queue |
| core.js | Numeric/video validation, caption compilation/indexing, transcript rows and settings logic |
| page-bridge.js | MAIN-world observation of selected track metadata and same-origin timedtext responses |
| content.js | Isolated rendering, trusted shortcuts, navigation, lifecycle and popup commands |
| appearance.js | Optional read-only native appearance sampling and bounded property copying |
| popup.html/css/js | English controls, safe transcript/search, confirmation and privacy link |

## Injection and lifetime

There are no static content_scripts or web-accessible resources. The worker first restricts local storage to TRUSTED_CONTEXTS, migrates settings, and reads power state. While on, it registers a MAIN bridge and isolated core/appearance/content bundle for the two exact YouTube origins. Off unregisters them, sends shutdown to existing tabs and performs MAIN cleanup. New documents receive no bootstrap content script while off.

Cleanup removes owned DOM, style nodes/classes, listeners, timers and namespaces. The bridge aborts its request and restores fetch/XHR only if they still point to its own wrappers. Other extensions may retain older wrapper references; disposed wrappers become passthrough. Lifecycle guards avoid duplicate handlers on reinjection.

## Caption data

The bridge reads selected track metadata through undocumented player methods and observes only same-origin HTTPS `/api/timedtext`. Original fetch promises/responses and XHR arguments are preserved. Up to four observations bridge the race between early native responses and late selected-track metadata. Navigation increments an epoch so old responses are discarded.

Supported XHR bodies include text, JSON, arraybuffer, blob and document. Own fetch reads stream with byte/time/concurrency limits and disallow redirects. When needed, the player is asked once to reload the selected track using its own current authentication; the extension never toggles CC, changes language or alters playback to do so. Limited fallback requests preserve signed parameters and request JSON3. Server refusal falls back to native captions.

Track names use captionTracks.name (simpleText/runs), selected-language names, then language codes. English automatic/translation markers are added; provider names and caption text retain their original language. These strings are bounded and rendered as text, not persisted.

## Compilation, timing and transcript

Compile validates and sorts events, handles progressive tOffsetMs/aAppend windows, clips old intervals, bounds aggregate work/text and builds a per-window index. Non-monotonic segment offsets are rejected. At media time t and offset d, active cues are selected at t − d, using binary search per window rather than scanning the whole track each frame. Zero offset uses native rendering. Ads, CC off, live/unsupported data and failures have native fallback.

Transcript groups progressive cues into readable rows with an ID, original start/end and full-text anchor. The same active-cue selection drives popup highlights. A session UUID plus revision counter prevents stale alignment after reload/track/video changes. The popup fetches rows on revision changes instead of downloading them every 500 ms. Its status request extends transcript loading for 2.5 seconds without forcing the custom renderer at zero.

Two-click confirmation lives in the popup. Content independently verifies video ID, revision, row ID and ad state. Alignment reads current media time at execution and places it inside the row's final fragment, normally 50 ms after the anchor. It never seeks or changes play/pause. Search uses string matching and text nodes/mark elements, with bounded highlights and debounce.

## Appearance

YT style is off by default. At most once per 150 ms, the existing render loop samples caption-window/captions-text/segment geometry and an explicit set of computed CSS properties. Position is normalized to the player, with edge/center alignment and a 96% max width; width follows our text, not the native cue's width.

The last valid appearance is cached across native gaps. Missing initial samples use the usual style; read failures clear cache/inline styles without affecting timing/text. Disabling stops sampling and restores the usual appearance. There are no independent module timers/observers. Navigation disables sampling until that video's preference loads; the flag is persisted only in a nonzero-offset memory record.

## Settings and trust

The worker's queue serializes writes from all tabs. Memory contains only ten nonzero-offset IDs with offset, step and appearanceSync. Zero removes a record. Loads/restores move records to MRU; open tabs retain independent current state. UI edits carry video IDs so drafts cannot silently apply to a newly navigated video.

Worker/content messages check extension ID, exact popup origin/URL or top-frame YouTube sender scope. sender.tab is allowed for the exact trusted popup: a real popup page opened in a tab includes it. Page postMessage is not authenticated against JavaScript of the same origin; it exposes no privileged storage or arbitrary-fetch command. Synthetic MessageEvent/keyboard events are rejected. See [Security](SECURITY.md) for budgets and residual risks.
