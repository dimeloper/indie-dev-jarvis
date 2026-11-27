// Copy this file to config.local.js in the repository root to override the demo.
window.jarvisConfig = {
  title: 'Indie Dev Jarvis',
  studio: { name: 'Indie Studio', label: 'ST' },
  partner: { name: 'Side Projects', label: 'SP', featuredApp: 'Orbit Notes' },
  portfolio: 'studio.example',
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  storeTimeZone: 'America/Los_Angeles',
  reportCurrency: 'EUR',
  sheetId: '',
  feedUrl: '',
  sheetRemote: false,
  // Minutes an app's "Errors checked UTC" stays valid before the table shows Unverified.
  healthFreshMinutes: 1500,
  // Convert store proceeds in other currencies to reportCurrency with ECB rates from frankfurter.dev.
  fxConversion: false,
  labels: { openIssues: 'Open issues', featuredSuccess: 'Success rate · 7d' },
  // Optional function (tabKey, rows) that returns adjusted rows, for feeds that differ from the contract.
  mapRows: null,
  callSchedule: [
    { hour: 6, name: 'dawn' },
    { hour: 10, name: 'morning' },
    { hour: 13, name: 'afternoon' },
    { hour: 16, name: 'dusk' },
    { hour: 20, name: 'skyline' },
    { hour: 23, name: 'night' }
  ]
};
