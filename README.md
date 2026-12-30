# YouTube Bulk Unsubscribe and Unlike

Two browser console scripts for cleaning up a YouTube account. You pick items from a list, and the script clicks through YouTube's own buttons for each one.

Made by **The ZRedliner** ([YouTube](https://www.youtube.com/@TheZRedliner)).

| Script | What it does | Run it on |
| --- | --- | --- |
| [`yt-bulk-unsubscribe.js`](yt-bulk-unsubscribe.js) | Unsubscribes from many channels | <https://www.youtube.com/feed/channels> |
| [`yt-bulk-unlike.js`](yt-bulk-unlike.js) | Removes many videos from Liked videos | <https://www.youtube.com/playlist?list=LL> |

No install, no API key, no extension. The scripts run only in your own browser tab and send no requests of their own. The unlike script watches YouTube's reply to each unlike to confirm that it worked.

## Before you start

- **There is no bulk undo.** Export the CSV backup first. Resubscribing or liking again is one item at a time.
- **Read the code before you paste it.** Never paste a script into your browser console unless you trust it or have read it. Each one here is a single, commented file.
- YouTube's language must be set to **English**, because the scripts find buttons by their text.

## Usage

1. Open the page for the script you want (see the table above) in desktop Chrome.
2. If you have several channels, check that you are on the right one. Each has its own subscriptions and likes.
3. Open the console: `Cmd+Option+J` on Mac, `Ctrl+Shift+J` on Windows and Linux.
4. Paste the contents of the script and press Enter. If Chrome blocks the paste, type `allow pasting` first.
5. In the panel, click **Load all**, then **Export CSV**.
6. Select items, click **Unsubscribe** or **Unlike**, and confirm once.

Try 2 items first. When unsubscribing, YouTube's popup flashes up for each channel and the script answers it. Keep the tab in the foreground, because Chrome slows down background tabs.

## Selecting items

| Control | What it does |
| --- | --- |
| Select all / Clear all | Every loaded item, or only the matches when a filter is typed |
| Shift-click | Selects a range |
| Invert | Tick the items to keep, then invert to select the rest |
| Filter | Narrows the list by channel name, or by video title or channel |

## Safety checks

- Unsubscribe: confirms a popup only if it names the channel being processed, and checks that the button changed to "Subscribe".
- Unlike: counts a video as done only when YouTube's server accepts the request.
- Stops after 3 failures in a row.
- Waits between items: 2 to 4 seconds for channels, 1 to 2.5 seconds for videos. You can change this in `CFG` at the top of each file, but shorter delays are not recommended.

## Troubleshooting

An item that fails turns red. Hover over it, or check the console, for the reason.

- **`HTTP 429` or `403` when unliking:** YouTube is refusing requests. Wait a while, reload the page and continue.
- **Fewer videos load than YouTube's count:** the page hides unavailable videos by default.

If every item fails, YouTube has probably changed its page layout. Please open an issue with the console message.

## Disclaimer

This is an unofficial project, not affiliated with or endorsed by YouTube or Google. YouTube's terms may restrict automated access, so use it at your own risk.

## License

[MIT](LICENSE)
