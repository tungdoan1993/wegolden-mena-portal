/**
 * Fills the public event page from /data/ib-weekly-event/current.json.
 * Aggregates and IB aliases only. No client names and no Net figures.
 */
import {
  REFRESH_MS,
  applyTemplate,
  findWeek,
  formatMoney,
  formatWhen,
  goldenHour,
  isStale,
  poolRemaining,
  publicWinner,
  share,
  splitDuration,
} from './ib-weekly-event-logic.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

/** Money amounts and aliases stay one unit inside an RTL sentence. */
const LTR_SLOTS = new Set(['remaining', 'total', 'amount', 'alias', 'gh', 'reserve']);

function fill(node, template, vars) {
  node.replaceChildren();
  for (const chunk of String(template ?? '').split(/(\{\w+\})/g)) {
    const slot = chunk.match(/^\{(\w+)\}$/);
    if (!slot) {
      if (chunk) node.append(chunk);
      continue;
    }
    const value = vars[slot[1]] == null ? '' : String(vars[slot[1]]);
    if (!value) continue;
    if (!LTR_SLOTS.has(slot[1])) {
      node.append(value);
      continue;
    }
    const isolate = document.createElement('bdi');
    isolate.dir = 'ltr';
    isolate.textContent = value;
    node.append(isolate);
  }
}

function show(node, on) {
  if (node) node.hidden = !on;
}

