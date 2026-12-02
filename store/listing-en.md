# YouTube Subtitle Sync

Captions ahead of the dialogue or falling behind? Adjust the timing without seeking the video.

YouTube Subtitle Sync manually shifts an existing YouTube caption track. Enter an offset in seconds or use the physical Z and X keys. Positive values delay captions; negative values show them earlier.

Features:
- Precise offsets in either direction, without an artificial ten-minute limit.
- A configurable shortcut step for the current video.
- A searchable transcript of the received track, with the current fragment highlighted.
- Two-click alignment: the first click selects a fragment and asks for confirmation; the second changes the offset to show it now. Playback position stays unchanged.
- Independent open tabs and local memory for the last ten videos with nonzero offsets. Resetting to zero removes the entry.
- Optional native-style matching, disabled by default, with fallback to the extension's usual appearance.
- A global switch that removes active page integration and stops new injection while off.

Enable CC on a normal YouTube video, open the extension, and enter an offset. Use Z/X outside editable fields, or find a phrase and click its fragment twice. The current interface is in Russian.

Privacy:
Captions, searches and interface actions are processed on your device. Chrome stores the enabled flag and settings for up to ten adjusted YouTube video IDs. Additional HTTPS caption requests may go to YouTube itself, using ordinary same-origin browser authentication and transient signed caption URLs. This data is not sent to the developer. There is no analytics, advertising or developer backend. See the privacy policy for details.

An existing caption track is required. This extension does not perform speech recognition, create translations, or download video/audio. Shorts, embedded players and live streams are unsupported. Automatic/translated captions depend on the selected track available to YouTube. If a track is unavailable or exceeds processing limits, standard captions remain available. YouTube's internal APIs may change.

Independent MIT-licensed open-source project; not affiliated with or endorsed by YouTube or Google. Images show the genuine extension interface on original demo media and a controlled caption track.

Source and support: https://github.com/AlexeyKarss/yt-subs
