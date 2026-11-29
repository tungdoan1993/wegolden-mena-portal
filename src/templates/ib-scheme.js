import { dataTable, statList, noteList, icon } from './components.js';

/**
 * Renders the detailed IB scheme (one language) to HTML.
 * Used only by tools/encrypt-ib-scheme.mjs — the output is encrypted before it reaches the repo.
 * Amounts for interim office and event terms come from private/ib-scheme.interim.js.
 * They are not stored in this file.
 */
const ltrTitle = (title) => (/^[\dA-Za-z%+\s-]+$/.test(title) ? ' dir="ltr"' : '');

function renderInterim(s) {
  const levels = s.levels
    .map(
      (level) => `
        <li class="tier">
          <span class="tier__name">${level.name}<small class="tier__band"><bdi dir="ltr">${level.band}</bdi></small></span>
          <span class="tier__track" aria-hidden="true"><span class="tier__fill" style="--share:${level.pct}"></span></span>
          <span class="tier__pct" dir="ltr">${level.pct}</span>
          <span class="tier__cap"><bdi dir="ltr">${level.cap}</bdi> <span class="tier__period">${level.period}</span></span>
        </li>`,
    )
    .join('');
  const events = s.events
    .map(
      (event) => `
        <li class="card event-tier">
          <p class="event-tier__amount" dir="ltr">${event.amount}</p>
          <p class="event-tier__guests"><bdi dir="ltr">${event.range}</bdi> ${event.guests}</p>
        </li>`,
    )
    .join('');
  const steps = s.steps
    .map((step) => `<li class="card step"><h3${ltrTitle(step.title)}>${step.title}</h3><p>${step.body}</p></li>`)
    .join('');
  return `
    <p class="support-offer__badge"><span class="tag">${s.badge}</span></p>
    <h3>${s.title}</h3>
    <p>${s.lead}</p>
    <h4 class="support-offer__h">${s.officeTitle}</h4>
    <p>${s.officeLead}</p>
    <ul class="check-list">${s.conditions.map((item) => `<li>${icon('check')}<span>${item}</span></li>`).join('')}</ul>
    <ol class="tier-bars" aria-label="${s.officeTitle}">${levels}</ol>
    <p class="footnote">${s.levelsNote}</p>
    <h4 class="support-offer__h">${s.eventTitle}</h4>
    <p>${s.eventLead}</p>
    <p>${s.eventElig}</p>
    <ol class="event-tiers" aria-label="${s.eventTitle}">${events}</ol>
    <h4 class="support-offer__h">${s.howTitle}</h4>
    <ol class="steps">${steps}</ol>
    <p class="support-offer__badge"><span class="tag">${s.badge}</span></p>`;
}

export function renderScheme(s, version) {
  const block = (inner, alt = false) => `<section class="ib-block${alt ? ' ib-block--alt' : ''}">${inner}</section>`;
  return `
  <header class="ib-head">
    <span class="tag">${s.badge}</span>
    <h2>${s.title}</h2>
    <p class="lead">${s.welcome}</p>
    <p class="footnote" dir="ltr">v${version}</p>
  </header>

  ${block(`<h3>${s.rebate.title}</h3><p>${s.rebate.lead}</p>${dataTable(s.rebate.cols, s.rebate.rows)}<p class="footnote">${s.rebate.note}</p>`)}

  ${block(`<h3>${s.share.title}</h3><p>${s.share.lead}</p>
    <p class="ib-label">${s.share.example}</p>
    <ol class="ib-flow">${s.share.steps.map((x) => `<li><b dir="ltr">${x.value}</b><span>${x.label}</span></li>`).join('')}</ol>`, true)}

  ${block(`<h3>${s.levels.title}</h3><p>${s.levels.lead}</p>${statList(s.levels.items, 'stats--stack ib-levels')}<p class="ib-example">${s.levels.example}</p>`)}

  ${block(`<h3>${s.payout.title}</h3>${noteList(s.payout.items)}`, true)}

  ${block(`<h3>${s.mib.title}</h3><p>${s.mib.lead}</p>${dataTable(s.mib.cols, s.mib.rows, { highlightLast: true })}${noteList(s.mib.rules)}
    <aside class="ib-definition">
      <h4>${s.nd.title}</h4>
      <p class="ib-formula">${s.nd.formula}</p>
      ${noteList(s.nd.items)}
      <ul class="ib-calc">${s.nd.examples.map((e) => `<li dir="ltr">${e}</li>`).join('')}</ul>
    </aside>`)}

  ${s.interim ? block(renderInterim(s.interim), true) : block(`<h3>${s.extra.title}</h3><p>${s.extra.body}</p>`, true)}

  ${block(`<h3>${s.tools.title}</h3>${noteList(s.tools.items)}`)}

  <p class="risk ib-legal">${s.legal}</p>`;
}
