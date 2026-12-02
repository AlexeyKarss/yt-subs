# Разработка

[English](CONTRIBUTING.md) · **Русский**

Интерфейс расширения теперь на английском. Основная актуальная документация — английская версия по ссылке выше.

Расширение не требует сборки. Редактируйте `extension/`, нажимайте ↻ на `chrome://extensions`, затем обновляйте открытые страницы YouTube. Требования к поведению находятся в [OPEN_PROMPT.md](OPEN_PROMPT.ru.md), инструкции пользователя — в [docs/USAGE.md](docs/USAGE.ru.md).

## Структура

```text
extension/       # Только устанавливаемое расширение
tests/           # Логика, мост, worker и браузерный стенд
tools/           # Упаковка ZIP и SHA-256
docs/            # Использование, архитектура, безопасность, проверки, исследование
.github/         # CI и шаблон ошибки
.local/          # Локальные исходные материалы и результаты, не в Git
dist/            # Сгенерированный ZIP и хеши, не в Git
```

Корневой LICENSE — единственный исходник лицензии; упаковщик добавляет его в ZIP. Папка `extension/` остаётся по постоянному пути, чтобы не ломать Load unpacked.

## Быстрые проверки

Нужны Node.js 22+ и Python 3.12+. Здесь нет runtime-зависимостей:

```sh
npm test
npm run test:security
npm run test:fuzz
npm run test:package
python tools/package.py
```

Результат упаковки: `dist/youtube-subtitle-sync.zip` и `dist/SHA256.json`. В ZIP попадают файлы расширения и MIT-лицензия; тесты, исследовательские копии и локальные снимки не включаются.

## Браузерный стенд

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run test:browser
npm run test:security:browser
npm run test:extension
```

На Linux для установки системных библиотек браузера можно использовать `npx playwright install --with-deps chromium`, как в CI. По умолчанию запускается Chromium из Playwright. Чтобы использовать установленный Chrome, укажите его исполняемый файл в переменной `YSS_CHROME`. Если Playwright уже предоставлен внешним runtime, `YSS_NODE_MODULES` может указывать на его каталог `node_modules`; локальная npm-установка обычно предпочтительнее.

Скриншоты и JSON результатов пишутся в `.local/artifacts/`. Обычные стенды используют настоящий браузер, синтетический плеер, искусственные ответы captions и адаптер Chrome API для реального `background.js`. Дополнительный `test:extension` устанавливает настоящий MV3 в отдельный persistent Chromium-профиль с реальными API Chrome, CSP и sender metadata. Он требует именно Playwright Chromium (channel chromium), поскольку обычный Chrome/Edge убрали CLI-флаги sideload. Пользовательский профиль не используется. Всё это не заменяет проверку текущего живого YouTube.

## Материалы магазина

`assets/icon.svg` — исходник собственного значка. `npm run store:assets -- --icons-only` создаёт PNG-иконки. После `npm run test:extension` команда `npm run store:assets` собирает промоизображения из настоящих снимков popup и собственного видео/тестовых реплик. `npm run store:prepare` проверяет размеры/версии/manifest, собирает extension ZIP и комплект `dist/chrome-web-store-submission.zip`, а также обновляет статические страницы из канонической [PRIVACY.md](PRIVACY.md). Изображения в store/assets и статические страницы хранятся в Git; профили, сырые снимки и итоговый комплект — только в .local/ и dist/.

## Изменения и отчёты об ошибках

- Сохраняйте vanilla JS, минимальные разрешения и отсутствие сетевых сервисов. Playwright — только dev-зависимость.
- Проверяйте поведение, которое меняете: тайминги, навигацию, независимость вкладок, очистку при выключении, память десяти видео и fallback оформления.
- Не переносите неподтверждённые данные страницы в HTML, CSS целиком или исполняемый код.
- Обновляйте документацию вместе с изменением поведения. Версии в manifest и package.json должны совпадать.
- В отчёте укажите версию Chrome и расширения, публичный video ID, выбранную дорожку и шаги воспроизведения. Не публикуйте cookies, авторизационные заголовки, подписанные timedtext URL, токены и снимки личных страниц.

GitHub Actions запускает модульные/security-проверки, фаззинг, npm audit, упаковку и браузерные стенды; по недельному расписанию фаззинг расширяется до 300 000 случаев. Отдельный CodeQL workflow выполняет security-extended анализ устанавливаемого JS. Проверки имеют contents:read; только CodeQL job получает security-events:write для отчётов. CI не публикует расширение. Actions закреплены на полных SHA, обновления предлагает Dependabot. Текущий результат — на [странице Actions](https://github.com/AlexeyKarss/yt-subs/actions). Методика и границы находятся в [docs/TESTING.md](docs/TESTING.ru.md), сообщение об уязвимости — в [SECURITY.md](SECURITY.ru.md).

Изменения основной ветки проходят через pull request: обязательны unit-and-package, browser-fixture и analyze (CodeQL), разрешено только squash-слияние. Дополнительное подтверждение другим человеком не требуется, чтобы единственный сопровождающий мог принимать собственные PR. Force push и удаление main запрещены.
