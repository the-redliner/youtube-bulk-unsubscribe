# YouTube Bulk Unsubscribe

A browser console script that unsubscribes you from many YouTube channels at once. You pick the channels from a list, and the script handles YouTube's confirmation popup for each one.

No install, no API key, no extension. It runs only in your own browser tab and has no network code of its own.

## Before you start

- **There is no bulk undo.** Export the CSV backup first. Resubscribing is one channel at a time.
- **Read the code before you paste it.** Never paste a script into your browser console unless you trust it or have read it. This one is a single, commented file.
- YouTube's language must be set to **English**, because the script finds buttons by their text.

## Usage

1. Open <https://www.youtube.com/feed/channels> in desktop Chrome.
2. If you have several channels, check that you are on the right one. Each has its own subscriptions.
3. Open the console: `Cmd+Option+J` on Mac, `Ctrl+Shift+J` on Windows and Linux.
4. Paste the contents of [`yt-bulk-unsubscribe.js`](yt-bulk-unsubscribe.js) and press Enter. If Chrome blocks the paste, type `allow pasting` first.
5. In the panel, click **Load all**, then **Export CSV**.
6. Select channels, click **Unsubscribe** and confirm once.

Try 2 channels first. YouTube's popup flashes up for each channel, and the script answers it. Keep the tab in the foreground, because Chrome slows down background tabs.

## Selecting channels

| Control | What it does |
| --- | --- |
| Select all / Clear all | Every loaded channel, or only the matches when a filter is typed |
| Shift-click | Selects a range |
| Invert | Tick the channels to keep, then invert to select the rest |
| Filter | Narrows the list by name |

## Safety checks

- Confirms a popup only if it names the channel being processed.
- Verifies that each channel changed to "Subscribe" before counting it as done.
- Stops after 3 failures in a row.
- Waits 2 to 4 seconds between channels. You can change this in `CFG` at the top of the file, but shorter delays are not recommended.

## Troubleshooting

A channel that fails turns red. Hover over it, or check the console, for the reason. If every channel fails, YouTube has probably changed its page layout. Please open an issue with the console message.

## Disclaimer

This is an unofficial project, not affiliated with or endorsed by YouTube or Google. YouTube's terms may restrict automated access, so use it at your own risk.

## License

[MIT](LICENSE)
