# Configuration

Copy `app/config.js` to `config.local.js` in the repository root and edit the copy. The server and the build use it in place of `app/config.js`, and git ignores it.

| Setting | Default | What it does |
|---|---|---|
| `title` | `'Indie Dev Jarvis'` | Name in the Studio header and the browser tab |
| `studio` | `{ name, label }` | Your business. The label is a short tag such as `ST`, used on the MRR dial and the Call strip |
| `partner` | `{ name, label, featuredApp }` | An optional second business. Apps whose `Company` equals `name` are counted separately. `featuredApp` gets its own panel. Set `partner: null` for one business |
| `portfolio` | `'studio.example'` | The Site value of your portfolio rows. Set `''` to hide the panel |
| `timeZone` | Browser time zone | IANA zone for every displayed time and the Call schedule |
| `storeTimeZone` | `'America/Los_Angeles'` | Zone that decides which month counts as month to date for store proceeds |
| `reportCurrency` | `'EUR'` | ISO 4217 code used to show store proceeds |
| `sheetId` | `''` | ID of a link-shared Google Sheet |
| `feedUrl` | `''` | URL of a JSON feed. Takes priority over `sheetId`. With both empty, the display shows demo data |
| `sheetRemote` | `false` | Read the **Remote** tab every 10 seconds and switch modes when its row changes |
| `hideApps` | `[]` | App names to leave out of every view and total, written exactly as in the feed. A named app stays hidden even when it has data |
| `hideIdleApps` | `false` | Leave out apps that have no numbers yet instead of listing them under Not reporting. An app appears on its own once the feed has daily users, paid subscriptions, MRR, open issues, or an open incident for it |
| `studioRotateSeconds` | `0` | Seconds Studio shows each page before moving on: the overview, then each app activity page. With `0` nothing moves on its own and ↓ on the remote changes the page |
| `fxConversion` | `false` | Convert store proceeds in other currencies to `reportCurrency` |
| `labels` | See `app/config.js` | Text for `openIssues` and `featuredSuccess` |
| `mapRows` | `null` | A function that adjusts rows as they are read |
| `callSchedule` | Six scenes | The hour each Call scene starts. Keep the items ordered by hour and use the existing scene names |

## Currency conversion

With `fxConversion: true`, the display fetches European Central Bank reference rates from [frankfurter.dev](https://frankfurter.dev) every six hours. It converts each **Store Proceeds** row with the rate from its report date, or the closest earlier rate within a week. A converted total is marked `est.` because the store pays out at its own rate. The request contains only the currency code and a start date.

With the setting off, write proceeds in `reportCurrency`. Rows in another currency leave the total blank.

## Adapting an existing sheet

If your sheet differs from the [data contract](data-contract.md) in a few columns, `mapRows` can adjust rows instead of you changing the sheet. It receives the feed key of a tab (`apps`, `incidents`, `products`, `daily`, `portfolio`, `breakdowns`, `store`, or `hourly`) and its rows, and returns the rows to use.

```js
mapRows: function (tab, rows) {
  if (tab !== 'daily') return rows;
  return rows.map(function (row) {
    var copy = row.slice();
    copy[2] = 'All';
    return copy;
  });
}
```

## Keeping your setup in a private repository

`config.local.js` is enough for one computer. To version your settings, backdrops, and TV identity without forking this repository, keep them in an overlay directory. Its files replace the ones in `app/` with the same path.

```text
my-studio/
  engine/            this repository, as a git submodule
  overlay/
    config.js        your settings
    config.xml       your Tizen app ID and version
    icon.png
    assets/call-dawn.jpg
```

```sh
JARVIS_OVERLAY=overlay node engine/scripts/serve.mjs
JARVIS_OVERLAY=overlay JARVIS_OUT=dist node engine/scripts/build.mjs
```

Both paths are relative to the directory you run the command from. Update the engine with `git submodule update --remote engine`.
