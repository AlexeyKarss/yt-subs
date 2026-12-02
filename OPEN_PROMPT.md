# OPEN PROMPT — reproduce YouTube Subtitle Sync

**English** · [Русский](OPEN_PROMPT.ru.md)

This is an open agent task for reproducing the project's functionality and architecture from scratch. It does not promise byte-identical output: implementations and YouTube internals change. Target version: 1.3.2. Use English for the interface, primary documentation, homepage and store screenshots. Retain Russian document alternatives and a bilingual privacy policy.

## 1. Product and deliverables

Build a minimal Chrome Manifest V3 extension that manually shifts an available YouTube caption track, without seeking, pausing/resuming or changing video speed/audio. Use vanilla HTML/CSS/JavaScript, no runtime npm dependencies, backend, telemetry, ads, account or remote executable assets. Ship an unpacked-ready extension folder, documentation, tests, a reproducible ZIP and SHA-256 inventory.

Support regular desktop /watch pages on exactly https://www.youtube.com and https://youtube.com. Do not claim Shorts, mobile, embedded/iframe, Music, YouTube TV, Picture-in-Picture or live-stream support. Preserve native captions whenever custom rendering cannot safely operate. Do not bypass YouTube access checks.

## 2. Timing, numeric input and shortcuts

- For media time t and offset d, show cues active at t − d. Positive delays captions; negative shows them earlier. Do not implement caption delay with timers that drift after pause/seek/rate changes.
- Accept finite signed decimal/scientific values, comma or decimal point and Unicode minus. No artificial ±600 ceiling or maximum step. Limit numeric strings to 128 characters; step is at least 0.001 seconds, default 0.5. Round ordinary values to milliseconds without overflowing large numbers. Reject NaN/Infinity and preserve the current value on arithmetic overflow.
- Physical Z decreases and X increases offset. Leave A/D to YouTube's 360° WASD controls. Require trusted browser key events; ignore modifiers, repeat/held keys, IME/composition, already consumed keys and editable fields including shadow/ARIA editors through composedPath. Do not log general keystrokes.
- Show one in-player offset OSD, updated in place and hidden 1.25 seconds after the last edit; support fullscreen and reduced motion. Do not intercept input outside supported/ready videos or during ads.

## 3. Compact popup

- Approximately 440×600 px, dark readable UI, compact header with original CC branding, YT style and On/Off switches.
- Step on the left, Subtitle offset on the right, with seconds units, + later / − earlier explanation, Z/X hints and Reset. Apply valid edits immediately without a save button. Keep focused drafts from being overwritten by status polling.
- Poll status at about 500 ms, avoid overlapping requests, bind drafts/actions to the original video ID and serialize rapid writes. Show loading, unsupported/live, missing-CC/track, unavailable data and storage errors in English. Reset means zero/native timing.
- Track label comes from YouTube metadata, with bounded text-only names and English auto-generated/auto-translated markers. Preserve provider language names and caption content as supplied.
- Include a user-initiated public privacy link; no remote fonts or libraries. Keep accessible labels, keyboard focus and status/error announcements.

## 4. Transcript and alignment

- Display all received text of the selected track with original timestamps, safe scrolling and a current-fragment highlight that does not constantly steal the scroll position. Current clears search as needed and scrolls to the active row.
- Case-insensitive string search filters the whole received transcript. Use text nodes and mark elements, never HTML interpolation or a regular expression built from user input. Debounce 120 ms and cap mark nodes at 5,000 per render without limiting which text is searched.
- First click on a fragment only selects it and shows: Show this fragment now? Click it again. The video will stay in place. A second click on that same selected row aligns it to media time at execution. Do not seek/pause/resume.
- Search, Escape, another video/track or a new content session disarm selection. Use a session UUID and track revision; reject obsolete align commands and alignment during ads.
- Group progressive ASR reveals into readable rows and align inside the final full-text fragment, normally about 50 ms after its anchor. Current highlighting and rendering share active-cue logic.
- Allow transcript loading at zero offset while native rendering continues. Popup status extends loading permission for 2.5 seconds; text is memory-only. Fetch full rows only on revision changes. Partial tracks provide only received data.

## 5. Per-video memory and independent tabs

