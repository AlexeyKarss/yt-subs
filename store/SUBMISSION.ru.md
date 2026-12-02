# Комплект публикации Chrome Web Store — 1.3.2

[English](SUBMISSION.md) · **Русский**

Интерфейс расширения теперь на английском. Основная актуальная документация — английская версия по ссылке выше.

## Что загружать

После `npm run store:assets` и `npm run store:prepare` откройте `dist/chrome-web-store/`.

| Поле Dashboard | Материал |
|---|---|
| Upload item | `youtube-subtitle-sync-1.3.2.zip` — только расширение с manifest в корне |
| Название, краткое описание, ссылки, категория | `listing.json` |
| Подробное описание, основной язык английский | `listing-en.md` — скопировать текст без заголовка |
| Русское описание, при необходимости | `listing-ru.md`; интерфейс и снимки остаются английскими |
| Store icon | `assets/store-icon-128.png` |
| Screenshots | `assets/01-sync-1280x800.png`, `02-search-1280x800.png`, `03-align-1280x800.png` |
| Small promo tile | `assets/promo-440x280.png` |
| Marquee, необязательно | `assets/marquee-1400x560.png` |
| Privacy practices | `privacy-answers.md` |
| Test instructions | `reviewer-instructions.md` |

Внешний `dist/chrome-web-store-submission.zip` — весь комплект для передачи/хранения, его нельзя загружать вместо ZIP расширения.

## Публичные ссылки

- Сайт: https://alexeykarss.github.io/yt-subs/
- Политика: https://alexeykarss.github.io/yt-subs/privacy.html
- Поддержка: https://github.com/AlexeyKarss/yt-subs/issues
- Код: https://github.com/AlexeyKarss/yt-subs

Перед отправкой откройте сайт и политику без авторизации. Если Pages ещё разворачивается, дождитесь успешной загрузки. Резервный исходник политики: https://github.com/AlexeyKarss/yt-subs/blob/main/PRIVACY.md.

## Действия владельца

1. Войти в свой Google-аккаунт на https://chrome.google.com/webstore/devconsole и зарегистрировать аккаунт разработчика, если его ещё нет. Самостоятельно проверить разовый сбор, контактный email и требования подтверждения аккаунта. Пароли, 2FA-коды и платёжные данные в чат не передавать.
2. Заполнить обязательные сведения издателя, двухэтапную защиту и, если Dashboard требует, статус trader/non-trader и связанные проверки. Эти личные/юридические сведения нельзя достоверно заполнить за владельца.
3. Нажать New item, загрузить ZIP расширения, заполнить карточку материалами выше. Рекомендуемая категория: Tools; цена Free. Не заявлять официальную связь с Google/YouTube.
4. В Privacy practices перенести single purpose и обоснования storage/scripting/двух YouTube origins. Remote code: No. Сверить категории данных и заверения со своим фактическим использованием проекта; локальная обработка тоже раскрывается.
5. Выбрать Public или Unlisted и регионы распространения по своему решению. Для публичного проекта подготовлен вариант Public; одинаковые правила модерации действуют и для Unlisted.
6. Выполнить живой smoke-test на доступном обычном YouTube-видео с CC: +5/−5, Z/X, поиск, два нажатия без seek, сброс, переключение дорожки и off/on. Автоматический тест на собственном стенде не заменяет проверку текущего YouTube.
7. Перед Submit for review проверить финальные данные издателя, ссылки, скриншоты, описания и версию 1.3.2. Если нужно контролировать дату выхода, использовать deferred publishing / публикацию вручную после проверки.

Подготовка этого комплекта не означает, что аккаунт зарегистрирован, сбор оплачен или расширение отправлено Google на модерацию. Решение о публикации принимает Google. После создания карточки стоит добавить её постоянный URL в README и сайт.

## Проверки комплекта

`store:prepare` проверяет совпадение версий, длину кратких описаний, пути manifest, размеры/формат PNG, наличие политики и шаблонов; создаёт инвентарь SHA-256 и ZIP комплекта. Происхождение изображений: собственный SVG, собственное видео/реплики и неизменённые пиксели настоящего popup установленного расширения. Снимки не заявляют тест живого YouTube.

Основные источники требований:
- https://developer.chrome.com/docs/webstore/prepare
- https://developer.chrome.com/docs/webstore/images
- https://developer.chrome.com/docs/webstore/cws-dashboard-listing
- https://developer.chrome.com/docs/webstore/cws-dashboard-privacy
- https://developer.chrome.com/docs/webstore/program-policies/user-data-faq
- https://developer.chrome.com/docs/webstore/register
