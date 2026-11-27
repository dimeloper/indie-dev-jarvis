# Indie Dev Jarvis

A TV dashboard for indie developers who want app metrics, a focus timer, and a skyline for video calls. It reads aggregate data from Google Sheets or a JSON feed. Claude, Grok, ChatGPT, a script, or any other writer can refresh that data.

- **Studio** shows MRR, DAUs, first opens, app health, and a 28-day MRR trend. A second business, featured app, and portfolio are optional.
- **Focus** starts a 25-minute session with a 5-minute break. It alternates city and orbital backdrops and can show a short incident title.
- **Call** shows the date, time, MRR, and DAUs over a skyline. Select Call again or press ↑ to see the next scene. The scheduled scene returns at the next switch and whenever you enter Call.

## Run the demo

Requires Node.js 22 or later. There are no npm packages to install.

```sh
npm start
```

Open [localhost:8080](http://localhost:8080). Press Enter or click the display to open the mode menu. On a keyboard or TV remote, ↑ opens Call, ← opens Focus, and → opens Studio. In Studio, ↓ opens the app activity table and advances through its pages.

## Connect your data

1. Import [Dashboard Template.xlsx](templates/Dashboard%20Template.xlsx) into Google Sheets with **File → Import → Create new spreadsheet**. Keep the tab names and column order. [Google’s import guide](https://support.google.com/docs/answer/9331167?hl=en)
2. Connect your assistant to your sources and give it edit access to the sheet. Start with one app and one metric. Copy the [refresh prompt](docs/refresh-prompt.md) and provide the [data contract](docs/data-contract.md) and [schema](templates/schema.json). If the assistant only has read access, it can produce CSV rows for you to import.
3. Copy `app/config.js` to `config.local.js` in the repository root. Set your display name, time zone, and optional portfolio or partner business. Set `partner: null` for one business. Set `portfolio: ''` to hide the portfolio panel.
4. Choose a feed in `config.local.js` and reload the display.

   - **Google Sheets**. On a sheet containing display-safe aggregates, choose **Anyone with the link → Viewer** and set `sheetId` to the ID between `/d/` and `/edit` in its URL. Anyone with that link can read all tabs. [Google Sheets query authorization](https://developers.google.com/chart/interactive/docs/spreadsheets#authorization)
   - **Local JSON**. Keep the sheet restricted and have your assistant or export script write the same display-safe rows to `data.local.json`. Set `feedUrl: './data.json'` for the included server. Try it with `cp templates/feed.example.json data.local.json`. [JSON feed format](docs/data-contract.md#json-feed)

Both live feeds refresh every minute. Run the refresh prompt once and check the results, then schedule it in your assistant or job runner if it supports recurring runs. The display keeps its last successful read when a feed is temporarily unavailable.

## Put it on a TV

Use a browser in fullscreen on a computer connected to the TV, or build the Samsung Tizen package. The [TV guide](docs/tv.md) covers both paths. Edit `callSchedule` in `config.local.js` to change the hours. Keep the items ordered by hour and use the existing scene names. The shipped schedule uses 06:00, 10:00, 13:00, 16:00, 20:00, and 23:00 in your configured time zone.

The demo backdrops were generated with ImageGen. The prompt and source guidance are in [backdrop notes](docs/backdrops.md). The code uses the [MIT license](LICENSE). Geist uses its bundled [SIL Open Font License](app/assets/geist-OFL.txt).