- Offset, step and appearance preference affect only the current video in the current tab. Other open tabs, even for the same ID, retain their current values.
- Persist at most ten video IDs with nonzero offsets in chrome.storage.local, with step and appearanceSync. Zero removes the entire record. Watching at zero adds no record; changes to step/style at zero are session-only. Defaults are 0, 0.5 and false.
- Restore remembered values on reopen/SPA navigation. Applying or restoring a record makes it MRU; adding an eleventh evicts the least recently applied record without changing open tabs. The last saved same-ID record is used next time, without forcing a current-tab synchronization.
- A central worker queue serializes cross-tab storage writes, survives rejected operations and reports failures. Old offset keys migrate once, delete obsolete keys and retain at most ten entries; historical order of old records without timestamps cannot be recovered exactly.
- Use one offset for the whole video, without segment timing maps or cloud sync.

## 6. Genuine global power switch

Use only storage and scripting permissions and the two exact HTTPS YouTube host patterns. No all-sites, activeTab/tabs/webRequest permission, external message handlers, OAuth scope, iframe injection or web-accessible script.

Do not use static content_scripts. The worker dynamically registers MAIN and ISOLATED scripts only while on; before registration it reads power and restricts local storage to TRUSTED_CONTEXTS. Off unregisters future injection and removes owned DOM, styles/classes, listeners, timers, namespaces and pending requests from existing tabs. Restore fetch/XHR only if still owned; disposed references retained by others must be passthrough. New/reloaded pages while off receive no bootstrap script. On reconnects existing supported pages, without duplicate handlers or deleting memory.

Initial power races, invalidated contexts, closed/navigating tabs and other-extension wrappers need graceful cleanup/fallback. A tab may need reloading if Chrome already stopped its old scripts; do not overwrite another extension's newer wrapper.

## 7. Caption bridge, parsing and security

- Use a small MAIN-world component without Chrome privileges. Read chosen track metadata through the player, and observe only current-origin HTTPS /api/timedtext fetch/XHR responses. Return the native response/promise/arguments unchanged; do not duplicate/retry the player's failed request.
- Keep up to four observations per navigation epoch to handle responses before selected-track metadata. Discard stale video/track/language/kind/translation responses. Preserve signed URL parameters. If needed, ask the player once to reload its chosen captions without changing CC/language/playback. Own fallback requests are bounded to three attempts with timeout and redirect:error, same-origin credentials, JSON3 format and no arbitrary URL command.
- Stream own/clone fetch bodies up to 8 MiB decompressed bytes, at most two parallel readers, with a 12-second deadline and cancellation on dispose. Do not await tee cancellation that waits for the native branch. A timed-out partial body must never become accepted data.
- Support JSON3 and legacy caption XML; XHR may be text/JSON/arraybuffer/blob/document. Apply body-size, type and identity validation. No eval, Function, innerHTML or remote imports. Insert captions with textContent.
- Budgets: 8,388,608 UTF-16 body units, 100,000 events, 150,000 processed segments, 10,000 segments per event, 8,388,608 aggregate retained cue-text units, 20,000 per cue, 32 unique windows, 20,000 rows. Reject decreasing segment times. Index active cues by window instead of scanning the whole track each frame.
- Reject XML DTD/ENTITY before DOMParser; bound depth to 64 and nodes to 200,000, reject nested caption nodes, extract text only and never insert parsed nodes into the live DOM. Recognize synchronous-parser and native-browser-memory limits honestly.
- Process up to 20 page messages per second, coalesce parsing to once per 500 ms, suppress unchanged failed bodies, and never serialize arbitrary diagnostic objects. Keep diagnostics free of tokens/URLs/transcript text.
- Reject synthetic MessageEvent before reading event.data; real postMessage uses structured clone. Check source, origin, schema, video ID and track key. This does not authenticate JavaScript already on the same origin; document caption integrity/availability risks on a compromised page.
- Restrict local storage to trusted extension contexts before normal operation. Worker commands check own extension ID and exact popup origin/URL or a top-frame permitted YouTube sender. Only the exact trusted popup controls power; content settings requests are limited to that sender's current video ID. The popup may have sender.tab when opened as a tab; do not reject it for that reason. Content UI commands check the same trusted popup identity; fixed worker shutdown is allowed.

