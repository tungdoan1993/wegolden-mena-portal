import { escapeAttr, escapeHtml } from '../seo.js';
import { pageHero, sectionHead, dataTable, noteList, button, mascot } from '../templates/components.js';
import { formatPromoText } from '../templates/promo-popup.js';
import { renderWinners } from '../winners/render.js';

/** Longer than the popup token list so amounts and leverage stay in order in Arabic and Farsi. */
const REBATE_TOKENS = ['5,000 USDT', '2,000', 'USD 30', '1:1000', '20%', '120'];

function rebateSection(ctx, p) {
  const text = (value) => formatPromoText(value, REBATE_TOKENS);
  return `
    <section class="section" id="usdt-cash-rebate">
      <div class="container">
        ${sectionHead({ title: text(p.rebateTitle), sub: text(p.rebateLead) })}
        ${noteList(p.rebatePoints.map(text))}
        ${button(text(p.rebateCta), ctx.config.links.clientArea, 'link', { arrow: true, external: true })}
      </div>
    </section>`;
}

function partitionPromos(ctx, p) {
  const copyFor = {
    goldflash: { title: p.goldTitle, lead: p.goldLead, points: p.goldPoints, termsLabel: p.genericTermsCta },
    bonus: { title: p.bonusTitle, lead: p.bonusLead, points: p.bonusPoints, termsLabel: p.bonusTermsCta, eligibility: true },
    bonus100: { title: p.bonus100Title, lead: p.bonus100Lead, points: p.bonus100Points, termsLabel: p.bonus100TermsCta, eligibility: true },
  };
  const cards = [];
  const extras = [];
  let showSwap = false;
  for (const promo of ctx.promos) {
    if (promo.id === 'freeswap') {
      showSwap = true;
      continue;
    }
    if (copyFor[promo.id]) cards.push({ id: promo.id, item: promo, ...copyFor[promo.id] });
    else extras.push(promo);
  }
  return { cards, extras, showSwap };
}

function extraPromoCards(extras) {
  if (!extras.length) return '';
  return extras
    .map(
      (item) => `
          <article class="card promo-detail__card" id="${item.id}">
            <div class="promo-card__top"><span class="tag">${item.tag}</span><span class="promo-card__value" dir="ltr">${item.value}</span></div>
            <h2>${item.title}</h2>
            <p>${item.body}</p>
          </article>`,
    )
    .join('');
}

function leagueCard(ctx) {
  const event = ctx.t.pages['ib-weekly-cash-event'];
  const art = mascot(ctx, {
    pose: 'celebrating',
    cls: 'league-card__mascot',
    decorative: true,
    width: 140,
    sizes: '120px',
  });
  const mark = `<img class="league-card__mark" src="${ctx.asset('img/logo/wegolden-mark-yellow.png')}" alt="" width="64" height="72" aria-hidden="true">`;
  return `
    <article class="league-card" id="partner-league">
      <p class="live-badge"><span class="live-dot" aria-hidden="true"></span>${ctx.t.nav.partnerLeagueLive}</p>
      <div class="league-card__art">${art}${mark}</div>
      <h3>${escapeHtml(event.title)}</h3>
      <p class="league-card__motto">${escapeHtml(event.motto)}</p>
      <p class="footnote">${escapeHtml(event.perTc)}</p>
      <p class="risk">${escapeHtml(event.risk)}</p>
      <div class="btn-row">
        <a class="btn btn-primary" href="${ctx.eventHref}">${escapeHtml(event.title)}</a>
        <a class="btn btn-outline" href="${ctx.termsHref}">${escapeHtml(event.termsCta)}</a>
      </div>
    </article>`;
}

export default {
  title: (t) => t.pages.promotions.title,
  render(ctx) {
    const p = ctx.t.pages.promotions;
    const { cards, extras, showSwap } = partitionPromos(ctx, p);
    const trader = `
          <h2 id="trader-promos" class="section-title">${escapeHtml(p.traderHeading)}</h2>
          <div class="grid grid-2 promo-detail">
            ${cards
              .map(
                (x) => `
            <article class="card promo-detail__card" id="${x.id}">
              <div class="promo-card__top"><span class="tag">${x.item.tag}</span><span class="promo-card__value" dir="ltr">${x.item.value}</span></div>
              <h3>${x.title}</h3>
              <p>${x.lead}</p>
              ${noteList(x.points)}
              ${ctx.config.promoTerms[x.id] ? button(x.termsLabel || p.termsCta, ctx.config.promoTerms[x.id], 'link', { arrow: true, external: true }) : ''}
              ${x.eligibility ? `<p class="footnote">${p.eligibility}</p>` : ''}
            </article>`,
              )
              .join('')}${extraPromoCards(extras)}
          </div>
          <p class="footnote">${ctx.t.promos.note}</p>
          ${rebateSection(ctx, p)}
          ${showSwap ? `
          <section class="section section--alt" id="freeswap">
            <div class="split">
              <div>
                ${sectionHead({ title: p.swapTitle, sub: p.swapLead })}
                ${noteList(p.swapNotes)}
                ${button(p.genericTermsCta || p.termsCta, ctx.config.promoTerms.freeswap, 'link', { arrow: true, external: true })}
              </div>
              ${dataTable(p.swapCols, p.swapRows, { highlightLast: true, label: p.swapTitle })}
            </div>
          </section>` : ''}
          <section class="section" id="savings">
            ${sectionHead({ title: p.savingsTitle, sub: p.savingsLead })}
            ${dataTable(p.savingsCols, p.savingsRows, { highlightLast: true, label: p.savingsTitle })}
            <p class="footnote">${p.savingsNote}</p>
          </section>`;
    return `
    ${pageHero(p, ctx)}

    ${renderWinners(ctx)}

    <div class="section">
      <div class="container promo-switch" data-promo-switch>
        <div class="promo-tabs" role="tablist" hidden aria-label="${escapeAttr(p.title)}">
          <button type="button" role="tab" id="tab-trader" aria-controls="panel-trader" aria-selected="true">${escapeHtml(p.traderHeading)}</button>
          <button type="button" role="tab" id="tab-ib" aria-controls="panel-ib" aria-selected="false" tabindex="-1">${escapeHtml(p.ibHeading)}<span class="live-dot" aria-hidden="true"></span></button>
        </div>
        <div class="promo-sides">
          <div class="promo-side" id="panel-trader" role="tabpanel" aria-labelledby="tab-trader">${trader}</div>
          <aside class="promo-side" id="panel-ib" role="tabpanel" aria-labelledby="tab-ib">
            <h2 id="ib-promos" class="section-title">${escapeHtml(p.ibHeading)}</h2>
            ${leagueCard(ctx)}
          </aside>
        </div>
      </div>
    </div>`;
  },
};
