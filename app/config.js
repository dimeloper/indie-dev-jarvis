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
  callSchedule: [
    { hour: 6, name: 'dawn' },
    { hour: 10, name: 'morning' },
    { hour: 13, name: 'afternoon' },
    { hour: 16, name: 'dusk' },
    { hour: 20, name: 'skyline' },
    { hour: 23, name: 'night' }
  ]
};
