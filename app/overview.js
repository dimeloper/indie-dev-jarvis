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
  // Apps named in hideApps are dropped from every tab before anything is counted or drawn.
  const hiddenApps = new Set((Array.isArray(settings.hideApps) ? settings.hideApps : []).map(String));
  const appColumn = { apps: 0, products: 0, daily: 0, incidents: 1, store: 0, hourly: 0 };
  // An app is idle when its Apps row has no numbers and nothing else reports for it.
  function idleApps(state) {
    const reporting = new Set();
    (state.products || []).forEach(function (row) {
      if (numeric(row[3]) || numeric(row[12])) reporting.add(String(row[0]));
    });
    (state.incidents || []).forEach(function (row) { if (row[0] && !row[4]) reporting.add(String(row[1])); });
    const idle = new Set();
    (state.apps || []).forEach(function (row) {
      if (!row.slice(2, 10).some(numeric) && !reporting.has(String(row[0]))) idle.add(String(row[0]));
    });
    return idle;
  }
  function visible(state) {
    const idle = settings.hideIdleApps ? idleApps(state) : hiddenApps;
    if (!hiddenApps.size && !idle.size) return state;
    const shown = {};
    Object.keys(state).forEach(function (key) {
      const column = appColumn[key];
      shown[key] = column === undefined || !Array.isArray(state[key]) ? state[key]
        : state[key].filter(function (row) {
          const name = String(row[column]);
          return !hiddenApps.has(name) && !idle.has(name);
        });
    });
    return shown;
  }
  function studioApps(state) {
    const separateApps = partnerApps(state.products || []);
    return state.apps.filter(function (row) { return !separateApps.has(row[0]); });
  }
  function latestDay(rows) { return rows.map(function (row) { return row[1]; }).filter(dated).sort().pop(); }
  function activeOn(rows, day) { return rows.filter(function (row) { return row[1] === day && numeric(row[8]); }); }

  // Hourly rows: app or site, hour start UTC, new users, first opens, new trials, site visitors, contact clicks,
  // urgent incidents, three sync stamps, and active users so far (cumulative from local midnight to the hour's end).
  // "Today" is the calendar day in timeZone, compared with yesterday up to the same hour.
  const hourStart = /^\d{4}-\d\d-\d\dT\d\d:00:00(\.000)?Z$/;
  const hourParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false
  });
  const surgeRatio = 2;
  const surgeMinimum = 10;
  const staleAfter = 2 * 3600000;
  function localHour(time) {
    const parts = {};
    hourParts.formatToParts(new Date(time)).forEach(function (part) { parts[part.type] = part.value; });
    return { day: parts.year + '-' + parts.month + '-' + parts.day, hour: Number(parts.hour) % 24 };
  }
  function hourlyModel(rows, now) {
    const today = localHour(now).day;
    const yesterday = daysBefore(today, 1);
    const model = { latest: -1, newest: 0, rows: [] };
    rows.forEach(function (row) {
      if (!hourStart.test(String(row[1]))) return;
      const time = Date.parse(row[1]);
      const local = localHour(time);
      if (time > model.newest) model.newest = time;
      if (local.day !== today && local.day !== yesterday) return;
      if (local.day === today && local.hour > model.latest) model.latest = local.hour;
      model.rows.push({ name: String(row[0]), today: local.day === today, hour: local.hour, row: row });
    });
    return model;
  }
  // Totals of one column for the names that pass `include`: today, yesterday to the same hour, and both by hour.
  function hourlyTotals(model, column, include) {
    const totals = { today: null, before: null, hours: [], earlier: [] };
    for (let hour = 0; hour < 24; hour++) {
      totals.hours.push(null);
      totals.earlier.push(null);
    }
    model.rows.forEach(function (item) {
      if (!include(item.name) || !numeric(item.row[column])) return;
      const value = Number(item.row[column]);
      const series = item.today ? totals.hours : totals.earlier;
      series[item.hour] = (series[item.hour] || 0) + value;
      if (item.today) totals.today = (totals.today || 0) + value;
      else if (item.hour <= model.latest) totals.before = (totals.before || 0) + value;
    });
    return totals;
  }
  // Active users so far for the names that pass `include`: each app's newest hour today, and yesterday's
  // value at that same hour. The column is cumulative, so hours are never added up within one app.
  function activeSoFar(model, include) {
    const totals = { today: null, before: null };
    const newest = {};
    model.rows.forEach(function (item) {
      if (!include(item.name) || !numeric(item.row[11])) return;
      if (item.today) {
        if (!newest[item.name] || item.hour > newest[item.name].hour) newest[item.name] = item;
      } else if (item.hour === model.latest) {
        totals.before = (totals.before || 0) + Number(item.row[11]);
      }
    });
    Object.keys(newest).forEach(function (name) { totals.today = (totals.today || 0) + Number(newest[name].row[11]); });
    return totals;
  }
  function only(name) { return function (other) { return other === name; }; }
  function surging(totals) {
    return totals.today !== null && totals.before !== null &&
      totals.today >= surgeMinimum && totals.today >= surgeRatio * totals.before;
  }
  function change(totals) {
    if (totals.today === null || totals.before === null) return '';
    const difference = totals.today - totals.before;
    return (difference < 0 ? '−' : '+') + count(Math.abs(difference)) + ' vs yday';
  }
  function hourLabel(hour) { return ('0' + hour).slice(-2) + ':00'; }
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
    text('activity-date', date);
    text('activity-time', secondFormat.format(now));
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
      if (item.tag) {
        const tag = document.createElement('small');
        tag.className = 'tag';
        tag.textContent = item.tag;
        label.appendChild(tag);
      }
      number.textContent = count(item[1]);
      bar.style.setProperty('--bar', (item[1] * 100 / max) + '%');
      bar.style.setProperty('--today', '0%');
      line.appendChild(label);
      if (item.length > 2) {
        const today = document.createElement('small');
        today.textContent = item[2] === null ? '—' : count(item[2]) + ' today';
        if (item[2] !== null) bar.style.setProperty('--today', (Math.min(item[2], max) * 100 / max) + '%');
        line.appendChild(today);
        line.className = item[3] ? 'with-today surge' : 'with-today';
      }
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
  // Store proceeds for the featured app this month, summed over every platform in the feed.
  function renderStoreProceeds(rows, fxRates) {
    const period = storeMonth.format(new Date()).split('/');
    const current = period[1] + '-' + period[0];
    const monthReports = function (month) {
      return rows.filter(function (row) {
        return row[0] === featuredApp && row[3] && dated(row[1]) && row[1].slice(0, 7) === month;
      });
    };
    // Stores report a day or more late, so a new month starts with nothing. Until its first
    // report arrives, keep showing last month's total instead of an empty tile.
    const previous = new Date(Date.UTC(Number(period[1]), Number(period[0]) - 2, 1)).toISOString().slice(0, 7);
    let prefix = current;
    let reports = monthReports(current);
    if (!reports.length && monthReports(previous).length) {
      prefix = previous;
      reports = monthReports(previous);
    }
    const closed = prefix !== current;
    const target = settings.reportCurrency;
    const fxDates = Object.keys(fxRates).sort().reverse();
    let total = 0;
    let proceedsRows = 0;
    let missingRate = false;
    let converted = false;
    let estimated = false;
    const platforms = [];
    const latest = {};
    const dailySales = new Map();
    reports.forEach(function (row) {
      const day = row[1];
      const currency = row[4];
      // "Android (Play estimated sales)" is shown as Android and marks the total as an estimate.
      const platform = String(row[3]).split(' (')[0].trim();
      if (platforms.indexOf(platform) < 0) platforms.push(platform);
      if (/estimat/i.test(String(row[3]))) estimated = true;
      if (!latest[platform] || day > latest[platform]) latest[platform] = day;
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
      const key = platform + '|' + day;
      const sales = dailySales.get(key) || { total: null, currencyRows: 0, partial: 0 };
      if (numeric(row[6])) {
        if (!currency) sales.total = Number(row[6]);
        else {
          sales.partial += Number(row[6]);
          sales.currencyRows += 1;
        }
      }
      dailySales.set(key, sales);
    });
    platforms.sort(function (x, y) { return x === 'iOS' ? -1 : y === 'iOS' ? 1 : x.localeCompare(y); });
    text('featured-store-label', (platforms.length ? platforms.join(' + ') : 'Store') + ' proceeds');
    text('featured-proceeds', proceedsRows && !missingRate ? money(total, target) : '—');
    text('featured-store-date', monthLabel.format(new Date(prefix + '-01T00:00:00Z')) + (closed ? ' total' : ' MTD') +
      ((converted || estimated) && !missingRate ? ' · est.' : ''));
    const completeSales = reports.length > 0 && Array.from(dailySales.values()).every(function (day) {
      return day.total !== null || day.currencyRows > 0;
    });
    const sales = Array.from(dailySales.values()).reduce(function (sum, day) {
      return sum + (day.total === null ? day.partial : day.total);
    }, 0);
    const days = platforms.map(function (platform) { return latest[platform]; });
    const sameDay = days.every(function (day) { return day === days[0]; });
    const through = !platforms.length ? '' : sameDay ? 'Through ' + dayLabel(days[0])
      : platforms.map(function (platform) { return platform + ' to ' + dayLabel(latest[platform]); }).join(' · ');
    const coverage = missingRate ? 'Awaiting ' + target + (settings.fxConversion ? ' rates · ' : ' amounts · ') :
      completeSales ? count(sales) + (sameDay ? ' subscription ' : ' ') + (sales === 1 ? 'sale · ' : 'sales · ') : '';
    text('featured-store-coverage', through ? coverage + through : 'Awaiting this month’s report');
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
    renderStoreProceeds(state.store || [], fxRates);
  }
  // Production health in two lines: status, then open issues and how many apps report them.
  // An open incident gets its own line; "no incidents" is the normal state and is left unsaid.
  function renderHealth(errors, open, incidentsOnline, appCount) {
    const summary = el('health-summary');
    summary.textContent = '';
    function part(value, label) {
      if (summary.childNodes.length) summary.appendChild(document.createTextNode(' · '));
      if (value !== null) {
        const number = document.createElement('b');
        number.textContent = count(value);
        summary.appendChild(number);
        summary.appendChild(document.createTextNode(' '));
      }
      summary.appendChild(document.createTextNode(label));
    }
    if (errors.length) {
      const issues = sum(errors, 12);
      part(issues, issues === 1 ? 'open issue' : 'open issues');
    }
    part(errors.length, 'of ' + count(appCount) + (appCount === 1 ? ' app' : ' apps'));
    if (!incidentsOnline) part(null, 'no incident feed');
    const incident = el('overview-incident');
    incident.hidden = !open.length;
    incident.textContent = open.length ? (open[0][1] + ' · ' + open[0][2]).slice(0, 120) +
      (open.length > 1 ? ' · +' + (open.length - 1) + ' more' : '') : '';
  }
  // First opens (new installs) today across every app in the Hourly tab, by hour, against yesterday up to the same hour.
  function renderToday(model, separateApps) {
    const block = el('today');
    block.hidden = !model.newest;
    el('call-today').hidden = true;
    if (block.hidden) return;
    // Call has no room for an age warning, so its label carries the hour the figures run to.
    if (model.latest >= 0) {
      const own = hourlyTotals(model, 3, function (name) { return name !== portfolio && !separateApps.has(name); });
      const shared = hourlyTotals(model, 3, function (name) { return separateApps.has(name); });
      text('call-today-label', 'Installs to ' + hourLabel(model.latest + 1));
      text('call-studio-today', count(own.today));
      text('call-partner-today', count(shared.today));
      el('call-today').hidden = false;
    }
    const isApp = function (name) { return name !== portfolio; };
    const totals = hourlyTotals(model, 3, isApp);
    const now = Date.now();
    const reportedTo = model.newest + 3600000;
    const stale = now - reportedTo > staleAfter;
    block.className = 'today' + (stale ? ' stale' : '') + (surging(totals) ? ' surge' : '');
    text('today-opens', count(totals.today));
    text('today-change', change(totals));
    el('today-change').className = totals.today !== null && totals.before !== null && totals.today < totals.before ? 'down' : 'up';
    let note;
    if (stale) {
      note = 'Last data ' + minuteFormat.format(new Date(reportedTo)) + ' · ' + Math.floor((now - reportedTo) / 3600000) + ' h old';
    } else if (model.latest < 0) {
      note = 'No hours reported today';
    } else {
      const split = [];
      const own = hourlyTotals(model, 3, function (name) { return isApp(name) && !separateApps.has(name); });
      const shared = hourlyTotals(model, 3, function (name) { return separateApps.has(name); });
      if (partner) {
        if (own.today !== null) split.push(studio.label + ' ' + count(own.today));
        if (shared.today !== null) split.push(partner.label + ' ' + count(shared.today));
      }
      note = split.concat('to ' + hourLabel(model.latest + 1)).join(' · ');
    }
    text('today-note', note);
    const chart = el('today-hours');
    chart.textContent = '';
    const max = Math.max.apply(null, [1].concat(totals.hours, totals.earlier).map(Number));
    for (let hour = 0; hour < 24; hour++) {
      const column = document.createElement('span');
      const earlier = document.createElement('i');
      column.className = hour > model.latest ? 'ahead' : hour === model.latest ? 'latest' : '';
      earlier.className = 'earlier';
      earlier.style.height = (totals.earlier[hour] || 0) * 100 / max + '%';
      column.appendChild(earlier);
      if (totals.hours[hour] !== null) {
        const current = document.createElement('i');
        current.className = 'current';
        current.style.height = Math.max(totals.hours[hour] ? 4 : 0, totals.hours[hour] * 100 / max) + '%';
        column.appendChild(current);
      }
      chart.appendChild(column);
    }
  }
  function todayNote(id, totals) {
    const node = el(id);
    if (totals.today === null) return;
    const today = document.createElement('small');
    today.className = 'today-note';
    today.textContent = ' +' + count(totals.today) + ' today';
    node.appendChild(today);
  }
  // The featured app shows installs today in place of landing visitors, and the portfolio adds today's numbers.
  function renderHourlyDetails(model) {
    const tile = el('featured-visitors-tile');
    const opens = featuredApp ? hourlyTotals(model, 3, only(featuredApp)) : { today: null };
    tile.className = surging(opens) ? 'surge' : '';
    if (opens.today !== null) {
      text('featured-visitors-label', 'Installs today' + (change(opens) ? ' · ' + change(opens).replace(' vs yday', '') : ''));
      text('featured-visitors', count(opens.today));
    } else text('featured-visitors-label', 'Landing visitors');
    if (!portfolio) return;
    todayNote('portfolio-clicks', hourlyTotals(model, 6, only(portfolio)));
    todayNote('portfolio-visitors', hourlyTotals(model, 5, only(portfolio)));
  }
  function render(state, incidentsOnline, fxRates) {
    state = visible(state);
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
    const open = state.incidents.filter(function (row) { return row[0] && !row[4] && studioKeys.has(row[1]); });

    text('health-status', errors.length && errors.length === apps.length ? 'Monitoring active' : 'Monitoring partial');
    el('health-status').parentNode.classList.toggle('complete', errors.length > 0 && errors.length === apps.length);
    renderHealth(errors, open, incidentsOnline, apps.length);
    text('overview-mrr', studioMrr);
    text('mrr-coverage', details(income));
    text('overview-daus', count(dau));
    // The list covers every app, the partner's included and tagged; the totals above stay with the studio.
    const ranked = activeOn(state.apps, day).sort(function (a, b) { return Number(b[8]) - Number(a[8]); });
    const shown = ranked.length > 5 ? 4 : 5;
    const hourly = hourlyModel(state.hourly || [], new Date());
    const preview = ranked.slice(0, shown).map(function (r) {
      const item = [r[0], Number(r[8])];
      if (partner && separateApps.has(r[0])) item.tag = partner.label;
      return item;
    });
    if (ranked.length > shown) preview.push(['Other reporting apps', sum(ranked.slice(shown), 8)]);
    // Each row adds today's active users so far; it glows when today is at twice yesterday's pace.
    if (hourly.latest >= 0 && hourly.rows.some(function (item) { return numeric(item.row[11]); })) {
      const others = new Set(ranked.slice(shown).map(function (r) { return r[0]; }));
      preview.forEach(function (item, index) {
        const totals = activeSoFar(hourly, index < shown ? only(item[0]) : function (name) { return others.has(name); });
        item.push(totals.today, surging(totals));
      });
    }
    meters('dau-meters', preview, 'Awaiting activity data');
    text('overview-day', (preview.length && preview[0].length > 2 ? 'today vs ' : '') + dayLabel(day));
    renderToday(hourly, separateApps);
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
    renderHourlyDetails(hourly);
  }

  // App activity: one row per reporting app, a totals row, and a single line for apps without data.
  function activityModel(state) {
    state = visible(state);
    const products = {};
    (state.products || []).forEach(function (row) { products[row[0]] = row; });
    const daily = {};
    (state.daily || []).forEach(function (row) { if (row[2] === 'All') daily[row[0] + '|' + row[1]] = row; });
    const open = state.incidents.filter(function (row) { return row[0] && !row[4]; });
    const reporting = [], idle = [];
    studioApps(state).forEach(function (row) {
      const product = products[row[0]] || [];
      const series = row.slice(2, 9).map(function (v) { return numeric(v) ? Number(v) : NaN; });
      while (series.length < 7) series.push(NaN);
      const today = dated(row[1]) ? daily[row[0] + '|' + row[1]] || [] : [];
      const before = dated(row[1]) ? daily[row[0] + '|' + daysBefore(row[1], 7)] || [] : [];
      const item = {
        name: row[0],
        day: row[1],
        dau: numeric(row[8]) ? Number(row[8]) : null,
        series: series,
        previous: numeric(before[3]) && Number(before[3]) > 0 ? Number(before[3]) : null,
        opens: numeric(today[5]) ? Number(today[5]) : null,
        subs: numeric(row[9]) ? Number(row[9]) : null,
        mrr: numeric(product[3]) && /^[A-Z]{3}$/.test(product[4]) ? Number(product[3]) : null,
        currency: product[4],
        issues: numeric(product[12]) ? Number(product[12]) : null,
        incident: (open.filter(function (i) { return i[1] === row[0]; })[0] || [])[2] || ''
      };
      const hasData = series.some(isFinite) || item.subs !== null || item.mrr !== null || item.issues !== null || item.incident;
      (hasData ? reporting : idle).push(item);
    });
    reporting.sort(function (a, b) {
      return (b.dau === null ? -1 : b.dau) - (a.dau === null ? -1 : a.dau) || String(a.name).localeCompare(String(b.name));
    });
    return { reporting: reporting, idle: idle };
  }
  function activityPages(state, pageSize) {
    return Math.max(1, Math.ceil(activityModel(state).reporting.length / pageSize));
  }
  function sparkline(parent, series) {
    const points = series.filter(isFinite);
    if (!points.length) { parent.appendChild(document.createElement('small')).textContent = '—'; return; }
    const canvas = parent.appendChild(document.createElement('canvas'));
    const width = canvas.width = 600, height = canvas.height = 102;
    const ctx = canvas.getContext('2d');
    const palette = getComputedStyle(document.documentElement);
    const min = Math.min.apply(null, points), max = Math.max.apply(null, points);
    const x = function (i) { return 9 + i * (width - 18) / (series.length - 1); };
    const y = function (v) { return max === min ? height / 2 : height - 12 - (v - min) / (max - min) * (height - 24); };
    const runs = [];
    series.forEach(function (v, i) {
      if (!isFinite(v)) return;
      const last = runs[runs.length - 1];
      if (last && last[last.length - 1] === i - 1) last.push(i); else runs.push([i]);
    });
    ctx.lineJoin = ctx.lineCap = 'round';
    runs.forEach(function (run) {
      ctx.beginPath();
      run.forEach(function (i, n) { if (n) ctx.lineTo(x(i), y(series[i])); else ctx.moveTo(x(i), y(series[i])); });
      ctx.lineWidth = 5;
      ctx.strokeStyle = palette.getPropertyValue('--studio-accent').trim();
      ctx.stroke();
      ctx.lineTo(x(run[run.length - 1]), height);
      ctx.lineTo(x(run[0]), height);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,118,40,.13)';
      ctx.fill();
    });
    let end = series.length - 1;
    while (!isFinite(series[end])) end--;
    ctx.beginPath();
    ctx.arc(x(end), y(series[end]), 8, 0, Math.PI * 2);
    ctx.fillStyle = palette.getPropertyValue('--studio-glow-text').trim();
    ctx.fill();
  }
  function activityCell(row, value, note, tone) {
    const cell = row.appendChild(document.createElement('div'));
    const number = cell.appendChild(document.createElement('b'));
    number.textContent = value;
    if (tone) number.className = tone;
    if (note) {
      const small = cell.appendChild(document.createElement('small'));
      small.textContent = note[0];
      if (note[1]) small.className = note[1];
    }
    return cell;
  }
  function activityRow(parent, item, peak) {
    const row = parent.appendChild(document.createElement('div'));
    row.className = 'activity-row';
    const app = activityCell(row, item.name, item.incident ? [item.incident, 'alert'] : null);
    app.className = 'app';
    if (peak !== null) {
      const bar = app.insertBefore(document.createElement('i'), app.childNodes[1] || null);
      bar.style.setProperty('--bar', (item.dau ? item.dau * 100 / peak : 0) + '%');
    }
    let change = null;
    if (item.dau !== null && item.previous) {
      const delta = Math.round((item.dau - item.previous) * 100 / item.previous);
      change = [(delta >= 0 ? '+' : '−') + Math.abs(delta) + '% vs last week', delta > 0 ? 'up' : delta < 0 ? 'down' : ''];
    }
    activityCell(row, count(item.dau), change);
    sparkline(row.appendChild(document.createElement('div')), item.series);
    activityCell(row, count(item.opens));
    activityCell(row, count(item.subs));
    activityCell(row, money(item.mrr, item.currency));
    activityCell(row, count(item.issues), null, item.incident ? 'alert' : '');
    return row;
  }
  function renderActivity(state, page, pageSize, syncLabel) {
    const model = activityModel(state);
    const rows = el('activity-rows');
    const total = el('activity-total');
    rows.textContent = '';
    total.textContent = '';
    const all = model.reporting;
    const pages = Math.max(1, Math.ceil(all.length / pageSize));
    const peak = Math.max.apply(null, [1].concat(all.map(function (item) { return item.dau || 0; })));
    all.slice(page * pageSize, (page + 1) * pageSize).forEach(function (item) { activityRow(rows, item, peak); });
    if (!all.length) rows.appendChild(document.createElement('p')).textContent = 'Awaiting activity data';
    total.hidden = all.length < 2;
    if (all.length > 1) {
      const add = function (key) {
        const known = all.filter(function (item) { return item[key] !== null; });
        return known.length ? known.reduce(function (n, item) { return n + item[key]; }, 0) : null;
      };
      const earning = all.filter(function (item) { return item.mrr !== null; });
      const currency = earning.length && earning.every(function (item) { return item.currency === earning[0].currency; })
        ? earning[0].currency : '';
      const days = all.map(function (item) { return item.day; });
      const aligned = days.every(function (d) { return d === days[0]; });
      const sums = {
        name: 'All reporting apps',
        dau: add('dau'),
        previous: all.every(function (item) { return item.dau === null || item.previous; }) ? add('previous') : null,
        series: all[0].series.map(function (_, i) {
          const known = all.filter(function (item) { return isFinite(item.series[i]); });
          return aligned && known.length === all.filter(function (item) { return item.series.some(isFinite); }).length && known.length
            ? known.reduce(function (n, item) { return n + item.series[i]; }, 0) : NaN;
        }),
        opens: add('opens'),
        subs: add('subs'),
        mrr: currency ? add('mrr') : null,
        currency: currency,
        issues: add('issues'),
        incident: ''
      };
      const built = activityRow(total, sums, null);
      while (built.firstChild) total.appendChild(built.firstChild);
      total.removeChild(built);
    }
    const day = latestDay(all.map(function (item) { return [0, item.day]; }));
    text('activity-meta', [day ? 'Week ending ' + dayLabel(day) : '', syncLabel].filter(Boolean).join(' · '));
    text('activity-idle', model.idle.length
      ? 'Not reporting · ' + model.idle.map(function (item) { return item.name; }).join(' · ') : '');
    text('activity-pages', pages > 1 ? (page + 1) + ' / ' + pages : '');
  }

  document.title = settings.title;
  Array.prototype.forEach.call(dashboard.querySelectorAll('.display-title'), function (node) { node.textContent = settings.title; });
  Array.prototype.forEach.call(dashboard.querySelectorAll('.studio-name'), function (node) { node.textContent = studio.name; });
  text('display-title', settings.title);
  text('studio-name', studio.name);
  const labels = settings.labels || {};
  text('primary-mrr-label', studio.label + ' MRR');
  text('mrr-trend-label', studio.label + ' MRR · 28 DAYS');
  text('activity-issues-label', labels.openIssues || 'Open issues');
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
  window.studioOverview = { render: render, visible: visible, renderActivity: renderActivity, activityPages: activityPages, tick: tick };
}());
