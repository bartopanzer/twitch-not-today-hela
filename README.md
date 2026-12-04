⚡ Not Today, Hela!
Not even Hela can ban you.

A read-only Twitch chat viewer with 7TV emotes, hover previews, clickable usernames and links, Twitch badges when available, alternating message backgrounds and an optional anonymous (logged-out) player.

🔨 Three modes, one hammer
Only Ban Mode (default): automatically enables the reader when a supported ban, block or appeal notice is detected.

Full Active: manually enables the reader.

Off: restores the original chat and player.

The hammer sits next to the chat settings gear. If that spot is not available, it stays reachable as a floating button, so you can always switch back. The reader connects directly to Twitch's public chat anonymously and replaces only the message area, leaving the surrounding controls untouched. Ban detection supports multiple languages and also checks whether the chat input is locked, but it may not recognise every notice.

🕶️ Anonymous Player
A switch in the menu shows the stream through Twitch's official embedded player without your login. It works in Only Ban Mode (when triggered) and in Full Active, and you can turn it off at any time.

Chromium-based browsers (Chrome, Brave, Edge): isolated frame without cookies.

Firefox and Zen: experimental, may not work.

🌍 Menu and languages
The menu is in English and adapts automatically to Italian, Spanish, French, German and Portuguese. The Info section shows the script version and a short diagnostic that you can copy and send with a bug report. There are direct links to Greasy Fork and GitHub.

📦 Installation
Install a userscript manager (Tampermonkey, Violentmonkey). Firefox for Android with Tampermonkey is supported.

Open the 
raw script
 and confirm the installation, or install it from Greasy Fork.

Open any Twitch channel and look for the hammer next to the chat gear.

🔒 Privacy-conscious design
No cookie access, account credentials or OAuth tokens.

No proxy, gateway, redirects, analytics or developer-operated server.

Only your mode and Anonymous Player preferences are saved locally. Received messages stay in memory.

Emotes and badges are fetched from 7TV, image CDNs and api.ivr.fi. Catalog requests omit browser credentials. External services, including Twitch's embedded player, still receive normal connection information such as your IP address.

🐞 Bug reports
Open an issue and paste the text from Info → Copy.

Note
This script does not remove bans, restore messaging privileges or unlock restricted streams. It only lets you read public chat and watch public streams without being logged in. User cards show locally received messages only. Third-party personal badges are not supported. Not affiliated with Twitch.
