# Chrome Web Store submission kit — 1.3.2

**English** · [Русский](SUBMISSION.ru.md)

## Files and dashboard fields

After `npm run test:extension`, `npm run store:assets` and `npm run store:prepare`, open `dist/chrome-web-store/`.

| Dashboard field | Material |
|---|---|
| Upload item | youtube-subtitle-sync-1.3.2.zip — extension only, manifest at root |
| Name, short description, URLs, category | listing.json |
| Full description, default English | listing-en.md — copy the body without the heading |
| Optional Russian description | listing-ru.md; the interface/screenshots remain English |
| Store icon | assets/store-icon-128.png |
| Screenshots | assets/01-sync-1280x800.png, 02-search-1280x800.png, 03-align-1280x800.png |
| Small promo | assets/promo-440x280.png |
| Optional marquee | assets/marquee-1400x560.png |
| Privacy practices | privacy-answers.md |
| Test instructions | reviewer-instructions.md |

The outer dist/chrome-web-store-submission.zip contains all materials. Do not upload it as the extension package; use the versioned extension ZIP inside it.

## Public URLs

- Homepage: https://alexeykarss.github.io/yt-subs/
- Privacy: https://alexeykarss.github.io/yt-subs/privacy.html
- Support: https://github.com/AlexeyKarss/yt-subs/issues
- Source: https://github.com/AlexeyKarss/yt-subs
- Policy source/backup: https://github.com/AlexeyKarss/yt-subs/blob/main/PRIVACY.md

Open the public homepage/policy without authentication before submitting. If Pages is still deploying, wait until the links work.

## Owner steps

1. Sign in at https://chrome.google.com/webstore/devconsole. Register a developer account if needed; personally check the one-time fee, contact email and account-verification requirements. Do not send passwords, 2FA or payment details in chat.
2. Provide required publisher details, two-step protection and any Dashboard-requested trader/non-trader status/verification. These personal/legal details cannot be truthfully invented for the owner.
3. Create a new item, upload the extension ZIP and fill the listing from the files above. Default language English, suggested category Tools, price Free. Do not imply official Google/YouTube affiliation.
4. Fill single purpose and storage/scripting/YouTube-host justifications. Remote code: No. Review the data-use categories against actual behavior; local handling is disclosed too. The owner personally confirms certifications.
5. Choose Public or Unlisted and distribution regions. Public is prepared for this open-source project; both visibility modes undergo policy review.
6. Smoke-test a current ordinary YouTube video with CC: +5/-5, Z/X, search, two clicks without seek, reset, track changes and off/on. An anonymous automated attempt hit YouTube's sign-in/bot-check gate; use your regular browser rather than bypassing it.
7. Check publisher data, links, English screenshots/descriptions, privacy fields and version 1.3.2 before Submit for review. Deferred/manual publishing after approval is available if you want to control release timing.

Preparing this kit does not register/pay for an account, submit to Google or guarantee approval. After an item exists, add its permanent store URL to README and the homepage.

## Provenance and checks

store:prepare checks versions, short-description length, icon paths/dimensions, RGB screenshots/promos, policy and listing files, then creates SHA-256 inventory and the handoff ZIP. Artwork uses an original SVG, original video/captions and unmodified screenshots of the genuinely installed extension. Demo captures are not represented as a live YouTube compatibility test.

Google references: [Preparation](https://developer.chrome.com/docs/webstore/prepare), [Images](https://developer.chrome.com/docs/webstore/images), [Listing](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [Privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy), [User data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), [Developer registration](https://developer.chrome.com/docs/webstore/register).
