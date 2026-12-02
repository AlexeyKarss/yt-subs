# Security model

**English** · [Русский](SECURITY.ru.md)

Current version: 1.3.2. The internal audit of 1.3.1 is dated October 29, 2026; additional real installed-MV3 checks were added during store preparation. See the [historical report](SECURITY_AUDIT_2026-10-29.md), [current tests](TESTING.md), [privacy policy](../PRIVACY.md) and [private reporting instructions](../SECURITY.md). No independent certification or browser/YouTube audit is claimed.

## Permissions and contexts

| Access | Purpose |
|---|---|
| storage | Global power flag and local settings for up to ten nonzero-offset video IDs |
| scripting | Conditional injection, removal and reconnection of owned scripts |
| Two HTTPS YouTube origins | Selected track/player access and cleanup, including SPA navigation from the homepage |

There is no activeTab/tabs/webRequest permission, all-sites access, iframe injection, external message handler, web-accessible resource or remote runtime library. The worker queries only permitted YouTube tabs for injection/cleanup, not general browsing history. Its script execution uses bundled files and a fixed MAIN cleanup function.

Before migration/registration, storage.local is restricted to TRUSTED_CONTEXTS. Content scripts use the worker instead of direct local storage. Own extension ID, exact popup URL/origin, or top-frame YouTube sender scope are checked. The exact trusted popup may include sender.tab when opened as a tab. Only the popup controls global power; content settings requests are limited to that sender's current video ID. Values/IDs are validated again and writes are serialized.

## Data and requests

- Stored data is the power flag and up to ten IDs with nonzero offsets, steps and appearance preferences. Zero removes a record. This local list can reveal adjusted videos. Captions, search text, track names, signed URLs and credentials are not persisted by the extension.
- There is no developer backend, analytics, advertising SDK, telemetry, sendBeacon or cloud sync. Optional homepage/privacy/support navigation is user-initiated.
- Additional caption requests use HTTPS on the current YouTube origin and exact /api/timedtext path, with same-origin credentials and redirect:error. Selected signed parameters remain intact. Commands cannot choose arbitrary destinations. The extension does not read passwords/cookies through a cookies API or send credentials to the developer.
- The bridge receives only activation and cleanup commands. It may ask the player to reload its chosen captions once without toggling CC, changing language, seeking or resuming playback. Four recent observations are kept in memory per navigation epoch.
- Popup receives track text/timing through internal Chrome messages. DOM diagnostics expose only offset/cue count, not signed URLs, tokens or caption contents. Ordinary site/media requests continue independently.

## Injection safety

Captions, metadata, messages and persisted values are untrusted. Caption HTML/SVG/MathML stays text via textContent. Search creates text nodes and mark elements using string comparisons, not user-built regular expressions. XML is parsed as XML; DTD/ENTITY declarations are rejected before DOMParser, nested caption nodes are forbidden, and parsed nodes never enter the live document.

Own runtime code has no eval, Function construction, caption HTML interpolation, innerHTML insertion, dynamic imports or remote execution. The popup CSP is script-src self; object-src none. Appearance copying uses a fixed computed-property list, never cssText, arbitrary HTML, background-image, filter or URL-bearing style rules.

Page messages check trusted browser delivery, source, origin, type, video/track identity and size. Synthetic MessageEvent is rejected before reading arbitrary data/getters; real postMessage data uses structured clone. Keyboard changes require event.isTrusted and ignore editable fields/modifiers/repeats. Stale transcript revisions cannot align a different track/session.

## Resource budgets

| Resource | Limit |
|---|---|
| Own fetch read | 8 MiB decompressed bytes, two concurrent readers, 12 seconds |
| Caption body string | 8,388,608 UTF-16 code units, independently of the fetch byte limit |
| Events / processed segments | 100,000 / 150,000; at most 10,000 segments per event |
| Aggregate retained cue text | 8,388,608 UTF-16 units; at most 20,000 per cue |
| Unique windows / transcript rows | 32 / 20,000 |
| XML | Depth 64, 200,000 nodes, no DTD/ENTITY or nested caption nodes |
| Page messages / parsing | 20 messages per second; coalesced parsing at most once per 500 ms |
| Popup highlighting | 5,000 mark nodes per render; 120 ms search debounce |

Excess/invalid caption data falls back to native rendering. Failed unchanged bodies are not reparsed repeatedly. Active lookup uses binary search per window. Non-monotonic segment offsets are rejected. A valid but unusually complex track can exceed these support limits.

These are not hard limits on total tab/process memory or CPU. Native XHR is already loaded by the site; Response.clone tee queues exist in the browser. Our branch counts processed bytes and cancels its own reading, not the native request. JSON.parse/DOMParser are synchronous; XML depth/node checks occur after DOM construction. Browser/OS profile backups and memory paging are outside the extension's control.

## Cleanup and supply chain

Off unregisters scripts and removes owned DOM, style nodes/classes, listeners, timers, namespaces and pending work. Original fetch/XHR are restored only while the current functions still belong to this extension; retained wrappers become passthrough. Reload fully clears an environment changed by other extensions. Initial power is checked before isolated listeners start.

Packaging allows ten named source files, four exact PNG icon paths and root LICENSE. Unexpected files/directories, links and invalid PNG signatures stop packaging. Same input bytes produce a reproducible ZIP with SHA-256 inventory; hashes are not publisher signatures. The store handoff ZIP also uses an explicit file list.

Actions are pinned to full SHAs, checkout does not retain credentials, npm ci ignores lifecycle scripts, and regular tests/fuzzing/npm audit run in CI. Only CodeQL's job has security-events:write; others use contents:read. Dependabot proposes updates. Original research, screenshots/profiles and generated ZIPs are ignored. Common-secret/API scans supplement review, not a comprehensive SAST guarantee.

## Remaining trust limits

JavaScript on the same YouTube origin can send real postMessage to forge caption state/text or stop the MAIN bridge. That channel cannot invoke privileged storage or arbitrary-fetch commands, but authenticity of captions on a compromised page is not guaranteed. Closed shadow DOM is not treated as an independent security boundary. Site styles and wrappers can conflict with other extensions.

Browser/OS bugs, other extensions, publisher/account compromise and malicious source updates are outside this audit. Actual installed-MV3 tests use a controlled YouTube fixture, not every live account/video. A recent anonymous live attempt hit YouTube's sign-in/bot-check gate. Independent review remains useful before broad distribution.
