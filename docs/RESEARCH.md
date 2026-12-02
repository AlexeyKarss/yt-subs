# Research of earlier extensions

**English** · [Русский](RESEARCH.ru.md)

Source review date: October 28, 2026. Research clones remain in ignored `.local/research/`, not this repository or installable package. Pinned source revisions do not establish identity with published Chrome Web Store binaries.

## YouTube Subtitle Delay

Source: [behnamazimi/youtube-subtitle-delay](https://github.com/behnamazimi/youtube-subtitle-delay), commit `e242111d1b75f550464a4bb42a84de7c66c3c982`, manifest version 1.7. Its [store listing](https://chromewebstore.google.com/detail/youtube-subtitle-delay/fegfigommgpglnlpdmgncojmkghbijkc) was reviewed; the store binary was not downloaded/audited.

It observes/clones caption DOM and applies setTimeout-delayed updates. A worker relays popup settings. Delay is 0–5 seconds in 0.2-second steps, without negative offsets. Timers are not tied to media time; pause, playback-rate changes, seeking and old queued updates can break synchronization. Reviewed weaknesses include event.path, innerHTML copying, whole-document observation, fragile selectors and potential missing firstChild access.

Permissions are storage and two YouTube hosts, but settings use chrome.storage.sync. The popup loads external Google Fonts. No analytics, telemetry, eval or direct fetch/XHR was found in the reviewed source. No explicit license was found in the pinned tree; permission to copy code is not assumed.

## YouTube Subtitle Sync

Source: [Rishi-Active/youtube-subtitle-sync](https://github.com/Rishi-Active/youtube-subtitle-sync), commit `056a3ad6ac0b81b0a3428b3d4a14e42d2840170a`, manifest version 1.0.

Its injected script observes fetch/XHR timedtext and sends JSON3 through postMessage. Content selects by currentTime − offset and renders an overlay, with local per-video settings. The idea is useful, but the reviewed implementation scans events each frame, incompletely handles progressive/append data and track/video identity, and can leave native-caption hiding behind during layer recreation/cleanup.

Permissions include storage, activeTab and `*://www.youtube.com/*`; the injected script is web-accessible. Inserting utf8 with innerHTML creates an HTML-injection path, page-message validation is weak, and a failed fetch wrapper can repeat requests. No analytics, external service or dynamic code execution was found in the reviewed files. The MIT license permits reuse subject to its notice.

## Project decision

This project's code and graphics were written independently; source files/artwork from these projects were not copied into the installable folder. We use the general media-clock approach: DOM observation sees only captions already displayed and cannot reliably show an unseen cue minutes early.

No stable documented interface for changing native YouTube caption timing was identified in the reviewed sources. A small MAIN bridge and isolated renderer obtain the selected track through getOption/getPlayerResponse, filter exact same-origin timedtext requests, preserve signed parameters, and fall back when access fails. Version 1.0.1 was live-tested with an ordinary en-GB track; this does not establish all language/account/track variants.

The [yt-mandarin-subs caption mechanism description](https://github.com/cmyui/yt-mandarin-subs/blob/master/README.md) helped explain empty baseUrl responses without usable tokens and observing the player's own authorized request. We used the idea of asking the player to reload its chosen track once; no source code from that project was copied. YouTube determines valid tokens and track access.

References: [YouTube 360° WASD controls](https://support.google.com/youtube/answer/6178631?hl=en), [YouTube shortcuts](https://support.google.com/youtube/answer/7631406?hl=en), [Chrome content scripts](https://developer.chrome.com/docs/extensions/reference/manifest/content-scripts), [Chrome Storage API](https://developer.chrome.com/docs/extensions/reference/api/storage). Live shortcut-panel verification was not performed. Undocumented APIs, signatures, tokens and partial/streaming tracks remain compatibility risks.
