/**
 * Renders /data/ib-weekly-event/current.json into the weekly cash-event board.
 * Reloads every 5 minutes. Numbers are text nodes; only flag artwork is ours.
 */
import {
  REFRESH_MS,
  applyTemplate,
  countdownTarget,
  formatDubai,
  formatMoney,
  formatScore,
  isStale,
  localeText,
  markedAt,
  milestoneLabel,
  orderedMilestones,
  orderedRows,
  phase,
  poolRemainingRatio,
  publicAlias,
  splitDuration,
  thresholdShare,
} from './ib-weekly-event-logic.js';

const FLAGS = {
  EG: stripes(['#ce1126', '#fff', '#000']),
  SA: '<rect width="24" height="16" fill="#006c35"/>',
  AE: `${stripes(['#00732f', '#fff', '#000'])}<rect width="6" height="16" fill="#ff0000"/>`,
  IQ: stripes(['#ce1126', '#fff', '#000']),
  JO: `${stripes(['#000', '#fff', '#007a3d'])}<polygon points="0,0 9,8 0,16" fill="#ce1126"/>`,
  KW: `${stripes(['#007a3d', '#fff', '#ce1126'])}<polygon points="0,0 7,5 7,11 0,16" fill="#000"/>`,
  QA: '<rect width="9" height="16" fill="#fff"/><rect x="9" width="15" height="16" fill="#8d1b3d"/>',
  BH: '<rect width="9" height="16" fill="#fff"/><rect x="9" width="15" height="16" fill="#ce1126"/>',
  OM: `${stripes(['#fff', '#db161b', '#008000'])}<rect width="6" height="16" fill="#db161b"/>`,
  LB: stripes(['#ee161f', '#fff', '#ee161f']),
};

