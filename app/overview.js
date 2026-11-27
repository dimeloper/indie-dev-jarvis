(function () {
  'use strict';

  const dashboard = document.getElementById('studio-command');
  const settings = window.jarvisConfig;
  const portfolio = settings.portfolio;
  const studio = settings.studio;
  const partner = settings.partner;
  const featuredApp = partner && partner.featuredApp;
  const zone = settings.timeZone;
  const dateFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
  });
  const shortDate = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC', day: 'numeric', month: 'short'
  });
  const minuteFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: false
  });
  const secondFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  });
  const countFormat = new Intl.NumberFormat('en-GB');
  const percentFormat = new Intl.NumberFormat('en-GB', {
    style: 'percent', maximumFractionDigits: 1
  });
  const storeMonth = new Intl.DateTimeFormat('en-US', {
    timeZone: settings.storeTimeZone, month: '2-digit', year: 'numeric'
  });
  const monthLabel = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short' });

  function el(id) { return document.getElementById(id); }
  function text(id, value) { el(id).textContent = value; }
  function numeric(value) {
    return (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && isFinite(Number(value));
  }
  function count(value) { return numeric(value) ? countFormat.format(value) : '—'; }
  function percent(value) { return numeric(value) ? percentFormat.format(value) : '—'; }
  function money(value, currency) {
    return numeric(value) && currency
      ? new Intl.NumberFormat('en-GB', { style: 'currency', currency: currency }).format(value)
      : '—';
  }
  function sum(rows, column) {
    return rows.reduce(function (total, row) { return total + Number(row[column]); }, 0);
  }
  function dated(day) { return typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day); }
  function dayLabel(day) { return dated(day) ? shortDate.format(new Date(day + 'T00:00:00Z')) : '—'; }
  function daysBefore(day, days) {
    const epoch = Date.parse(day + 'T00:00:00Z');
    return new Date(epoch - days * 86400000).toISOString().slice(0, 10);
  }
  function currencyFor(rows, column) {
    if (!rows.length) return '';
    const currency = rows[0][column];
    return /^[A-Z]{3}$/.test(currency) && rows.every(function (r) { return r[column] === currency; })
      ? currency : '';
  }
  function details(rows) { return rows.length + (rows.length === 1 ? ' reporting app' : ' reporting apps'); }
  function partnerApps(products) {
    const names = new Set();
    if (!partner) return names;
    if (featuredApp) names.add(featuredApp);
    products.forEach(function (row) {
      if (row[31] === partner.name) names.add(row[0]);
    });
    return names;
  }
  function studioApps(state) {
    const separateApps = partnerApps(state.products || []);
    return state.apps.filter(function (row) { return !separateApps.has(row[0]); });
  }
  function latestDay(rows) { return rows.map(function (row) { return row[1]; }).filter(dated).sort().pop(); }
  function activeOn(rows, day) { return rows.filter(function (row) { return row[1] === day && numeric(row[8]); }); }
  function scale() {
    const factor = Math.min(window.innerWidth / 1024, window.innerHeight / 576);
    dashboard.style.transform = 'scale(' + factor + ')';
    dashboard.style.left = Math.round((window.innerWidth - 1024 * factor) / 2) + 'px';
    dashboard.style.top = Math.round((window.innerHeight - 576 * factor) / 2) + 'px';
  }
  function tick(now) {
    const date = dateFormat.format(now).replace(',', '');
    const time = minuteFormat.format(now);
    text('studio-date', date);
    text('studio-time', secondFormat.format(now));
    text('call-date', date);
    text('call-time', time);
    return time;
  }
  function meters(id, items, placeholder) {
    const parent = el(id);
    parent.textContent = '';
    if (!items.length) { parent.textContent = placeholder; return; }
    const max = Math.max.apply(null, [1].concat(items.map(function (item) { return item[1]; })));
    items.forEach(function (item) {
      const line = document.createElement('div');
      const label = document.createElement('span');
      const number = document.createElement('b');
      const bar = document.createElement('i');
      label.textContent = item[0];
      number.textContent = count(item[1]);
      bar.style.setProperty('--bar', (item[1] * 100 / max) + '%');
      line.appendChild(label);
      line.appendChild(number);
      line.appendChild(bar);
      parent.appendChild(line);
    });
  }
  function trend(rows, day, currency) {
    const chart = el('mrr-series');
    chart.textContent = '';
    text('mrr-start', day ? dayLabel(daysBefore(day, 27)) : '');
    text('mrr-end', day ? dayLabel(day) : '');
    if (!day || !currency) return;
    const history = {};
    rows.forEach(function (row) {
      if (row[7] !== currency || !numeric(row[6])) return;
      const entry = history[row[1]] || { total: 0, coverage: 0 };
      entry.total += Number(row[6]);
      entry.coverage += 1;
      history[row[1]] = entry;
    });
    const dates = Array.from({ length: 28 }, function (_, i) { return daysBefore(day, 27 - i); });
    const max = Math.max.apply(null, [1].concat(dates.map(function (d) { return history[d] ? history[d].total : 0; })));
    dates.forEach(function (date) {
      const bar = document.createElement('i');
      const entry = history[date];
      if (entry) bar.style.setProperty('--height', Math.max(2, entry.total * 100 / max) + '%');
      else bar.className = 'missing';
      chart.appendChild(bar);
    });
  }
  function renderCall(apps, partnerNames, studioMrr, partnerMrr) {
    const latest = latestDay(apps.filter(function (row) { return numeric(row[8]); }));
    const active = activeOn(apps, latest);
    const studioActive = active.filter(function (row) { return !partnerNames.has(row[0]); });
    const partnerActive = active.filter(function (row) { return partnerNames.has(row[0]); });
    text('call-studio-mrr', studioMrr);
    text('call-partner-mrr', partnerMrr);
    text('call-studio-daus', count(studioActive.length ? sum(studioActive, 8) : null));
    text('call-partner-daus', count(partnerActive.length ? sum(partnerActive, 8) : null));
  }
  function renderIosProceeds(rows, fxRates) {
    const period = storeMonth.format(new Date()).split('/');
    const prefix = period[1] + '-' + period[0];
    const reports = rows.filter(function (row) {
      return row[0] === featuredApp && row[3] === 'iOS' && dated(row[1]) && row[1].slice(0, 7) === prefix;
    });
    const target = settings.reportCurrency;
    const fxDates = Object.keys(fxRates).sort().reverse();
    let total = 0;
    let proceedsRows = 0;
    let missingRate = false;
    let converted = false;
    const dailySales = new Map();
    reports.forEach(function (row) {
      const day = row[1];
      const currency = row[4];
      if (/^[A-Z]{3}$/.test(currency) && numeric(row[5])) {
        const amount = Number(row[5]);
        proceedsRows += 1;
        if (currency === target || amount === 0) {
          total += amount;
        } else {
          // Use the closest rate from the report day or the week before it.
          const earliest = daysBefore(day, 7);
          const rateDay = fxDates.find(function (d) {
            return d <= day && d >= earliest && Number(fxRates[d][currency]) > 0;
          });
          if (rateDay) {
            total += amount / Number(fxRates[rateDay][currency]);
            converted = true;
          } else missingRate = true;
        }
      }
      // A row without a currency carries the day's total sales. Rows with one are per-currency parts.
      const sales = dailySales.get(day) || { total: null, currencyRows: 0, partial: 0 };
      if (numeric(row[6])) {
        if (!currency) sales.total = Number(row[6]);
        else {
          sales.partial += Number(row[6]);
          sales.currencyRows += 1;
        }
      }
      dailySales.set(day, sales);
    });
    const through = latestDay(reports);
    text('featured-proceeds', proceedsRows && !missingRate ? money(total, target) : '—');
    text('featured-store-date', monthLabel.format(new Date(prefix + '-01T00:00:00Z')) + ' MTD' +
      (converted && !missingRate ? ' · est.' : ''));
    const completeSales = reports.length > 0 && Array.from(dailySales.values()).every(function (day) {
      return day.total !== null || day.currencyRows > 0;
    });
    const sales = Array.from(dailySales.values()).reduce(function (sum, day) {
      return sum + (day.total === null ? day.partial : day.total);
    }, 0);
    const coverage = missingRate ? 'Awaiting ' + target + (settings.fxConversion ? ' rates · ' : ' amounts · ') :
      completeSales ? count(sales) + ' subscription sales · ' : '';
    text('featured-store-coverage', through ? coverage + 'Through ' + dayLabel(through) : 'Awaiting this month’s report');
  }
  function renderFeaturedApp(state, products, fxRates) {
    if (!featuredApp) return;
    const app = state.apps.find(function (row) { return row[0] === featuredApp; }) || [];
    const product = products.find(function (row) { return row[0] === featuredApp; }) || [];
    text('featured-day', dayLabel(product[1] || app[1]));
    text('featured-daus', count(!product[1] || product[1] === app[1] ? app[8] : null));
    text('featured-opens', count(product[33]));
    text('featured-visitors', count(product[32]));
    text('featured-version-label', product[35] && numeric(product[34]) ? 'On v' + String(product[35]).replace(/^v/i, '') : 'Latest version');
    text('featured-version-share', percent(product[34]));
    text('featured-subs', count(product[17]));
    text('featured-success-rate', percent(product[22]));
    renderIosProceeds(state.store || [], fxRates);
  }
  function render(state, incidentsOnline, fxRates) {
    const allProducts = state.products || [];
    const daily = (state.daily || []).filter(function (row) { return row[2] === 'All'; });
    renderFeaturedApp(state, allProducts, fxRates || {});

    const apps = studioApps(state);
    const studioKeys = new Set(apps.map(function (row) { return row[0]; }));
    const products = allProducts.filter(function (row) { return studioKeys.has(row[0]); });
    const studioDaily = daily.filter(function (row) { return studioKeys.has(row[0]); });
    const portfolioRow = (state.portfolio || []).find(function (r) {
      return r[0] === portfolio && Number(r[2]) === 7;
    }) || [];
    const day = latestDay(apps);
    const active = activeOn(apps, day);
    const dau = active.length ? sum(active, 8) : null;
    const income = products.filter(function (row) { return numeric(row[3]); });
    const currency = currencyFor(income, 4);
    const studioMrr = money(currency ? sum(income, 3) : null, currency);
    const separateApps = partnerApps(allProducts);
    const partnerRows = allProducts.filter(function (row) { return separateApps.has(row[0]) && numeric(row[3]); });
    const partnerCurrency = currencyFor(partnerRows, 4);
    const partnerMrr = money(partnerCurrency ? sum(partnerRows, 3) : null, partnerCurrency);
    renderCall(state.apps, separateApps, studioMrr, partnerMrr);
    if (partner) {
      text('third-dial-value', partnerMrr);
      text('third-dial-coverage', details(partnerRows));
    } else {
      const subscriptions = apps.filter(function (row) { return numeric(row[9]); });
      text('third-dial-value', count(subscriptions.length ? sum(subscriptions, 9) : null));
      text('third-dial-coverage', details(subscriptions));
    }
    const errors = products.filter(function (row) { return numeric(row[12]); });
    const crash = products.filter(function (row) { return numeric(row[13]); });
    const open = state.incidents.filter(function (row) { return row[0] && !row[4] && studioKeys.has(row[1]); });

    text('health-status', errors.length && errors.length === apps.length ? 'Monitoring active' : 'Monitoring partial');
    el('health-status').parentNode.classList.toggle('complete', errors.length > 0 && errors.length === apps.length);
    text('open-errors', count(errors.length ? sum(errors, 12) : null));
    text('error-coverage', count(errors.length));
    text('crash-coverage', crash.length ? 'Crash-free coverage · ' + details(crash) : 'Crash-free coverage unavailable');
    text('overview-day', dayLabel(day));
    text('overview-mrr', studioMrr);
    text('mrr-coverage', details(income));
    text('overview-daus', count(dau));
    const ranked = active.slice().sort(function (a, b) { return Number(b[8]) - Number(a[8]); });
    const preview = ranked.slice(0, 3).map(function (r) { return [r[0], Number(r[8])]; });
    if (ranked.length > 3) preview.push(['Other reporting apps', sum(ranked.slice(3), 8)]);
    meters('dau-meters', preview, 'Awaiting activity data');
    const appKeys = new Set(active.map(function (r) { return r[0]; }));
    const opens = studioDaily.filter(function (r) { return r[1] === day && numeric(r[5]); });
    const comparable = day ? studioDaily.filter(function (r) { return appKeys.has(r[0]) && r[1] === daysBefore(day, 7) && numeric(r[3]); }) : [];
    const previous = comparable.length === active.length ? sum(comparable, 3) : 0;
    const change = previous ? Math.round((dau - previous) * 100 / previous) : null;
    text('dau-summary', change === null ? details(active) : (change >= 0 ? '+' : '') + change + '% vs ' + dayLabel(daysBefore(day, 7)) + ' · ' + details(active));
    text('opens-total', count(opens.length ? sum(opens, 5) : null));
    text('opens-coverage', (opens.length === 1 ? '1 app' : opens.length + ' apps') + (day ? ' · ' + dayLabel(day) : ''));
    trend(studioDaily, day, currency);

    text('portfolio-clicks', count(portfolioRow[4]));
    text('portfolio-visitors', count(portfolioRow[3]));
    const sources = (state.breakdowns || []).filter(function (r) {
      return r[0] === portfolio && r[1] === portfolioRow[1] && r[2] === 'traffic_source' && numeric(r[5]);
    }).sort(function (a, b) { return Number(a[3]) - Number(b[3]); }).slice(0, 3);
    text('portfolio-source', sources.length ? 'Top source · ' + sources[0][4] + ' (' + count(sources[0][5]) + ')' : '');
    text('overview-incident', open.length ? (open[0][1] + ' · ' + open[0][2]).slice(0, 120) : incidentsOnline ? 'No urgent incidents recorded' : 'Incident feed unavailable');
    text('incident-coverage', open.length > 1 ? open.length + ' open incidents' : errors.length < apps.length ? 'Coverage incomplete' : '');
  }

  document.title = settings.title;
  text('display-title', settings.title);
  text('studio-name', studio.name);
  text('table-studio-name', studio.name);
  const labels = settings.labels || {};
  text('primary-mrr-label', studio.label + ' MRR');
  text('mrr-trend-label', studio.label + ' MRR · 28 DAYS');
  text('open-issues-label', labels.openIssues || 'Open issues');
  text('featured-success-label', labels.featuredSuccess || 'Success rate · 7d');
  text('third-dial-label', partner ? partner.label + ' MRR' : 'Paid subscriptions');
  text('partner-name', partner ? partner.name : '');
  text('featured-app', featuredApp || '');
  text('portfolio-name', portfolio || '');
  dashboard.querySelector('.featured-panel').hidden = !featuredApp;
  dashboard.querySelector('.portfolio-panel').hidden = !portfolio;
  dashboard.querySelector('.detail-rail').hidden = !featuredApp && !portfolio;
  dashboard.classList.toggle('compact', !featuredApp && !portfolio);
  Array.prototype.forEach.call(dashboard.querySelectorAll('.primary-label'), function (label) {
    label.textContent = studio.label;
  });
  Array.prototype.forEach.call(dashboard.querySelectorAll('.partner-only'), function (item) {
    item.hidden = !partner;
    if (partner) item.querySelector('.partner-label').textContent = partner.label;
  });

  window.addEventListener('resize', scale);
  scale();
  window.studioOverview = { render: render, studioApps: studioApps, tick: tick };
}());
