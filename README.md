# YouTube Subtitle Sync

**English** · [Русский](README.ru.md)

[![Checks](https://github.com/AlexeyKarss/yt-subs/actions/workflows/checks.yml/badge.svg)](https://github.com/AlexeyKarss/yt-subs/actions/workflows/checks.yml)
[![CodeQL](https://github.com/AlexeyKarss/yt-subs/actions/workflows/codeql.yml/badge.svg)](https://github.com/AlexeyKarss/yt-subs/actions/workflows/codeql.yml)

**YouTube subtitles earlier or later — without seeking the video.**

- **Z / X** adjust the offset; set an exact value and step in the popup.
- **Search the received transcript**, with the current fragment highlighted.
- **Click a fragment twice** to align it with the current playback time.
- **Remember 10 videos**, keep open tabs independent, and switch integration off completely.
- **YT style** optionally follows YouTube's caption appearance; off by default.

Chrome Manifest V3 · no backend, analytics or runtime dependencies · local settings.

[Project website](https://alexeykarss.github.io/yt-subs/) · [Privacy policy](https://alexeykarss.github.io/yt-subs/privacy.html)

## Install

1. Download **youtube-subtitle-sync.zip** from the [latest release](https://github.com/AlexeyKarss/yt-subs/releases/latest) and extract it into a separate folder.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked**, select the extracted folder, and reload YouTube. When installing from the source repository, select [`extension/`](extension/) instead.

Open a regular YouTube video and enable CC. **Positive** offsets delay captions; **negative** offsets show them earlier. Offset, step and YT style belong to the current video; the power switch applies to all YouTube tabs. The interface is in English.

Works with available manual, automatic and translated tracks. YouTube internals may change; Shorts, embedded players and live streams are unsupported. [Usage and limitations →](docs/USAGE.md)

## Develop or reproduce

```sh
npm test
python tools/package.py
```

These commands need Node.js 22+ and Python 3.12+, without installing npm packages. Playwright is a development dependency for browser checks.

- [OPEN PROMPT](OPEN_PROMPT.md): an agent task for reproducing the project's functionality and architecture.
- [Contributing](CONTRIBUTING.md) · [Architecture](docs/ARCHITECTURE.md) · [Security](docs/SECURITY.md)
- [Tests and their limits](docs/TESTING.md) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)
- [Internal audit](docs/SECURITY_AUDIT_2026-10-29.md) · [Report a vulnerability](SECURITY.md)
- [Chrome Web Store submission kit](store/SUBMISSION.md): listing text, artwork, privacy answers and publisher steps.

`extension/` is ready for Load unpacked. Generated packages live in ignored `dist/`; local research, profiles and screenshots live in ignored `.local/`.
