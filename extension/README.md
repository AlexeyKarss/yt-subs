# YouTube Subtitle Sync — installation

## English

In Chrome, open chrome://extensions, enable Developer mode, select Load unpacked and choose this folder containing manifest.json. Reload YouTube pages after installing/updating.

Version 1.3.2. Open a normal /watch video and enable CC. Z / X step is on the left; Subtitle offset is on the right. Positive values delay captions; negative values show them earlier. Physical Z decreases and X increases the offset. Reset returns to zero/native timing. Finite numbers are supported without an artificial ten-minute ceiling; minimum step is 0.001 seconds.

Transcript supports scrolling, search, current-fragment highlighting and Current. Click a fragment once to select/confirm, then again to align it with playback now, without seeking. Search, Escape and track/video changes disarm selection. Text can load at zero while native captions continue. Partial tracks provide only received text.

The global On/Off switch removes active integration and unregisters future injection while off. YT style optionally follows native appearance; it is off by default and safely falls back. Exact native wrapping/multi-window/dragging behavior is not promised.

Local memory holds up to ten nonzero-offset video IDs with steps and appearance preferences. Zero removes a record. Open tabs retain independent values. Reopening/restoring a remembered video uses its latest saved settings; zero-offset step/style edits are session-only. Live streams, Shorts, embedded/mobile players and Picture-in-Picture are unsupported.

No developer backend, analytics or remote executable code. Captions/search stay in memory; settings use Chrome local storage. Same-origin HTTPS caption requests may go to YouTube with its signed URLs and ordinary browser authentication. See the in-popup Privacy link or https://alexeykarss.github.io/yt-subs/privacy.html for details. Permissions are storage, scripting and the two exact YouTube origins.

English is the interface language. Track names and subtitles keep their source language. Automated tests include an actual installed MV3 with controlled demo responses; live-account coverage is not implied. See the source repository's docs/TESTING.md and store/SUBMISSION.md. MIT LICENSE is included in the ZIP.

## Русский

Интерфейс теперь на английском: YT style — оформление YouTube, Current — к текущей реплике, Reset — сброс, On/Off — общий выключатель. Русское описание поведения сохранено ниже.


В Chrome откройте chrome://extensions → Режим разработчика → Загрузить распакованное расширение. Выберите эту папку, содержащую manifest.json. Обновите открытые страницы YouTube.

Версия 1.3.2. Откройте обычное видео /watch и включите CC. Через иконку расширения задайте шаг слева и смещение справа: оба значения влияют только на текущее видео текущей вкладки. Верхнего ограничения величины нет; значения должны быть конечными числами, шаг не меньше 0,001 секунды. Положительное смещение задерживает текст; отрицательное показывает его раньше. Z уменьшает, X увеличивает смещение. Сброс возвращает штатные тайминги. Используются физические клавиши Z/X; A/D оставлены YouTube для 360°-видео.

В popup можно прокручивать весь полученный текст дорожки и искать по нему. Текущий фрагмент отмечен зелёным; кнопка Current возвращает к нему. Первое нажатие на другую реплику выделяет её жёлтым и предлагает повторить нажатие. Повторное нажатие выставляет смещение так, чтобы эта реплика появилась сейчас. Видео не перематывается. Поиск, смена дорожки и Escape отменяют предварительный выбор. Текст доступен и при нулевом смещении, пока выбранные CC доступны плееру. Частично полученная дорожка даёт только доступные фрагменты.

Версия 1.1.1 показывает над поиском название дорожки из YouTube, пометку автосубтитров и направление автоматического перевода. Название обновляется при смене языка; если YouTube не предоставляет имя, отображается код языка.

Переключатель в шапке общий для всех вкладок YouTube. Выключение удаляет собственные элементы, стили, обработчики и сетевые обёртки и запрещает внедрение скриптов в новые страницы. Видео не перезагружаются. При включении расширение подключается заново.

Рядом находится YT style, по умолчанию выключенный. Во включённом состоянии он считывает доступные стили и положение штатных субтитров: шрифт, размер, цвет, фон, прозрачность, тени и отступы. В отсутствие образца или при ошибке используется обычный вид расширения. Повторное выключение сразу возвращает прежнее оформление. Тайминги не меняются. Режим относится к текущему видео и сохраняется в памяти вместе с ненулевым смещением. Полная идентичность переносов строк, нескольких окон и перетаскивания не гарантируется.

Память локальная: до 10 последних применявшихся роликов с ненулевым смещением и их шагами. Ноль удаляет запись; просмотр без смещения ничего не добавляет. Новый ролик без записи получает смещение 0 и шаг 0,5. Повторное открытие запомненного восстанавливает его настройки. Открытые вкладки не меняют значения друг друга, даже для одинакового ролика. Изменённый шаг при нуле действует только в этом просмотре. При нуле работает штатный вывод. При ненулевом значении нужен доступ к выбранной дорожке YouTube; при отказе сохраняются исходные captions. Прямые эфиры, Shorts, мобильный сайт и встроенные плееры не поддерживаются.

Разрешения: storage для настроек и scripting для настоящего отключения/повторного подключения скриптов. Доступ только к https://www.youtube.com и https://youtube.com. Нет аналитики, серверной части, удалённого кода и сторонних запросов. Возможны дополнительные same-origin запросы дорожки /api/timedtext к самому YouTube. Используются недокументированные методы плеера, которые могут измениться.

Версия 1.3.1 прошла внутренний аудит, целевые проверки безопасности и фаззинг. Текст отображается без интерпретации HTML; размер и сложность дорожек ограничены. Очень сложная дорожка отклоняется с возвратом штатных субтитров. Поиск имеет задержку 120 мс; подсветка ограничена 5000 совпадениями, фильтрация учитывает весь текст. Подробности и границы проверки — в docs/SECURITY.md и docs/TESTING.md исходного репозитория. Новые возможности отдельно на живом сервисе не испытывались. После обновления перезагрузите расширение и открытые страницы YouTube. Лицензия — MIT в корне исходного репозитория; файл LICENSE также включён в ZIP.