function stripes(colors) {
  const height = 16 / colors.length;
  return colors
    .map((color, index) => `<rect x="0" y="${(index * height).toFixed(2)}" width="24" height="${height.toFixed(2)}" fill="${color}"/>`)
    .join('');
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function show(node, on) {
  if (!node) return;
  node.hidden = !on;
}

function flagIcon(code) {
  if (!/^[A-Z]{2}$/.test(code) || !FLAGS[code]) return null;
  const wrap = document.createElement('span');
  wrap.innerHTML = `<svg class="winner-flag" viewBox="0 0 24 16" width="24" height="16" aria-hidden="true" focusable="false">${FLAGS[code]}</svg>`;
  return wrap.firstElementChild;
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
    root.setAttribute('aria-busy', 'false');
    return;
  }

  const nodes = {
    sample: root.querySelector('[data-sample]'),
    delayed: root.querySelector('[data-delayed]'),
    error: root.querySelector('[data-error]'),
    errorKeep: root.querySelector('[data-error-keep]'),
    provisional: root.querySelector('[data-provisional]'),
    week: root.querySelector('[data-week]'),
    status: root.querySelector('[data-status]'),
    updated: root.querySelector('[data-updated]'),
    countLabel: root.querySelector('[data-countdown-label]'),
    clock: root.querySelector('[data-countdown-grid]'),
    closed: root.querySelector('[data-countdown-closed]'),
    closeAt: root.querySelector('[data-close-at]'),
    days: root.querySelector('[data-dd]'),
    hours: root.querySelector('[data-hh]'),
    minutes: root.querySelector('[data-mm]'),
    seconds: root.querySelector('[data-ss]'),
    pool: root.querySelector('[data-pool-value]'),
    poolBar: root.querySelector('[data-pool-bar]'),
    poolFill: root.querySelector('[data-pool-fill]'),
    milestones: root.querySelector('[data-milestones]'),
    scoreHead: root.querySelector('[data-score-head]'),
    board: root.querySelector('[data-board]'),
  };
  const state = { data: null, failed: false };

  function paintBanners(now) {
    const data = state.data;
    show(nodes.error, state.failed && !data);
    show(nodes.errorKeep, state.failed && !!data);
    show(nodes.sample, !!data && data.is_sample === true);
    show(nodes.provisional, !!data && data.provisional === true);
    show(nodes.delayed, !!data && isStale(data.updated_at, now));
  }

  function paintPhase(data, now) {
    const name = phase(data, now);
    if (nodes.status) {
      nodes.status.className = `ib-chip ib-status ib-status--${name}`;
      nodes.status.textContent = cfg.status?.[name] || name;
    }
    if (nodes.week) {
      const n = Number(data.week_number);
      const total = Number(data.week_count);
      nodes.week.textContent =
        Number.isFinite(n) && Number.isFinite(total) ? applyTemplate(cfg.weekOf, { n, total }) : '—';
    }
    if (nodes.updated) {
      const formatted = formatDubai(data.updated_at, cfg.lang);
      nodes.updated.textContent = formatted || '—';
      if (formatted && data.updated_at) nodes.updated.setAttribute('datetime', data.updated_at);
      else nodes.updated.removeAttribute('datetime');
    }
    const target = countdownTarget(data, name);
    const ticking = target != null && name !== 'closed';
    show(nodes.clock, ticking);
    show(nodes.closed, name === 'closed');
    if (nodes.countLabel) {
      if (name === 'closed') nodes.countLabel.textContent = cfg.countdown?.closed || '';
      else if (!ticking) nodes.countLabel.textContent = cfg.countdown?.unavailable || '';
      else nodes.countLabel.textContent = name === 'upcoming' ? cfg.countdown?.opens || '' : cfg.countdown?.closes || '';
    }
    if (ticking) {
      const parts = splitDuration(target - now.getTime());
      if (nodes.days) nodes.days.textContent = String(parts.days);
      if (nodes.hours) nodes.hours.textContent = String(parts.hours).padStart(2, '0');
      if (nodes.minutes) nodes.minutes.textContent = String(parts.minutes).padStart(2, '0');
      if (nodes.seconds) nodes.seconds.textContent = String(parts.seconds).padStart(2, '0');
    }
    if (nodes.closeAt) {
      const when = formatDubai(data.week_end, cfg.lang);
      nodes.closeAt.textContent = when ? applyTemplate(cfg.countdown?.closeAt, { time: when }) : '';
    }
  }

  function paintPool(data) {
    if (!nodes.pool) return;
    const text = applyTemplate(cfg.poolOf, {
      remaining: formatMoney(data.pool_remaining, data.currency),
      total: formatMoney(data.pool_total, data.currency),
    });
    nodes.pool.textContent = text;
    const ratio = poolRemainingRatio(data.pool_remaining, data.pool_total);
    if (nodes.poolFill) nodes.poolFill.style.width = `${Math.round(ratio * 1000) / 10}%`;
    if (nodes.poolBar) {
      const remaining = Number(data.pool_remaining);
      const total = Number(data.pool_total);
      nodes.poolBar.setAttribute('aria-valuenow', String(Number.isFinite(remaining) ? remaining : 0));
      nodes.poolBar.setAttribute('aria-valuemax', String(Number.isFinite(total) && total > 0 ? total : 0));
      nodes.poolBar.setAttribute('aria-valuetext', text);
    }
  }

  function paintMilestones(data) {
    const list = nodes.milestones;
    if (!list) return;
    list.replaceChildren();
    const milestones = orderedMilestones(data.milestones);
    if (!milestones.length) {
      list.append(el('li', 'ib-step ib-step--empty', cfg.milestonesEmpty || '—'));
      return;
    }
    const max = Math.max(...milestones.map((item) => Number(item.threshold) || 0), 0);
    const unit = localeText(data.score?.unit, cfg.lang);
    for (const item of milestones) {
      const li = el('li', 'ib-step');
      const top = el('div', 'ib-step__top');
      top.append(el('span', 'ib-step__index', ''));
      top.append(el('span', 'ib-step__label', localeText(item.label, cfg.lang) || '—'));
      const threshold = el('span', 'ib-step__threshold');
      threshold.dir = 'ltr';
      threshold.textContent = applyTemplate(cfg.milestoneAt, {
        score: formatScore(item.threshold, ''),
        unit,
      }).trim();
      top.append(threshold);
      const track = el('div', 'ib-step__track');
      const fill = el('span', 'ib-step__fill');
      fill.style.width = `${Math.round(thresholdShare(item.threshold, max) * 1000) / 10}%`;
      track.append(fill);
      const count = markedAt(data.leaderboard, item.id);
      li.append(top, track, el('p', 'ib-step__count', applyTemplate(cfg.milestoneReached, { count })));
      list.append(li);
    }
  }

  function paintBoard(data) {
    const body = nodes.board;
    if (!body) return;
    if (nodes.scoreHead) {
      nodes.scoreHead.textContent = localeText(data.score?.label, cfg.lang) || cfg.scoreFallback || 'Score';
    }
    body.replaceChildren();
    const unit = localeText(data.score?.unit, cfg.lang);
    const rows = orderedRows(data.leaderboard).filter((row) => publicAlias(row?.alias));
    if (!rows.length) {
      const tr = document.createElement('tr');
      const td = el('td', '', cfg.boardEmpty || '—');
      td.colSpan = 5;
      tr.append(td);
      body.append(tr);
      return;
    }
    for (const row of rows) {
      const tr = document.createElement('tr');
      const rank = el('td', 'ib-num');
      rank.dir = 'ltr';
      rank.textContent = Number.isFinite(Number(row.rank)) ? String(row.rank) : '—';
      const partner = el('td', 'ib-alias', publicAlias(row.alias));
      const country = el('td', 'ib-country');
      const code = typeof row.country === 'string' ? row.country : '';
      if (/^[A-Z]{2}$/.test(code)) {
        const icon = flagIcon(code);
        if (icon) country.append(icon);
        country.append(el('span', 'sr-only', code));
        if (!icon) {
          const letters = el('span', 'ib-country__code', code);
          letters.dir = 'ltr';
          country.append(letters);
        }
      } else {
        country.textContent = '—';
      }
      const score = el('td', 'ib-num');
      score.dir = 'ltr';
      score.textContent = formatScore(row.score, unit);
      const milestone = document.createElement('td');
      const label = milestoneLabel(data.milestones, row.milestone_id, cfg.lang);
      if (label) milestone.textContent = label;
      else {
        milestone.append(el('span', '', cfg.none || '—'), el('span', 'sr-only', cfg.noneLabel || ''));
      }
      tr.append(rank, partner, country, score, milestone);
      body.append(tr);
    }
  }

  function paint(now) {
    paintBanners(now);
    if (!state.data) {
      if (state.failed) {
        if (nodes.milestones) nodes.milestones.replaceChildren();
        if (nodes.board) nodes.board.replaceChildren();
      }
      return;
    }
    paintPhase(state.data, now);
    paintPool(state.data);
    paintMilestones(state.data);
    paintBoard(state.data);
  }

  async function load() {
    const url = new URL(cfg.dataUrl, location.origin);
    url.searchParams.set('t', String(Date.now()));
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      if (!data || typeof data !== 'object') throw new Error('shape');
      state.data = data;
      state.failed = false;
    } catch {
      state.failed = true;
    }
    paint(new Date());
    root.setAttribute('aria-busy', 'false');
  }

  load();
  setInterval(load, REFRESH_MS);
  setInterval(() => {
    if (state.data) paintPhase(state.data, new Date());
    paintBanners(new Date());
  }, 1000);
}

boot();
