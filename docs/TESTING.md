# Testing and limits of the result

**English** · [Русский](TESTING.ru.md)

Extension version: **1.3.2**. Internal audit: October 29, 2026; store preparation and real installed-MV3 verification: December 2–3, 2026.

- 36 unit checks for pure logic, the MAIN bridge and worker.
- 25 security checks, including repeated bridge tests, context validation and trusted popup-in-tab handling.
- 33 ordinary browser scenarios and 10 browser security scenarios, including 3,000 XML mutations and a real CDP isolated world.
- 8 scenarios using an actually installed MV3 extension and real Chrome APIs/CSP/storage restrictions in a separate profile.
- 4 packaging tests for allowlist, hashes, reproducibility, unexpected/nested files and malformed PNGs.
- Default fuzzing: 30,000 cases; the extended audit run used 300,000 cases across three fixed seeds.

## Reproduce

```sh
npm test
npm run test:security
npm run test:fuzz
npm run test:package
npm run package
npm ci --ignore-scripts
npx playwright install --with-deps chromium --no-shell
npm run test:browser
npm run test:security:browser
npm run test:extension
npm run store:assets
npm run store:prepare
npm audit --audit-level=low
```

See [Contributing](../CONTRIBUTING.md) for runtime overrides. Full Chromium is used by all browser suites; installed-extension tests require its persistent context rather than a personal Chrome profile.

Set YSS_FUZZ_CASES=100000 for 300,000 cases (three seeds). PowerShell: `$env:YSS_FUZZ_CASES='100000'`; POSIX: `YSS_FUZZ_CASES=100000 npm run test:fuzz`. Seeds are 367127, 3735928559 and 305419896. Failures print seed/iteration/state. Run fuzz-worker.cjs with YSS_FUZZ_SEED and the same count to reproduce one sequence. Each child has a 256 MiB V8 heap and 40-second wall deadline; the wrapper has 130 seconds. These are test-process limits, not extension runtime caps. This is structure-aware/mutation fuzzing, not coverage-guided fuzzing. Browser XML/security and installed-extension scripts have their own bounded deadlines.

Generated results and raw screenshots are in ignored `.local/artifacts/`; browser profiles are under `.local/installed-profiles/`. Store artwork is intentionally committed; ZIPs and submission kits remain in ignored dist/.

## Coverage

| Area | Scenarios |
|---|---|
| Input/time | Signs, comma/decimal/scientific input, no artificial ceiling, overflow, exact boundaries, pause/seek/rate changes |
| Keyboard | Z/X, fractional/rapid edits, held/modifier/editable/shadow/ARIA exclusions, synthetic-event rejection, fullscreen OSD |
| Caption data | JSON3, progressive/append windows, XML, early/binary responses, language/translation, CC, request failures |
| Transcript | Scroll/search/highlights, original times, active row, two clicks without seek, revision invalidation, ads |
| Persistence | Ten nonzero IDs, MRU restore/eviction, zero removal, session-only zero settings, migration, concurrent writes/failures |
| Lifetime | SPA, reload, independent tabs, no scripts while off, cleanup/reconnection without duplicates |
| Appearance | Default off, fixed whitelist, position/font/color/background/opacity/shadow/padding, fullscreen, cache and error fallback |
| Security | XSS payloads remain inert, no unrelated requests, spoofed contexts/messages, prototype keys, XML declarations, resource limits/floods |
| Installed MV3 | Real manifest/worker/sender metadata, storage denial to content, CSP without debugger bypass, real track capture/commands and power cleanup |
| Store package | Versions, description lengths, icon paths/dimensions, RGB screenshots/promos, exact files and SHA-256 |

## CI evidence and limitations

The first repository commit `31bc9db` passed [Checks](https://github.com/AlexeyKarss/yt-subs/actions/runs/46956410007) and [CodeQL security-extended](https://github.com/AlexeyKarss/yt-subs/actions/runs/46956409873). The current result is on [Actions](https://github.com/AlexeyKarss/yt-subs/actions). Checks run on PRs/main pushes; weekly fuzzing uses 300,000 cases. npm audit finds known advisories, not every vulnerability. See the [historical internal audit](SECURITY_AUDIT_2026-10-29.md).

Ordinary fixtures use controlled HTTP/media time and adapted Chrome APIs. The security fixture adds real isolated-world execution. The installed suite loads genuine MV3/Chrome APIs with original generated WebM media and routed YouTube responses; no personal profile or account is imported. None of these proves current compatibility with every live YouTube video/track/account, store permission prompts or publisher/payment flows.

Version 1.0.1 was separately live-tested with an ordinary en-GB track; native selectors/styles were inspected during 1.3.0 development. A fresh anonymous attempt at the original video reached YouTube's sign-in/bot-check gate, so live playback/track verification remains a publisher step. Do not treat demo screenshots as a successful live-service test.

## Live smoke test before submission

1. Reload the installed extension and a normal YouTube video, enable CC, and compare +5, -5 and fractional offsets.
2. Try a manual track, automatic captions and an available translation; switching language must invalidate old text/selection.
3. Check Z/X outside inputs, held keys, comments/search, fullscreen, pause, seek, playback rate and ads.
4. Search the transcript: first click selects/asks, second aligns without seeking.
5. Give two videos different offsets/steps; verify independent tabs, SPA/reopen restore, reset removal and eviction after eleven nonzero entries.
6. Switch off, reload/open a tab and confirm standard site behavior; on must restore without duplicate handlers.
7. Try YT style and native appearance changes; missing/error samples must fall back while captions remain usable.