function boot() {
  const root = document.querySelector('[data-ib-root]');
  const cfgNode = document.getElementById('ib-weekly-config');
  if (!root || !cfgNode) return;
  let cfg;
  try {
    cfg = JSON.parse(cfgNode.textContent);
  } catch {
    show(root.querySelector('[data-error]'), true);
    return;
  }

  const nodes = {
    sample: root.querySelector('[data-sample]'),
    delayed: root.querySelector('[data-delayed]'),
    error: root.querySelector('[data-error]'),
    week: root.querySelector('[data-week]'),
    schedule: root.querySelector('[data-schedule]'),
    liquid: root.querySelector('[data-liquid]'),
    meter: root.querySelector('[data-meter]'),
    remaining: root.querySelector('[data-remaining]'),
    of: root.querySelector('[data-of]'),
    buckets: root.querySelector('[data-buckets]'),
    ghLabel: root.querySelector('[data-gh-label]'),
    ghClock: root.querySelector('[data-gh-clock]'),
    ghDubai: root.querySelector('[data-gh-dubai]'),
    ghLocal: root.querySelector('[data-gh-local]'),
    ghTehran: root.querySelector('[data-gh-tehran]'),
    weekLabel: root.querySelector('[data-week-label]'),
    weekClock: root.querySelector('[data-week-clock]'),
    weekDubai: root.querySelector('[data-week-dubai]'),
    weekLocal: root.querySelector('[data-week-local]'),
    weekTehran: root.querySelector('[data-week-tehran]'),
    winners: root.querySelector('[data-winners]'),
    updated: root.querySelector('[data-updated]'),
    dd: root.querySelector('[data-dd]'),
    hh: root.querySelector('[data-hh]'),
    mm: root.querySelector('[data-mm]'),
    ss: root.querySelector('[data-ss]'),
    gdd: root.querySelector('[data-gdd]'),
    ghh: root.querySelector('[data-ghh]'),
    gmm: root.querySelector('[data-gmm]'),
    gss: root.querySelector('[data-gss]'),
  };
  const state = { data: null };

  function setClock(prefix, target, now) {
    const parts = splitDuration(target == null ? 0 : target - now.getTime());
    const map = { dd: parts.days, hh: parts.hours, mm: parts.minutes, ss: parts.seconds };
    for (const [key, value] of Object.entries(map)) {
      const node = nodes[prefix + key] || nodes[key];
      const slot = prefix ? nodes[prefix + key] : nodes[key];
      if (!slot) continue;
      slot.textContent = key === 'dd' ? String(value) : String(value).padStart(2, '0');
    }
    return map;
  }

  const dateLocale = { en: 'en-GB', ar: 'ar', fa: 'fa-IR' };

  function localDigits(value, lang) {
    return new Intl.NumberFormat('en-US', {
      maximumFractionDigits: 0,
      numberingSystem: lang === 'fa' ? 'arabext' : 'latn',
    }).format(Number(value));
  }

  function dubaiPart(value, lang, options) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(dateLocale[lang] || 'en-GB', {
      ...options,
      timeZone: 'Asia/Dubai',
      numberingSystem: lang === 'fa' ? 'arabext' : 'latn',
    })
      .format(date)
      .replace(/[,،]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function paintSchedule(data) {
    if (!nodes.schedule) return;
    nodes.schedule.replaceChildren();
    for (const week of data.weeks || []) {
      const li = el('li', 'ib-week');
      const dates = el('span', 'ib-week__dates');
      const startDate = el('bdi');
      startDate.textContent = dubaiPart(week.start, cfg.lang, { weekday: 'short', day: 'numeric', month: 'short' });
      const endDate = el('bdi');
      endDate.textContent = dubaiPart(week.end, cfg.lang, { weekday: 'short', day: 'numeric', month: 'short' });
      dates.append(startDate, ' – ', endDate);
      const times = el('span', 'ib-week__times');
      const clocks = el('bdi');
      clocks.dir = 'ltr';
      clocks.textContent = `${dubaiPart(week.start, cfg.lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} – ${dubaiPart(week.end, cfg.lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`;
      times.append(clocks);
      if (cfg.dubaiTime) times.append(document.createTextNode(` ${cfg.dubaiTime}`));
      li.append(
        el('span', 'ib-week__n', applyTemplate(cfg.weekOf, {
          n: localDigits(week.number, cfg.lang),
          total: localDigits((data.weeks || []).length, cfg.lang),
        })),
        dates,
        times,
      );
      const buckets = week.buckets || [];
      const gh = buckets.find((item) => item.id === 'golden_hour');
      const reserve = buckets.find((item) => item.id === 'reserve');
      if (gh && reserve && cfg.cycleFunds) {
        const line = el('span', 'ib-week__funds');
        fill(line, cfg.cycleFunds, { gh: formatMoney(gh.total, cfg.lang), reserve: formatMoney(reserve.total, cfg.lang) });
        li.append(line);
      }
      nodes.schedule.append(li);
    }
  }

  function paintFund(data) {
    const total = Number(data.pool_total);
    const left = poolRemaining(data.buckets);
    const ratio = share(left, total);
    const text = formatMoney(left, cfg.lang);
    if (nodes.liquid) {
      nodes.liquid.style.width = `${Math.round(ratio * 1000) / 10}%`;
      nodes.liquid.style.height = '100%';
    }
    if (nodes.meter) {
      nodes.meter.setAttribute('aria-valuenow', String(Number.isFinite(left) ? left : 0));
      nodes.meter.setAttribute('aria-valuemax', String(Number.isFinite(total) ? total : 0));
      nodes.meter.setAttribute('aria-valuetext', text);
    }
    if (nodes.of) fill(nodes.of, cfg.ofTotal, { remaining: text, total: formatMoney(total, cfg.lang) });
    if (nodes.remaining) nodes.remaining.textContent = text;
    if (!nodes.buckets) return;
    nodes.buckets.replaceChildren();
    for (const bucket of data.buckets || []) {
      const card = el('article', 'ib-bucket');
      const name = cfg.buckets?.[bucket.id] || bucket.id;
      card.append(el('h3', 'ib-bucket__name', name));
      const value = el('p', 'ib-bucket__value');
      fill(value, cfg.bucketOf, {
        remaining: formatMoney(bucket.remaining, cfg.lang),
        total: formatMoney(bucket.total, cfg.lang),
      });
      const track = el('div', 'ib-bucket__track');
      const bar = el('span', 'ib-bucket__fill');
      bar.style.width = `${Math.round(share(bucket.remaining, bucket.total) * 1000) / 10}%`;
      track.append(bar);
      card.append(value, track);
      nodes.buckets.append(card);
    }
  }

  function paintWinners(data) {
    if (!nodes.winners) return;
    nodes.winners.replaceChildren();
    const source = data.is_sample === true ? [] : data.winners;
    const rows = (Array.isArray(source) ? source : []).map(publicWinner).filter(Boolean);
    if (!rows.length) {
      nodes.winners.append(el('p', 'pl-winners__empty', cfg.winnersEmpty || ''));
      return;
    }
    const byWeek = new Map();
    for (const row of rows) {
      const list = byWeek.get(row.week) || [];
      list.push(row);
      byWeek.set(row.week, list);
    }
    const total = (data.weeks || []).length || cfg.weekCount;
    for (const week of [...byWeek.keys()].sort((a, b) => b - a)) {
      const block = el('section', 'pl-winners__week');
      block.append(el('h3', 'pl-winners__label', applyTemplate(cfg.weekOf, {
        n: localDigits(week, cfg.lang),
        total: localDigits(total, cfg.lang),
      })));
      for (const row of byWeek.get(week)) {
        const line = el('div', 'pl-winners__row');
        const name = el('span', 'pl-winners__name');
        const nameText = el('bdi');
        nameText.textContent = row.name_masked;
        name.append(nameText);
        const amount = el('span', 'pl-winners__amount');
        const amountText = el('bdi');
        amountText.dir = 'ltr';
        amountText.textContent = formatMoney(row.amount, cfg.lang);
        amount.append(amountText);
        const meta = el('span', 'pl-winners__meta');
        const category = cfg.buckets?.[row.category] || '';
        const rank = row.rank ? applyTemplate(cfg.winnersRank, { rank: localDigits(row.rank, cfg.lang) }) : '';
        const place = cfg.countries?.[row.country] || '';
        meta.textContent = [place, category, rank].filter(Boolean).join(' · ');
        line.append(name, amount, meta);
        block.append(line);
      }
      nodes.winners.append(block);
    }
  }

  function paintClocks(data, now) {
    const found = findWeek(data.weeks, now);
    if (nodes.week && found.week) {
      nodes.week.textContent = applyTemplate(cfg.weekOf, {
        n: localDigits(found.week.number, cfg.lang),
        total: localDigits((data.weeks || []).length || cfg.weekCount, cfg.lang),
      });
    }
    const end = found.week ? Date.parse(found.week.end) : NaN;
    const weekTarget = Number.isFinite(end) ? end : null;
    if (nodes.weekLabel) {
      nodes.weekLabel.textContent =
        found.phase === 'closed' ? cfg.weekClosed : found.phase === 'upcoming' ? cfg.weekUpcoming : cfg.weekCloses;
    }
    show(nodes.weekClock, found.phase !== 'closed' && weekTarget != null);
    if (found.phase !== 'closed') setClock('', weekTarget, now);
    const gh = goldenHour(now, data.golden_hour);
    if (nodes.ghLabel) nodes.ghLabel.textContent = gh.live ? cfg.ghLive : cfg.ghOpens;
    show(nodes.ghClock, !gh.live);
    if (!gh.live) {
      const parts = splitDuration((gh.target || now.getTime()) - now.getTime());
      if (nodes.gdd) nodes.gdd.textContent = String(parts.days);
      if (nodes.ghh) nodes.ghh.textContent = String(parts.hours).padStart(2, '0');
      if (nodes.gmm) nodes.gmm.textContent = String(parts.minutes).padStart(2, '0');
      if (nodes.gss) nodes.gss.textContent = String(parts.seconds).padStart(2, '0');
    }
    const ghWhen = gh.target ? new Date(gh.target) : null;
    const weekWhen = weekTarget ? new Date(weekTarget) : null;
    const place = (node, label, when, zone) => {
      if (!node) return;
      if (!label || !when) {
        node.hidden = true;
        return;
      }
      node.hidden = false;
      node.textContent = `${label}: ${formatWhen(when, cfg.lang, zone)}`;
    };
    place(nodes.ghDubai, cfg.dubaiTime, ghWhen, 'Asia/Dubai');
    place(nodes.ghLocal, cfg.localTime, ghWhen);
    place(nodes.ghTehran, cfg.tehranTime, ghWhen, 'Asia/Tehran');
    place(nodes.weekDubai, cfg.dubaiTime, weekWhen, 'Asia/Dubai');
    place(nodes.weekLocal, cfg.localTime, weekWhen);
    place(nodes.weekTehran, cfg.tehranTime, weekWhen, 'Asia/Tehran');
    if (nodes.updated) {
      const stamp = data.generated_at || data.updated_at;
      const formatted = formatWhen(stamp, cfg.lang, 'Asia/Dubai');
      nodes.updated.textContent = formatted || '—';
      if (formatted && stamp) nodes.updated.setAttribute('datetime', stamp);
    }
  }

  function paint(now, first) {
    const data = state.data;
    if (!data) return;
    show(nodes.sample, data.is_sample === true);
    show(nodes.delayed, isStale(data.generated_at || data.updated_at, now));
    if (first) {
      paintSchedule(data);
      paintFund(data);
      paintWinners(data);
    }
    paintClocks(data, now);
  }

  async function load() {
    const url = new URL(cfg.dataUrl, location.origin);
    url.searchParams.set('t', String(Date.now()));
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      state.data = data;
      show(nodes.error, false);
      paint(new Date(), true);
    } catch {
      show(nodes.error, true);
      show(nodes.sample, true);
    }
  }

  load();
  setInterval(load, REFRESH_MS);
  setInterval(() => {
    if (state.data) paintClocks(state.data, new Date());
  }, 1000);
}

function highlightGhTables() {
  let tz = '';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    tz = '';
  }
  const lang = document.documentElement.lang;
  const fallback = lang === 'fa' ? 'Asia/Tehran' : lang === 'ar' ? 'Africa/Cairo' : 'Asia/Dubai';
  document.querySelectorAll('[data-gh-table]').forEach((table) => {
    const body = table.tBodies[0];
    if (!body) return;
    const rows = [...body.querySelectorAll('tr[data-zone]')];
    const match = rows.find((row) => row.dataset.zone === tz) || rows.find((row) => row.dataset.zone === fallback);
    if (!match) return;
    rows.forEach((row) => row.classList.remove('is-local'));
    match.classList.add('is-local');
    body.prepend(match);
  });
}

highlightGhTables();
boot();
