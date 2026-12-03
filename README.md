# Indie Dev Jarvis

A TV dashboard for indie developers. It shows app metrics, a focus timer, and a skyline for video calls. The numbers come from a Google Sheet or a JSON file that Claude, ChatGPT, Grok, or a script of yours keeps up to date.

![Studio mode with MRR, daily active users, app health, and a 28-day MRR trend](docs/images/studio.jpg)

![App activity with daily users, a 7-day trend, installs, paid subscriptions, MRR, and open issues per app](docs/images/activity.jpg)

| Call | Focus |
|---|---|
| ![Call mode with a skyline and a metrics strip](docs/images/call.jpg) | ![Focus mode with a timer over an orbital view](docs/images/focus.jpg) |

- **Studio** shows MRR, DAUs, installs, app health, and a 28-day MRR trend. With an optional Hourly tab it also shows installs so far today, hour by hour, against yesterday at the same time, and each app's active users so far today next to yesterday's. Its second page lists each app with daily users, a 7-day trend, revenue, and open issues. A second business, a featured app, and a portfolio panel are optional.
- **Focus** runs a 25-minute session followed by a 5-minute break and can show a short incident title.
- **Call** shows the date, time, MRR, and DAUs over a skyline that changes through the day, plus installs today up to the latest hour in the Hourly tab.

It is plain HTML, CSS, and JavaScript with no npm packages. The display only reads data. It holds no API keys.

## Quick start

You need [Node.js](https://nodejs.org) 22 or later.

### 1. Run the demo

```sh
git clone https://github.com/dimeloper/indie-dev-jarvis.git
cd indie-dev-jarvis
npm start
```

Open [localhost:8080](http://localhost:8080). You should see a skyline with a metrics strip marked **Demo**.

| Key | Action |
|---|---|
| Enter or click | Open the mode menu |
| → | Studio |
| ← | Focus |
| ↑ | Call. Press again for the next skyline |
| ↓ | In Studio, open app activity and page through it, then return to the overview |
| Esc or Back | Return to Call |

### 2. Show your own numbers from a file

This is the fastest way to see your data, and nothing leaves your computer.

```sh
cp app/config.js config.local.js
cp templates/feed.example.json data.local.json
```

Edit `config.local.js`:

```js
studio: { name: 'Your Studio', label: 'YS' },
partner: null,          // one business
portfolio: '',          // hide the portfolio panel
feedUrl: './data.json', // the server maps this to data.local.json
```

Reload the page. The **Demo** mark disappears and Studio shows `Example App` with an MRR of €20. Both local files are ignored by git.

Now replace the rows in `data.local.json` with your own. Each array holds rows for one tab, in the column order listed in [schema.json](templates/schema.json). The [data contract](docs/data-contract.md) explains every tab. One app with one MRR value is enough to start.

### 3. Or read a Google Sheet

Use a sheet if you want an assistant to update the numbers from anywhere, or if the TV runs the packaged app.

1. Import [Dashboard Template.xlsx](templates/Dashboard%20Template.xlsx) with **File → Import → Upload → Create new spreadsheet**. Keep the tab names and the column order.
2. Share it with **Anyone with the link → Viewer**. Anyone who has the link can read every tab, so keep only display-safe totals in this sheet.
3. Copy the ID from the sheet URL, between `/d/` and `/edit`, into `config.local.js`:

   ```js
   sheetId: 'your-sheet-id',
   feedUrl: '',
   ```

4. Type one row into the **Apps** tab and reload. The app appears in Studio within a minute.

### 4. Let an assistant refresh it

1. Connect your assistant to your analytics, billing, and monitoring sources, and give it edit access to the sheet.
2. Paste the [refresh prompt](docs/refresh-prompt.md), fill in the setup lines, and attach the [data contract](docs/data-contract.md) and [schema](templates/schema.json).
3. Run it once and check the rows it wrote.
4. Schedule it in your assistant or job runner. The display reads the feed every minute and keeps the last good read if the feed is unavailable.

An assistant with read-only access can return CSV rows for you to paste instead.

### 5. Put it on a TV

Open the page in a fullscreen browser on a computer connected to the TV, or build the Samsung Tizen package. The [TV guide](docs/tv.md) covers both.

## Configuration

`config.local.js` replaces `app/config.js`. The [configuration reference](docs/configuration.md) lists every setting, including the Call schedule, currency conversion for store proceeds, and label text. It also explains how to keep your settings and backdrops in a separate private repository.

## Troubleshooting

| What you see | Cause and fix |
|---|---|
| The **Demo** mark stays on | `sheetId` and `feedUrl` are both empty, or `config.local.js` is not in the repository root. Fix it and reload the page |
| **Awaiting feed** and dashes everywhere | The feed has not been read yet. For a sheet, check the sharing setting and the ID. For a file, check that `data.local.json` is valid JSON and includes an `apps` array |
| A number shows **—** | The cell is blank, or it holds text where a number is expected. MRR also shows a dash when the apps in a group use different currencies |
| An app is listed under **Not reporting** | Its **Apps** row has no daily users or paid subscriptions, and it has no **Product Metrics** values |
| The MRR trend is empty | **Daily Trends** needs one row per app and day with `All` in the Platform column |
| The portfolio panel is empty | `portfolio` must match the Site value, and the row needs `7` in Window days |
| The packaged TV app shows no data | A relative `feedUrl` only works with the included server. Use a sheet or an absolute URL, as described in the [TV guide](docs/tv.md) |

## Development

```sh
npm test       # checks that the display, schema, template, and example feed agree
npm run build  # writes the web and Tizen sources to dist/
```

## Credits and license

The code uses the [MIT license](LICENSE). The demo backdrops were generated with ImageGen, and the prompts are in the [backdrop notes](docs/backdrops.md). Geist and IBM Plex Mono are bundled under the SIL Open Font License ([Geist](app/assets/geist-OFL.txt), [IBM Plex Mono](app/assets/ibm-plex-mono-OFL.txt)). This project is not affiliated with Marvel.
