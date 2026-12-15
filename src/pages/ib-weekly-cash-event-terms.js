import { escapeHtml } from '../seo.js';
import { eventLogo } from '../ib-weekly-event/brand.js';
import { ghTable } from '../ib-weekly-event/clocks.js';
import { formatMoney, formatRange } from '../../public/assets/js/ib-weekly-event-logic.js';

function schedule(ctx) {
  const weeks = ctx.eventData?.weeks || [];
  const total = weeks.length;
  const p = ctx.t.pages['ib-weekly-cash-event'];
  return weeks
    .map((week) => {
      const label = String(p.weekOf).replace('{n}', week.number).replace('{total}', total);
      const pick = (id) => (week.buckets || []).find((item) => item.id === id);
      const money = (value) => `<bdi dir="ltr">${escapeHtml(formatMoney(value))}</bdi>`;
      const funds = String(p.cycleFunds || '')
        .split(/(\{gh\}|\{reserve\})/g)
        .map((part) => {
          if (part === '{gh}') return money(pick('golden_hour')?.total);
          if (part === '{reserve}') return money(pick('reserve')?.total);
          return escapeHtml(part);
        })
        .join('');
      return `<li><strong>${escapeHtml(label)}</strong> <span dir="ltr">${escapeHtml(formatRange(week.start, week.end, ctx.lang))}</span> <span>${funds}</span></li>`;
    })
    .join('');
}

function section(block, showAmounts, markets) {
  if (block.amounts && !showAmounts) return '';
  const golden = /golden hour|الساعة الذهبية|ساعت طلایی/i.test(block.title);
  const clockLine = golden ? ghTable(markets) : '';
  const paragraphs = (block.paragraphs || []).map((text) => `<p>${escapeHtml(text)}</p>`).join('');
  const bullets = block.bullets?.length
    ? `<ul class="note-list">${block.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
    : '';
  return `<section class="ib-terms__section"><h2>${escapeHtml(block.title)}</h2>${clockLine}${paragraphs}${bullets}</section>`;
}

/** Public terms. Amounts render only when showRewardAmountsPublic is true. */
export default {
  scripts: [{ src: 'js/ib-weekly-event.js', module: true }],
  title: (t) => t.pages['ib-weekly-cash-event-terms'].title,
  render(ctx) {
    const p = ctx.t.pages['ib-weekly-cash-event-terms'];
    const show = ctx.config.showRewardAmountsPublic === true;
    const review = p.reviewNote ? `<p class="ib-notice" role="note">${escapeHtml(p.reviewNote)}</p>` : '';
    const hidden = show ? '' : `<p class="card">${escapeHtml(p.amountsHidden)}</p>`;
    return `
    ${review}
    <section class="page-hero">
      <div class="container">
        ${eventLogo(ctx)}
        <p class="eyebrow">${escapeHtml(ctx.t.meta.siteName)}</p>
        <h1>${escapeHtml(p.title)}</h1>
        <p class="lead">${escapeHtml(p.lead)}</p>
        <p><a class="btn btn-outline" href="${ctx.eventHref}">${escapeHtml(p.back)}</a></p>
      </div>
    </section>
    <section class="section section--tight">
      <div class="container ib-terms">
        <h2>${escapeHtml(p.scheduleTitle)}</h2>
        <ol class="ib-schedule">${schedule(ctx)}</ol>
        <p class="footnote">${escapeHtml(p.scheduleNote)}</p>
        ${hidden}
        ${(p.sections || []).map((block) => section(block, show, ctx.t.pages['ib-weekly-cash-event'].ghMarkets)).join('')}
        <p class="risk">${escapeHtml(p.risk)}</p>
        <p><strong>${escapeHtml(p.perTc)}</strong></p>
      </div>
    </section>`;
  },
};
