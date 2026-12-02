# Chrome Web Store — Privacy practices answers

**English** · [Русский](privacy-answers.ru.md)

Prepared from version 1.3.2 and Google documentation during December 2026 store preparation. These are factual drafts; the owner reviews and personally certifies the final form.

## Single purpose

Manually adjust the display timing of an existing YouTube caption track and inspect/search the same track to align its fragments with current playback. All features support this caption-synchronization purpose; the extension does not create captions, download media or provide an unrelated service.

## storage justification

Stores the global enabled switch and a bounded local list of up to ten YouTube video IDs with nonzero caption offsets, per-video shortcut steps and the native-appearance preference. Resetting an offset to zero removes that record. Captions, search text, signed URLs and credentials are not persisted. Chrome sync storage is not used; direct local-storage access from content scripts is disabled with TRUSTED_CONTEXTS.

## scripting justification

Dynamically registers a small MAIN-world caption-response bridge and isolated rendering logic only while enabled. It removes registration/owned integration from existing tabs when off, and reconnects existing tabs when on. MAIN access is needed for selected-track metadata and same-origin caption responses. All executable files are bundled locally.

## Host permissions justification

Access is limited to https://www.youtube.com/* and https://youtube.com/*. YouTube is a single-page application: a document can start on the homepage then navigate to /watch without reloading. The extension must follow those transitions and clean up correctly. It reads the chosen caption track/player state, renders shifted text and optionally samples native styling. Additional fetches are restricted to the current HTTPS YouTube origin and exact /api/timedtext path; commands cannot choose arbitrary destinations. No other sites, embedded frames or general browsing history are requested.

## Remote code

No. JavaScript and CSS are packaged locally. Caption JSON/XML is parsed as data; subtitle strings become text, never HTML or executable code. There is no eval, remote script/module/WASM or external runtime UI library.

## Data usage — disclose local handling

Do not select no data handled merely because there is no developer server. The following conservative disclosure describes current behavior if the Dashboard uses these category names:

| Category | Limited handling |
|---|---|
| Website content | Selected caption text/timing, track name/language and native caption appearance; local memory |
| Web history | Current video ID and at most ten remembered adjusted IDs, not general browser history |
| User activity | Necessary Z/X, settings and search actions, processed locally without activity logs/analytics |
| Authentication information | Conservative disclosure of transient signed caption URLs and ordinary same-origin browser authentication for YouTube requests; no password/cookies API access or developer transmission |

Other categories (personally identifiable information, health, financial/payment, personal communications and location) are not used by the extension. User-initiated support reports on GitHub are separately described in the policy.

The authentication category does not mean password collection. It avoids claiming that no authorization-related information is ever handled while using signed caption URLs. Match the current Dashboard definitions to the stated actual behavior: do not claim absent collection or hide data actually used.

## Data-use certifications

- User data is not sold or transferred outside the stated caption feature. Caption requests go only to YouTube to supply that feature.
- Data is not used/transferred for purposes unrelated to the single purpose.
- Data is not used/transferred to determine creditworthiness or for lending purposes.

These statements match the current code; the owner confirms them when submitting.

## URLs

Homepage: https://alexeykarss.github.io/yt-subs/

Privacy: https://alexeykarss.github.io/yt-subs/privacy.html

Support: https://github.com/AlexeyKarss/yt-subs/issues

Policy source/backup: https://github.com/AlexeyKarss/yt-subs/blob/main/PRIVACY.md

Sources: [Privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy), [User data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), [Program policies](https://developer.chrome.com/docs/webstore/program-policies/policies).
