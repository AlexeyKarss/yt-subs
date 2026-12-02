# Usage

**English** · [Русский](USAGE.ru.md)

## Install and start

Download the extension ZIP from the [latest release](https://github.com/AlexeyKarss/yt-subs/releases/latest), extract it, and select that folder using **Load unpacked** on `chrome://extensions` with Developer mode enabled. When using the source repository, select `extension/`. Reload open YouTube pages after installing or updating.

Open a regular desktop YouTube `/watch` video and enable CC. Open the extension popup. **Z / X step** is on the left; **Subtitle offset** is on the right. Values apply immediately without seeking, pausing or resuming playback.

| Action | Effect |
|---|---|
| Offset `+60` | Captions appear 60 seconds later |
| Offset `-60` | Captions appear 60 seconds earlier |
| Physical `Z` | Decrease offset by the current step |
| Physical `X` | Increase offset by the current step |
| Reset | Return to zero and native YouTube timing |

There is no artificial upper limit on offset or step. Values must be finite JavaScript numbers; scientific notation such as `1e6` is supported. Numeric input strings are limited to 128 characters. The step is at least 0.001 seconds, default 0.5. Ordinary values are rounded to milliseconds; large-number precision and actual rendering depend on JavaScript Number, browser frames and track timing. Overflow/invalid values are rejected.

## Transcript and two-click alignment

The transcript shows all received fragments of the selected track with their original timestamps. Scroll freely; active highlighting does not force your scroll position. Search is case-insensitive, filters the full text and safely highlights matches. Highlighting creates at most 5,000 marks per render, with a 120 ms debounce. **Current** clears the search if needed and scrolls to the displayed fragment.

1. Click a fragment once. It becomes amber and displays: **Show this fragment now? Click it again. The video will stay in place.** The offset has not changed.
2. Click the same fragment again. The offset is computed using the media time at that second click, and the fragment is displayed now. The video is not sought, paused or resumed.

A different fragment needs its own first click. Search, Escape, track/video changes and a new content-script session disarm the selection. Automatic-caption word reveals are grouped into readable rows; alignment anchors inside the final full-text fragment, usually 50 ms after its start. Ads reject alignment.

The transcript is available at zero offset while a selected track is accessible; the video still uses native captions. Opening the popup extends track-loading permission for 2.5 seconds at a time. Text and searches remain in memory. Partial responses provide only received fragments.

Track names come from YouTube and can remain in the track's language. Extension labels such as auto-generated/auto-translated are English; subtitle content is never translated by this extension.

## Power and YT style

**On / Off** applies to all YouTube tabs. Off removes the extension's DOM, CSS, listeners, timers and its own fetch/XHR wrappers, unregisters scripts and stops injection into new/reloaded pages. It keeps saved settings. On reconnects existing supported pages. A tab that closed/navigated during cleanup may need reloading.

**YT style** is optional and off by default. It samples available native font, size, colors, backgrounds, opacity, shadow/stroke, padding and position. Missing samples use the last valid cached appearance or the usual extension style; read errors clear copied styling without changing caption timing. Disabling restores the usual style. Line wrapping, multi-window layout, dragging and karaoke highlighting are not reproduced exactly.

## Independent tabs and ten-video memory

Offset, step and appearance preference affect the current video in the current tab. Other open tabs keep their own values, including tabs showing the same video. Navigating within a tab loads the new video's remembered values or defaults: offset 0, step 0.5, YT style off.

Chrome local storage keeps up to ten video IDs with nonzero offsets and their settings. Resetting to zero removes the entry. Applying/restoring a remembered setting makes it most recent; an eleventh entry evicts the least recently applied record without changing already open tabs. Watching without a nonzero offset creates no record. At zero, a changed step/style is session-only. The last saved values for the same ID are used on its next opening; current tabs are not forcibly synchronized.

Old offset records migrate once. The old format lacked usage times, so historical order cannot be recovered exactly; subsequent applications use the new ordering. There is one offset for the whole video, without segment-specific timing maps. Cloud sync is not used.

## Timing and shortcuts

For media time `t` and offset `d`, choose cues active at **t − d**. No caption-delay timers accumulate errors after seeking, pausing or changing playback rate. At zero, or when the track cannot be used, YouTube renders native captions.

Z/X refer to physical key positions and work with other keyboard layouts. Editable fields (including nested/shadow/ARIA editors), modifiers, held/repeated keys and synthetic events are ignored. The OSD works inside fullscreen and disappears 1.25 seconds after the last change. A/D are left to YouTube's [360° WASD controls](https://support.google.com/youtube/answer/6178631?hl=en). Other extensions/accessibility tools can still define conflicting shortcuts.

## Compatibility and limitations

- Supported origins are desktop `https://www.youtube.com` and `https://youtube.com`, normal `/watch` pages. Shorts, mobile, embedded/iframe players, Music, YouTube TV and Picture-in-Picture are unsupported.
- Live streams and videos marked isLiveContent, including some recordings, keep native rendering.
- Manual, automatic and translated tracks work only when YouTube provides the selected track data. The extension does not perform speech recognition, create translations, download media or bypass access checks.
- Undocumented player methods, signed URLs and formats may change. Empty, unauthorized, unsupported, partial or over-budget data falls back to native captions. Toggle CC, reselect the track or reload the page if necessary.
- Native CC off hides the custom layer; ads keep native captions. Custom rendering shows at most three lines. Rolling/append support is approximate.
- Track/navigation polling can take about 0.4 seconds, and a new track needs loading time. An invalidated context usually cleans up within 0.3 seconds; throttled tabs may take longer. If Chrome has already stopped old scripts, reload the page.
- Storage failures are shown in the popup; unsaved edits apply only to the current page until storage works again.
- Input/resource limits protect availability and can reject an unusually complex valid track. See [Security](SECURITY.md).

Automated tests include controlled player fixtures and a genuinely installed MV3 extension. These do not prove current live YouTube behavior for every video/account. A fresh anonymous attempt at the original test video reached YouTube's sign-in/bot-check gate; complete the live smoke test in your regular browser before store submission.

## Development and references

[Architecture](ARCHITECTURE.md) · [Research](RESEARCH.md) · [Security](SECURITY.md) · [Testing](TESTING.md) · [Contributing](../CONTRIBUTING.md)

Installable sources are in `extension/`. Ignored `.local/research/` holds research clones, `.local/artifacts/` holds results, and `dist/` holds ZIPs and SHA-256 inventories. These local directories are not included in Git or the extension. Project code and original artwork are [MIT-licensed](../LICENSE).