## 8. Rendering and optional appearance

At zero or on track/CC/live/ad failure, native YouTube rendering remains available. For usable nonzero offsets, render safe text in an owned closed shadow root inside the player and hide native captions only through an owned removable style/class. Never permanently edit/delete native caption elements. Limit custom visible text to three lines; do not promise exact multi-window/karaoke behavior. Closed shadow DOM is not an independent security boundary.

YT style is per-video and off by default. Sample native caption-window/captions-text/segment appearance at most every 150 ms through the existing render loop. Copy a fixed whitelist of computed font, size, colors, separate text/window background, opacity, shadow/stroke, padding, radii and direction/alignment; never cssText, arbitrary HTML, background-image, filter or URL-bearing rules. Normalize geometry to the player, anchor top/bottom and left/center/right, cap width at 96%. Use our text width, not the native cue's width.

Cache only the last valid sample for the current attachment. Gaps use cache; missing/error samples use the usual style. Disable clears copied styles and stops reading. Navigation disables sampling until that video's preference loads. Do not create independent module timers/observers or change media timing through appearance.

## 9. Repository, privacy and store materials

- Keep installable code under extension/, development tests/tools outside it, and original artwork under assets/. Ignore local profiles, diagnostics, research clones, secrets, node_modules and generated dist/.
- Provide English README, usage, architecture, contributing, security, testing, changelog, research/audit and this open prompt; link full Russian alternatives. Preserve historical audit scope and pinned research references without claiming independent certification or new live coverage.
- Use one root MIT license, included by packaging. Research existing extensions for architecture, but do not assume permission to copy unlicensed source or graphics; use original code/artwork.
- Provide original SVG/PNG icons (16/32/48/128), at least three 1280×800 screenshots of the genuine installed UI using original demo media, a 440×280 promo and optional 1400×560 marquee. Clearly label synthetic/demo media; do not imply a live YouTube test or Google endorsement.
- Publish an English-first homepage and bilingual privacy policy from canonical PRIVACY.md, with no tracking/scripts/remote fonts, plus an in-popup privacy link. Disclose local captions/video IDs/UI actions and transient signed caption/auth request data honestly. No developer data collection backend or data sales.
- Prepare English-default listing, optional Russian description, single-purpose/permission/remote-code/data-use answers, reviewer steps and an owner submission checklist. Do not invent publisher identity/payment/trader details or submit legal certifications on the owner's behalf.
- Separate the extension ZIP (manifest at root) from the outer materials ZIP. Package only named source files, exact icon paths and LICENSE; reject unexpected files/links and produce hashes. The store kit also uses an explicit allowlist. Same input bytes must reproduce the extension ZIP.

## 10. Verification and acceptance

Use meaningful logic, worker/bridge, browser, security, package and seeded fuzz checks. Exercise malicious HTML/SVG/XML, prototype keys, bounded reads/timeout/concurrency, resource amplification/floods, forged senders/events, stale responses, navigation/storage failures and power cleanup. Seeded fuzz children need heap and wall deadlines and reproducible failure coordinates. Check real XML/DOM and unexpected-request absence in Chromium.

Also install genuine MV3 into a separate persistent Playwright Chromium profile: no Chrome API mocks. Verify actual sender metadata, content-world storage denial, CSP with CDP eval bypass explicitly disabled, real caption requests against a controlled fixture, alignment without seeking, persistence and off/on. Never use a personal browser profile for these automated tests.

Run all changed-path checks, inspect artwork visually and validate public pages on mobile/desktop. CI runs on PRs/main pushes, cancels obsolete runs, pins Actions to full SHAs and uses minimum token permissions. Dependabot and CodeQL security-extended are configured. Do not claim a CI, independent audit, store submission or live-account test that did not happen.

Complete ordinary YouTube live smoke testing before store submission. If access requires login/bot verification, do not bypass it; document the remaining owner step. Account registration/payment, publisher details, final data-use certifications and submission to Google belong to the owner.

Priorities: correct media-clock synchronization, reliable native fallback/power cleanup, independent tabs, local data, minimal permissions, honest documentation and an optional appearance mode that can safely fail back.
