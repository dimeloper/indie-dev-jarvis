# Refresh prompt

Paste this into Claude or another assistant that can read your sources. Attach or paste the [data contract](data-contract.md) and [schema](../templates/schema.json) so it has the column order.

```text
Refresh my Indie Dev Jarvis display feed using the supplied schema.

Setup
- Dashboard spreadsheet URL: <my Google Sheets URL>
- Reporting timezone: <IANA timezone>
- MRR and store proceeds reporting currency: <currency, e.g. EUR>
- Businesses and apps: <display app labels, company labels, and source project IDs>
- Portfolio site and contact events, if any: <site and tracked events>
- Authorized analytics sources: <e.g. PostHog>
- Authorized subscription and billing sources: <e.g. RevenueCat>
- Authorized production monitoring sources: <e.g. Sentry or Logfire>
- Authorized store proceeds reports, if any: <e.g. App Store Connect>
- Write mode: <Google Sheets | paste-ready CSV | Google Sheets with local JSON snapshot>

Use only connected sources and the projects I listed. If a source or project's metric definition is ambiguous, report the gap. Use aggregate metrics and keep customer identifiers, secrets, and raw error contents out of the display.

Read the target headers and confirm the column order against the schema before writing. Use the latest complete reporting day for app analytics. For Apps, map D-6 to six calendar days before Week ending and D to Week ending. Prefer the same anchor date for all apps. Preserve an older row and call out its date if fresh analytics are unavailable.

Write Product Metrics from the source's actual MRR, active paid subscriptions, and production health. Keep actual revenue, normalized MRR, and net store proceeds separate. Never estimate MRR from subscriber counts. Store amounts as numbers and use the corresponding currency field. If a rate or normalization cannot be verified, leave the amount blank and report the gap. Keep store proceeds on the store's report date.

For Open issues, count only issues the monitoring source lists as unresolved in production. Leave out archived, ignored, muted, and resolved issues. Write 0 for a monitored project that has none, and leave the cell blank only for an app with no monitoring project.Write DAUs and first opens in Daily Trends as All-platform rows when you have aggregate results. Backfill up to 28 days where possible.

If Hourly is in the schema, write one row per app and complete hour for the last 48 hours, keyed by the hour's start in UTC. Fill First opens for every app the analytics source covers, and Site visitors and Contact clicks for the portfolio site. Fill Active users so far with the unique users from local midnight to the end of that hour, counted the same way as Daily Trends DAU, so the day's last hour equals its DAU. Leave the hour under way out until it has ended.

Write optional portfolio visitors and contact clicks for the seven-day window ending on Through date. Use an event count only when the event is defined and tracked. Write short, display-safe titles for confirmed unresolved incidents. Mark an existing incident resolved only after confirmation from the monitoring source.

Use the supplied upsert keys. Leave unmeasured values blank on new rows. Write zero only when verified. Keep prior values if a refresh fails and list what stayed stale. Preserve headers and history outside this run's keys, and leave the Remote tab untouched.

If writing Google Sheets, write to the specified workbook only and verify the updated rows by reading them back. Keep the existing sharing settings. If write access is unavailable, return paste-ready CSV per tab that has updates, with its exact header. Escape values as CSV and flag any inputs that should be pasted as plain text.

For the local snapshot option, export the resulting display rows to data.local.json using the JSON contract. Omit headers, use null for blank fields, include apps and asOf, and replace the file only after building the complete snapshot. If you cannot write a local file, return the JSON for me to save.

Summarize the refreshed apps and tabs, reporting dates, and missing or stale sources.
```
