# Dashboard data contract

[Dashboard Template.xlsx](../templates/Dashboard%20Template.xlsx) opens in Excel and can be imported as a native Google Sheet. [schema.json](../templates/schema.json) lists the exact column order and upsert keys. Keep headers in row 1 and write data starting on row 2. Tabs with no data may stay empty below the header.

| Tab | One row per | What the display uses |
|---|---|---|
| Apps | App | Seven daily active-user counts ending on the Week ending date, active paid subscriptions, and producer timestamps |
| Product Metrics | App | MRR and currency, open issues, crash-free rate, and optional group, version, and featured-app metrics |
| Daily Trends | App, date, platform | DAUs, first opens, and MRR history. Supply All aggregate rows for the dashboard |
| Incidents | Incident ID | Short display title for an unresolved incident, with open and resolution timestamps |
| Portfolio | Site, window length | Visitors and contact clicks for a 7-day window |
| Portfolio Breakdowns | Site, through date, dimension, rank | Top traffic sources. Use traffic_source and the same end date as Portfolio |
| Store Proceeds | App, report date, platform, reporting currency | Month-to-date net proceeds and subscription sales for the featured app, summed over every platform in the tab |
| Hourly | App or site, hour start | Optional. First opens (new installs) per hour for today so far, compared with yesterday up to the same hour. Also each app's active users so far today, the featured app's installs today, the portfolio site's visitors and contact clicks today, and today's installs in the Call strip |
| Remote | One optional command in row 2 | Call, Focus, or Studio and an ID that changes with each new command. Requires sheetRemote to be true |

## Values and joins

- Use the same app labels across tabs. A Product Metrics row whose `Company` equals `partner.name` is counted in the second group. The optional `partner.featuredApp` also belongs to that group.
- Use `YYYY-MM-DD` for day keys and ISO 8601 UTC timestamps such as `2026-01-15T12:00:00Z` for sync times. Use one common, latest complete reporting day across the **Apps** rows you want included in the DAU total.
- Use numeric cells for counts and monetary amounts, ISO 4217 codes for currency, and fractions from 0 to 1 for rates. Blank means unavailable. Zero means the source reported zero.
- Write one `All` row per app and day in **Daily Trends**. Use app-wide totals from the source. The display skips platform rows when aggregating. Keep at least 28 days of aggregate history if available.
- Use a consistent currency within each company's MRR rows and its history. Normalize **Store Proceeds** to `reportCurrency` before writing, or turn on [`fxConversion`](configuration.md#currency-conversion) and write each row in its original currency. `storeTimeZone` determines the reporting month. Keep gross revenue, MRR, and net store proceeds as distinct measurements.
- In **Store Proceeds**, write one Platform label per store, such as `iOS` or `Android`. The display adds the platforms into one month-to-date total and names them. If a platform's amounts are estimates or are before the store's fee, add a note in brackets that contains the word estimated, for example `Android (Play estimated sales)`: the display drops the note and marks the total `est.` Until the first report of a new month arrives, the display keeps last month's figure and labels it as that month's total, for example `Nov total`.
- In **Hourly**, write one row per app or site and complete hour, keyed by the hour's start in UTC as `2026-01-15T09:00:00Z`. Keep at least the last 48 hours so yesterday is there to compare against. The display adds up the hours that fall on today and yesterday in `timeZone`. Apps use First opens; the portfolio site uses Site visitors and Contact clicks. When the newest hour is more than two hours old, Studio dims the block and says how old it is. Call always names the hour its figures run to, for example `Installs to 12:00`.
- **Active users so far** in Hourly is cumulative: the unique users from local midnight in `timeZone` to the end of that hour, counted the same way as the DAU in Daily Trends. It is not a per-hour count, because the same person can be active in several hours. So the last hour of a day equals that day's DAU, and the first hour of the next day starts again from zero. The App telemetry list shows each app's newest value today next to yesterday's DAU, and lights up an app running at twice yesterday's pace.
- **Open issues** is the number of unresolved production issues. Archived, ignored, and resolved issues do not count. A monitored app with none gets 0, not a blank.
- Leave **Resolved UTC** blank for an open incident. Record real resolution timestamps and omit stack traces, customer IDs, or details that should stay out of the display.
- Optional columns can stay blank. Avoid formulas and duplicate keys in feed rows. Treat labels, versions, and issue titles as plain text.

## JSON feed

Use [feed.example.json](../templates/feed.example.json) as the starter. Each field contains positional data rows for the corresponding tab. Exclude headers. Use null for missing interior cells. Trailing cells can be omitted. Include the `apps` array even when it is empty and set `asOf` to the UTC time the snapshot was produced. For file-based producers, write to a temporary file and rename it to `data.local.json` after it is complete.
