# Internal security audit — October 29, 2026

**English** · [Русский](SECURITY_AUDIT_2026-10-29.ru.md)

Historical scope: YouTube Subtitle Sync 1.3.0 → fixed version 1.3.1. The audit was performed during development by the same agent editing the code; no independent review/certification is claimed. Later 1.3.2 installed-MV3 checks are documented separately in [TESTING.md](TESTING.md); they do not retroactively change this report's scope.

## Scope and threat model

All installable JS/HTML/CSS/manifest, packaging, public Git candidates, lockfile and CI were reviewed. Captions/metadata, JSON/XML, postMessage, YouTube DOM/styles, messages and damaged storage are untrusted. The boundary of a compromised content script with a still-trusted worker was considered separately.

Goals were to prevent caption code/HTML execution, page access to worker privileges/arbitrary requests, excessive work/intermediate memory, and cleanup/fallback failures. A malicious page already executes arbitrary JavaScript in its own world, so absolute availability of that tab cannot be guaranteed.

## Findings and changes

| ID | Assessment | Before | Fix / evidence |
|---|---|---|---|
| AUD-01 | Medium, availability | Small progressive JSON3 prefixes could retain far more text than the input size | Aggregate text, segment, row/window budgets; a small amplification input is rejected |
| AUD-02 | Medium, availability | clone().text() could buffer unknown-length bodies, without a shared reader limit | Streaming byte cap, cancellation after 8 MiB, two readers, 12 seconds; UTF-8/oversize/concurrency/timeout tests |
| AUD-03 | Low, availability | Arbitrary diagnostic objects were serialized before truncation; cycles/BigInt threw | Do not serialize page-owned objects; browser cyclic/BigInt regression |
| AUD-04 | Medium given an already compromised content script; boundary hardening | Own sender.id did not separate contexts; content could directly access local storage | TRUSTED_CONTEXTS, sender scope, popup-only power and current-video settings. Tests covered API configuration and sender rejection; actual installed enforcement was outside this historical audit |
| AUD-05 | Defense in depth | No explicit DTD/ENTITY or XML structure caps; a Chromium XXE exploit was not established | Reject declarations before parsing, bound depth/nodes/rows and forbid nested captions; XXE/CDATA/PI/XInclude browser corpus without requests |
| AUD-06 | Low/medium, availability | Repeated messages reran parsers and short search terms created many marks | Message/parse throttling, coalescing, 5,000 marks and 120 ms debounce; flood/late/oversize tests |
| AUD-07 | Supply-chain hardening | Packaging included every file under extension/ | Exact allowlist, reject links/directories/unexpected secrets, reproducible ZIP and hashes |
| AUD-08 | Low, settings integrity | Page dispatchEvent of KeyX reproduced offset 1 → 1.5 in a real isolated world | Require isTrusted for shortcuts and reject synthetic MessageEvent before getters; ordinary browser input remains tested |

Fuzzing also found a regression in the new active-cue optimization: unordered tOffsetMs could leave overlapping same-window prefixes. Such events are now rejected and a small case is retained as a regression. This was found during development of the fix, not established exploitation of the original release.

Existing safe text sinks were preserved. No caption-code execution path was found in the reviewed paths/tests; this is not a proof of absence of every possible vulnerability.

## Executed verification

- Logic, MAIN bridge and worker unit tests plus targeted trust/resource/prototype regressions.
- 33 ordinary browser scenarios covering timing, transcript, tabs, storage, appearance, fullscreen and cleanup.
- 10 browser security scenarios in Chrome 156.0.8078.48. CDP created a real isolated world; Chrome APIs remained adapted and popup used a synthetic origin.
- 300,000 seeded JSON/state cases: three seeds × 100,000, accepting 175,377 and controllably rejecting 124,623. Two extended runs took approximately 33 and 52 seconds under different load. Each child had 256 MiB V8 heap and a 40-second deadline; this is not a total-process/runtime memory guarantee.
- 3,000 browser XML mutations plus fixed attack payloads. Invariants included finite intervals, controlled rejection, no active HTML/code/unrelated requests.
- ZIP allowlist, SHA-256, byte reproducibility and rejection of unexpected files/directories, tested on temporary copies.
- npm audit reported zero known advisories for the then-current lockfile, including development/optional dependencies.
- Manual review of every installable file, supplemented by common-secret and forbidden-API/permission checks.

Environment: Node.js 24.14.1, Python 3.13, Windows. Raw results are in ignored .local/artifacts/. Commands and updated evidence are in [TESTING.md](TESTING.md).

## Prepared at audit time, not yet executed then

CI, npm audit, quick/weekly extended fuzzing, browser/package checks, SHA-pinned Actions, disabled npm lifecycle scripts, Dependabot, private-reporting policy and CodeQL security-extended were prepared. GitHub CI/CodeQL had not yet run at the audit date. Their later successful runs are linked in TESTING.md; no local CodeQL run was claimed.

## Residual limitations

1. Same-origin postMessage is not authentication against page JavaScript. Captions/state/styles can be forged and the MAIN bridge can be stopped; privileged commands are not exposed through it.
2. JSON/XML parsing is synchronous. Input caps reduce risk without strict tab CPU/memory guarantees. XML DOM is built before depth checks; native XHR and browser tee buffers exist independently.
3. Unusually complex valid tracks can be rejected, leaving native captions. Highlight caps do not limit searching the full received text.
4. Actual MV3 installation, native MessageSender/registration/CSP enforcement, live YouTube across accounts/OS versions and independent penetration testing were outside this historical audit. See later installed tests separately.
5. Fuzzing is not exhaustive. Comparing against the old interval algorithm can miss a shared bug; V8 heap is not total process memory.
6. Publisher/GitHub/OS/browser/other-extension compromise is outside scope. Independent review and publisher account protection remain valuable.

References: [Chrome security guidance](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure), [Storage API](https://developer.chrome.com/docs/extensions/reference/api/storage), [Response.clone tee behavior](https://developer.mozilla.org/en-US/docs/Web/API/Response/clone), [OWASP XXE prevention](https://cheatsheetseries.owasp.org/cheatsheets/XML_External_Entity_Prevention_Cheat_Sheet.html), [GitHub secure use](https://docs.github.com/en/actions/reference/security/secure-use), [CodeQL JavaScript queries](https://docs.github.com/en/code-security/reference/code-scanning/codeql/codeql-queries/javascript-typescript-built-in-queries).
