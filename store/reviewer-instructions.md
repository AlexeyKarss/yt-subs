# Test instructions for Chrome Web Store reviewers

No account for this extension, subscription, API key or special credentials are required. YouTube may independently require access/login for individual videos; choose a publicly accessible normal /watch video with an available caption track. Do not use Shorts, embedded players or live streams.

1. Open a normal YouTube video with captions. Enable CC and select a language from YouTube's controls. Start playback, then open the extension.
2. The interface is currently Russian. The right field «Смещение субтитров» is the offset; the left «Шаг Z / X» is the shortcut step. Enter +5: the selected captions appear later. Enter -5: they appear earlier. The video itself is not sought or resumed by these edits.
3. Set step to 0.5 and focus the video page outside text inputs. Physical Z decreases the offset; physical X increases it. Held keys, modifiers and editable fields are ignored.
4. Open the extension and inspect «Текст субтитров». Search for a word actually present in the selected track. The list is filtered and matching text highlighted. «К текущему» scrolls back to the currently displayed fragment.
5. Click a fragment once: it is selected and the confirmation message asks to click again. Click the same fragment again: the offset changes to show it at the current media time, without seeking the video.
6. «Стиль YT» optionally samples the native caption appearance; it is off by default. If native styling cannot be read, the normal extension appearance remains usable.
7. «Сбросить» sets the offset to zero, restores standard caption timing and removes that video's saved record. Nonzero offsets are locally remembered for up to ten videos. Already open tabs keep their own current settings.
8. «Вкл/Выкл» is the global switch. Off removes the extension layer and hooks and unregisters future injection. Reload a YouTube tab while off: it should use the site's standard behavior. On restores integration and remembered settings.
9. The bottom «Конфиденциальность» link opens the public privacy policy. There are no developer-backend requests, analytics or remote executable assets; additional selected-caption requests may go to YouTube /api/timedtext.

Automatic/translated captions work when the player supplies the selected track. A missing, unsupported or over-budget track falls back to native captions. Some YouTube videos have no captions; choose another publicly accessible video rather than entering private credentials. YouTube internals can change independently.

Promotional screenshots use an original short landscape video and a controlled caption fixture. The popup pixels are captured from the actually installed extension; the demo is not represented as a live YouTube compatibility test or as third-party copyrighted content.
