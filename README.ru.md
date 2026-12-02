# YouTube Subtitle Sync

[English](README.md) · **Русский**

Интерфейс расширения теперь на английском. Основная актуальная документация — английская версия по ссылке выше.

[![Checks](https://github.com/AlexeyKarss/yt-subs/actions/workflows/checks.yml/badge.svg)](https://github.com/AlexeyKarss/yt-subs/actions/workflows/checks.yml)
[![CodeQL](https://github.com/AlexeyKarss/yt-subs/actions/workflows/codeql.yml/badge.svg)](https://github.com/AlexeyKarss/yt-subs/actions/workflows/codeql.yml)

**Субтитры YouTube раньше или позже — без перемотки видео.**

- **Z / X** меняют смещение; точное значение и шаг задаются в popup.
- **Весь полученный текст** с поиском и подсветкой текущей реплики.
- **Два нажатия на реплику** совмещают её с текущим моментом видео.
- **Память 10 роликов**, независимые вкладки и выключатель без новых внедрений.
- **«Стиль YT»** пробует повторить оформление YouTube; по умолчанию выключен.

Chrome Manifest V3 · без сервера, аналитики и runtime-зависимостей · настройки только локально.

[Сайт проекта](https://alexeykarss.github.io/yt-subs/) · [Конфиденциальность](https://alexeykarss.github.io/yt-subs/privacy.html)

## Установить

1. Скачайте **youtube-subtitle-sync.zip** из [последнего релиза](https://github.com/AlexeyKarss/yt-subs/releases/latest) и распакуйте в отдельную папку.
2. Откройте `chrome://extensions` и включите **Режим разработчика**.
3. Нажмите **Загрузить распакованное расширение**, выберите распакованную папку и обновите YouTube. Если скачали исходный репозиторий, выбирайте [`extension/`](extension/).

Откройте обычное видео и включите CC. **Плюс** задерживает текст, **минус** показывает раньше. Шаг и смещение относятся к текущему видео; общий выключатель действует на все вкладки YouTube.

Работает с доступными обычными, автоматическими и переведёнными дорожками. Данные captions и внутренние API YouTube могут меняться; Shorts, встроенные плееры и эфиры не поддерживаются. [Подробности и ограничения →](docs/USAGE.ru.md)

## Для разработчика и агента

```sh
npm test
python tools/package.py
```

Для этих команд достаточно Node.js 22+ и Python 3.12+, установка npm-пакетов не требуется. Playwright нужен только для [браузерных проверок](CONTRIBUTING.ru.md).

- [OPEN PROMPT](OPEN_PROMPT.ru.md) — задание, чтобы воспроизвести проект агентом с нуля.
- [Разработка](CONTRIBUTING.ru.md) · [Архитектура](docs/ARCHITECTURE.ru.md) · [Безопасность](docs/SECURITY.ru.md)
- [Проверки и их границы](docs/TESTING.ru.md) · [История изменений](CHANGELOG.ru.md) · [MIT](LICENSE)
- [Внутренний аудит безопасности](docs/SECURITY_AUDIT_2026-10-29.ru.md) · [Сообщить об уязвимости](SECURITY.ru.md)
- [Комплект Chrome Web Store](store/SUBMISSION.ru.md) — тексты, изображения, ответы анкеты и оставшиеся действия владельца.

Содержимое `extension/` готово к Load unpacked; `dist/` генерируется упаковщиком и не хранится в Git. Локальные исследования и снимки находятся в игнорируемой `.local/`.
