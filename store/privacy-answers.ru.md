# Chrome Web Store — ответы для Privacy practices

[English](privacy-answers.md) · **Русский**

Интерфейс расширения теперь на английском. Основная актуальная документация — английская версия по ссылке выше.

Проверено по коду 1.3.2 и документации Google 2 декабря 2026 года. Это подготовленные фактические ответы; владелец подтверждает заверения от своего имени при отправке.

## Single purpose

Manually adjust the display timing of an existing YouTube caption track and inspect/search the same track to align its fragments with current playback. All features support this caption-synchronization purpose; the extension does not create captions, download media or provide an unrelated service.

## storage justification

Stores the global enabled switch and a bounded local list of up to ten YouTube video IDs with nonzero caption offsets, per-video shortcut steps and the native-appearance preference. Resetting an offset to zero removes that record. Captions, search text, signed URLs and credentials are not persisted. Chrome sync storage is not used; direct local-storage access from content scripts is disabled with TRUSTED_CONTEXTS.

## scripting justification

Dynamically registers a small MAIN-world caption-response bridge and isolated rendering logic only while enabled. It also removes that registration and cleans up existing YouTube tabs when switched off, and reconnects existing tabs when switched on. MAIN-world access is needed to observe the player's selected caption track and same-origin caption responses; all executable files are bundled in the extension.

## Host permissions justification

Access is limited to https://www.youtube.com/* and https://youtube.com/*. YouTube is a single-page application: a document may start on its homepage and later navigate to /watch without reloading. The extension must observe these transitions to activate for a normal video and clean up correctly. It reads the chosen caption track and player state, renders shifted text and optionally samples native caption styling. Additional fetches are restricted to the current HTTPS YouTube origin and exact /api/timedtext path; URLs from commands cannot select arbitrary destinations. No access to other sites, embedded frames or the entire browsing history is requested.

## Remote code

No, remote code is not used. All JavaScript and CSS are packaged locally. Caption JSON/XML is parsed as data; subtitle strings are inserted as text, never HTML or executable code. No eval, dynamically downloaded script, remote module, WASM or external UI library is used at runtime.

## Data usage — раскрыть локальную обработку

Не отмечайте «никакие данные не обрабатываются» только потому, что нет сервера. Для консервативного раскрытия текущего поведения отметьте следующие категории, если форма использует эти названия:

| Категория | Почему |
|---|---|
| Website content | Текст и времена выбранной дорожки, название/язык и оформление плеера; локально в памяти |
| Web history | Только ID текущего ролика и до десяти локально запомненных роликов с ненулевым смещением; не общая история браузера |
| User activity | Только необходимые действия Z/X, настройки и поиск; локальная обработка, без журналирования/аналитики |
| Authentication information | Консервативно раскрывается временное использование подписанных адресов captions и обычной same-origin авторизации браузера для запросов к YouTube; пароли/cookies через API не читаются, разработчику ничего не передаётся |

Остальные категории: personally identifiable information, health, financial/payment, personal communications и location — не используются расширением. GitHub-обращения, которые пользователь сам отправляет вне расширения, регулируются отдельно и раскрыты в политике.

Примечание к форме: отметка Authentication information не означает сбор паролей. Она предотвращает слишком широкое обещание об отсутствии любых связанных с авторизацией данных при работе с подписанными URL. Формулировки и трактовки в текущем Dashboard нужно сверить с указанным фактическим поведением; не заявляйте сбор отсутствующих данных и не скрывайте реально используемые данные.

## Data-use certifications

- User data is not sold or transferred to third parties outside the stated caption feature. Caption requests go only to YouTube to supply that feature.
- Data is not used or transferred for purposes unrelated to the extension's single purpose.
- Data is not used or transferred to determine creditworthiness or for lending purposes.

Эти три подтверждения соответствуют текущему коду; владелец подтверждает их при отправке.

## Public URLs

- Homepage: https://alexeykarss.github.io/yt-subs/
- Privacy: https://alexeykarss.github.io/yt-subs/privacy.html
- Support: https://github.com/AlexeyKarss/yt-subs/issues
- Policy source / backup: https://github.com/AlexeyKarss/yt-subs/blob/main/PRIVACY.md

## Источники Google

- https://developer.chrome.com/docs/webstore/cws-dashboard-privacy
- https://developer.chrome.com/docs/webstore/program-policies/user-data-faq
- https://developer.chrome.com/docs/webstore/program-policies/policies
