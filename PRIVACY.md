# YouTube Subtitle Sync — Privacy Policy / Конфиденциальность

Effective date / Дата вступления в силу: 2 December / 2 декабря 2026. Version / Версия: 1.3.2.

## English

YouTube Subtitle Sync is an independent open-source Chrome extension maintained by Alexey Stepanov (GitHub: AlexeyKarss). Its single purpose is to let you adjust when an available YouTube caption track appears and inspect that track's transcript. It is not affiliated with or endorsed by YouTube or Google.

### Data handled on your device

- Caption text, timing, selected language/track and player appearance are processed in the current tab to render shifted captions and the searchable transcript. Caption text and searches are held in memory; the extension does not save them to disk.
- The extension reads the current YouTube video ID and playback state. It stores a global enabled flag and up to ten video IDs with nonzero offsets, shortcut steps and the appearance-sync preference in Chrome local extension storage. This small list can reveal which videos you adjusted. Resetting an offset to zero removes that video's record; new entries replace older ones.
- Z/X shortcut events and changes to the offset, step, appearance setting and transcript search are handled locally to operate the interface. There is no general keystroke logging, activity history or analytics.
- YouTube may supply signed caption request URLs. The extension uses these transiently to obtain the selected track. The browser may attach its existing YouTube credentials to ordinary same-origin HTTPS caption requests. The extension does not read passwords or cookies through a cookies API, persist signed URLs, or send credentials to the developer.

### Network, sharing and third parties

The extension has no developer-operated backend, analytics, advertising SDKs, remote executable code or data sales. It may make additional HTTPS requests to the current YouTube origin at /api/timedtext to load the track already selected in the player. These requests go to YouTube under YouTube's own policies. Caption data, searches, saved video IDs and settings are not transmitted to the developer or other third parties by the extension.

Opening the homepage, this policy, or support links voluntarily visits GitHub/GitHub Pages, which operate under their own privacy policies. If you send an issue or vulnerability report, the information you choose to include is handled by GitHub and may be seen by the maintainer. Do not send private transcripts, cookies, tokens or signed caption URLs. Chrome Web Store may provide the publisher with its own aggregated listing statistics; this is separate from telemetry in the extension, which is absent.

### Control, retention and security

Set a video's offset to zero to remove its saved record. Switch the extension off to remove its active page integration and stop future injection while off. Uninstall it to remove its local extension storage. There is no developer-side account or database of your extension use to delete. The extension does not request Chrome sync storage. Browser/OS profile backups are outside the extension's control.

The extension limits the size/complexity of captions, inserts text without interpreting HTML, and restricts local storage to trusted extension contexts. These safeguards reduce risk and do not guarantee that software is free of vulnerabilities. Settings are stored in Chrome local storage; the extension does not add its own encryption. Updated practices will be described here and, when needed, in the extension/store disclosures.

The use of information received from Google APIs will adhere to the Chrome Web Store User Data Policy, including the Limited Use requirements. Data is used only for the stated caption feature, not for advertising, profiling, creditworthiness or lending decisions, sale, or unrelated transfers.

### Contact

Project and maintainer: https://github.com/AlexeyKarss/yt-subs. General questions: https://github.com/AlexeyKarss/yt-subs/issues. Security reports: https://github.com/AlexeyKarss/yt-subs/security/advisories/new.

## Русский

YouTube Subtitle Sync — независимое расширение Chrome с открытым кодом, сопровождаемое Алексеем Степановым (GitHub: AlexeyKarss). Его единственная цель — вручную сдвигать время доступных субтитров YouTube и просматривать текст выбранной дорожки. Расширение не связано с YouTube или Google и не одобрено ими.

### Какие данные обрабатываются

- Текст, времена, язык и оформление субтитров используются локально в текущей вкладке. Текст дорожки и поисковые запросы остаются в оперативной памяти и не записываются расширением на диск.
- Читаются ID текущего ролика и состояние плеера. В chrome.storage.local сохраняются общий выключатель и до десяти ID роликов с ненулевым смещением, шагом клавиш и настройкой оформления. Этот список может раскрывать, какие ролики вы настраивали. Смещение 0 удаляет запись; новые записи вытесняют старые.
- События клавиш Z/X и действия в настройках/поиске обрабатываются для управления расширением. Журнал нажатий, история действий и аналитика не ведутся.
- Временно используются предоставленные YouTube подписанные адреса запросов дорожки. Браузер может добавлять обычные учётные данные YouTube к HTTPS-запросам на тот же origin. Расширение не читает пароли или cookies через cookies API, не сохраняет подписанные адреса и не передаёт учётные данные разработчику.

### Сеть и передача данных

Сервера разработчика, аналитики, рекламных SDK, удалённого исполняемого кода и продажи данных нет. Возможны дополнительные запросы к /api/timedtext на текущем HTTPS-origin YouTube для получения уже выбранной дорожки. Эти запросы поступают YouTube и регулируются его политиками. Само расширение не отправляет разработчику или другим третьим лицам субтитры, поиск, сохранённые ID и настройки.

При самостоятельном переходе на сайт проекта, страницу политики или поддержку используются GitHub/GitHub Pages и их правила. Содержимое добровольного обращения видят GitHub и сопровождающий; не присылайте личные субтитры, cookies, токены и подписанные адреса дорожек. Chrome Web Store может предоставлять издателю собственную агрегированную статистику карточки; телеметрии внутри расширения нет.

### Управление и хранение

Сброс смещения до нуля удаляет запись ролика. Выключатель убирает интеграцию со страниц и отключает новые внедрения. Удаление расширения удаляет его локальное хранилище. У разработчика нет отдельной базы использования или аккаунта расширения. chrome.storage.sync не используется; резервные копии профиля браузера/ОС находятся вне контроля расширения.

Данные ограничиваются по размеру и сложности, текст вставляется без исполнения HTML, прямой доступ контентных скриптов к local storage закрыт. Эти меры снижают риск, но не гарантируют отсутствие уязвимостей. Настройки хранятся средствами Chrome без дополнительного шифрования расширением. Изменения практик будут отражены в политике и, когда нужно, в интерфейсе/карточке.

Использование информации из Google APIs соответствует Chrome Web Store User Data Policy, включая Limited Use. Данные нужны только для функции субтитров; они не используются для рекламы, профилирования, продажи, оценки кредитоспособности, кредитования или несвязанных передач.

### Связь

Проект: https://github.com/AlexeyKarss/yt-subs. Вопросы: https://github.com/AlexeyKarss/yt-subs/issues. Приватные security-отчёты: https://github.com/AlexeyKarss/yt-subs/security/advisories/new.
