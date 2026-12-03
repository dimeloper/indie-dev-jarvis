(function () {
  'use strict';

  function day(offset) {
    return new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);
  }

  // The feed reports full days, so its latest day is yesterday.
  var today = day(1);
  var updated = new Date().toISOString();
  var apps = [
    ['Pocket Trails', today, 84, 93, 91, 109, 104, 113, 128, 38, updated, updated, updated],
    ['Paper Plan', today, 38, 42, 41, 38, 51, 55, 54, 14, updated, updated, updated],
    ['Tide Table', today, 31, 29, 33, 30, 27, 26, 24, 6, updated, updated, updated],
    ['Lumen Log', today, 9, 12, 11, 14, 13, 17, 19, 3, updated, updated, updated],
    ['Field Kit', today],
    ['Orbit Notes', today, 67, 62, 64, 68, 71, 79, 82, 22, updated, updated, updated]
  ];

  function product(name, mrr, errors, subscriptions, company) {
    var row = Array(36).fill(null);
    row[0] = name;
    row[1] = today;
    row[3] = mrr;
    row[4] = 'EUR';
    row[12] = errors;
    row[13] = 0.996;
    row[17] = subscriptions;
    row[31] = company;
    return row;
  }

  var partner = product('Orbit Notes', 64, 0, 22, 'Side Projects');
  partner[32] = 31;
  partner[33] = 92;
  partner[34] = 0.8;
  partner[35] = '2.4.0';

  var daily = [];
  for (var offset = 27; offset >= 0; offset--) {
    daily.push(['Pocket Trails', day(offset + 1), 'All', 128 - offset * 2, null, 15, 129 - offset, 'EUR']);
    daily.push(['Paper Plan', day(offset + 1), 'All', 54 - offset, null, 7, 47 - offset / 2, 'EUR']);
    daily.push(['Tide Table', day(offset + 1), 'All', 24 + Math.round(offset / 2), null, 3, 21, 'EUR']);
    daily.push(['Lumen Log', day(offset + 1), 'All', 19 - Math.round(offset / 2), null, 5, Math.max(0, 9 - offset / 3), 'EUR']);
  }

  var storeDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  var parts = {};
  storeDay.forEach(function (part) { parts[part.type] = part.value; });

  // The last 48 complete hours. Pocket Trails is running well ahead of yesterday. Active users so far
  // (column L) is cumulative from local midnight, so it restarts at the first hour of each local day.
  var hourly = [];
  var hourNow = Math.floor(Date.now() / 3600000) * 3600000;
  var localHour = new Intl.DateTimeFormat('en-GB', {
    timeZone: (window.jarvisConfig && window.jarvisConfig.timeZone) || 'UTC', hour: '2-digit', hour12: false
  });
  var active = {};
  function hour(name, stamp, values, fresh, users) {
    active[name] = (fresh ? 0 : active[name] || 0) + users;
    var row = [name, stamp].concat(values);
    while (row.length < 11) row.push(null);
    row.push(active[name]);
    hourly.push(row);
  }
  for (var back = 48; back >= 1; back--) {
    var start = new Date(hourNow - back * 3600000);
    var stamp = start.toISOString().slice(0, 13) + ':00:00Z';
    var fresh = Number(localHour.format(start)) % 24 === 0;
    var wave = Math.max(0, Math.round(4 * Math.sin((start.getUTCHours() - 5) * Math.PI / 14)));
    var boost = back <= 24 ? 3 : 1;
    hour('Pocket Trails', stamp, [wave * boost, wave * boost + 1], fresh, wave * 3 * boost + 1);
    hour('Paper Plan', stamp, [Math.round(wave / 2), Math.round(wave / 2)], fresh, wave + 1);
    hour('Tide Table', stamp, [back % 3 ? 0 : 1, back % 3 ? 0 : 1], fresh, back % 2);
    hour('Orbit Notes', stamp, [wave + 1, wave + 2], fresh, wave * 2 + 1);
    hour('Lumen Log', stamp, [0, 0], fresh, back % 4 ? 0 : 1);
    hourly.push(['studio.example', stamp, null, null, null, wave * 2, back % 5 ? 0 : 1]);
  }

  window.jarvisDemo = {
    asOf: updated,
    apps: apps,
    products: [
      product('Pocket Trails', 129, 1, 38, 'Indie Studio'),
      product('Paper Plan', 47, 0, 14, 'Indie Studio'),
      product('Tide Table', 21, 2, 6, 'Indie Studio'),
      product('Lumen Log', 9, 0, 3, 'Indie Studio'),
      partner
    ],
    daily: daily,
    incidents: [['demo-issue-1', 'Pocket Trails', 'Example sync delay', updated, null]],
    portfolio: [['studio.example', today, 7, 314, 12]],
    breakdowns: [['studio.example', today, 'traffic_source', 1, 'Search', 124]],
    hourly: hourly,
    store: [['Orbit Notes', parts.year + '-' + parts.month + '-' + parts.day, 'App Store', 'iOS', 'EUR', 18.6, 6]]
  };
}());
