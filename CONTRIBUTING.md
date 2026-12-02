# Contributing

**English** · [Русский](CONTRIBUTING.ru.md)

No extension build is required. Edit `extension/`, reload it on `chrome://extensions`, then reload YouTube tabs. See [OPEN_PROMPT.md](OPEN_PROMPT.md) for requirements and [USAGE.md](docs/USAGE.md) for behavior.

## Layout

```text
extension/       Installable extension only
assets/          Original SVG icon source
tests/           Logic, bridge, worker and browser checks
tools/           Packaging and store-material generators
docs/            Usage, architecture, security and static public pages
store/           Store listing, screenshots and submission instructions
.github/         CI, Dependabot and contribution templates
.local/          Ignored research, profiles and diagnostics
dist/            Ignored generated packages and submission kit
```

The root LICENSE is the canonical license; the packager includes it in the extension ZIP. Keep the `extension/` path stable for existing unpacked installations.

## Checks

Node.js 22+ and Python 3.12+ are required. The extension has no runtime dependencies.

```sh
npm test
npm run test:security
npm run test:fuzz
npm run test:package
npm run package
```

For browser checks:

```sh
npm ci --ignore-scripts
npx playwright install --with-deps chromium --no-shell
npm run test:browser
npm run test:security:browser
npm run test:extension
```

All browser suites use the full Playwright Chromium channel. `YSS_CHROME` can override the ordinary fixture browser; `YSS_CHROMIUM` can override the installed-extension browser. `YSS_NODE_MODULES` may point to a supplied node_modules directory. `PLAYWRIGHT_BROWSERS_PATH` may select a browser cache.

Results are written to `.local/artifacts/`. Ordinary fixtures adapt Chrome APIs. `test:extension` loads the real MV3 extension in a separate persistent Chromium profile and checks actual APIs, sender metadata, storage restrictions and CSP. It does not use your personal profile. Controlled player responses do not replace testing the current live YouTube service.

## Store materials

`assets/icon.svg` is original artwork. Run `npm run store:assets -- --icons-only` to generate extension PNGs. Run `test:extension` before `npm run store:assets` to capture the real popup with original demo media. `npm run store:prepare` validates dimensions, versions and manifest paths, generates public HTML from [PRIVACY.md](PRIVACY.md), and assembles `dist/chrome-web-store-submission.zip`.

Artwork and public HTML are committed; raw captures, browser profiles and final ZIPs are ignored. English is the default UI, documentation and listing language; preserve Russian document alternatives and the bilingual policy.

## Changes and reports

- Keep vanilla JavaScript, minimal permissions and no developer-operated network services.
- Validate timing, navigation, independent tabs, power cleanup, ten-video memory and appearance fallback as appropriate.
- Never interpret page data as HTML, executable code or arbitrary CSS.
- Keep manifest, package.json, package-lock.json and store listing versions consistent.
- Include Chrome/extension versions, public video ID, track and reproduction steps in a bug report. Do not publish cookies, authorization headers, signed timedtext URLs, tokens or private-page screenshots.

Changes to `main` go through PRs. `unit-and-package`, `browser-fixture` and `analyze` are required; squash merging is enabled. No second person's approval is required for the sole maintainer. Force pushing and deleting main are disabled.

CI runs on PRs and main pushes, with obsolete runs cancelled. Weekly runs expand fuzzing to 300,000 cases. CodeQL uses security-extended; only its job receives security-events:write. Other jobs have contents:read; Actions are pinned to full SHAs. Dependabot proposes updates. See [Actions](https://github.com/AlexeyKarss/yt-subs/actions), [TESTING.md](docs/TESTING.md) and [SECURITY.md](SECURITY.md).
