import { escapeAttr, escapeHtml } from '../seo.js';
import { mascot } from '../templates/components.js';

/** Unlisted prototype. Not in the nav, sitemap, or public hreflang cluster. */
export default {
  noindex: true,
  scripts: [{ src: 'js/ib-weekly-event.js', module: true }],
  title: (t) => t.pages['ib-weekly-cash-event'].title,
  render(ctx) {
    const p = ctx.t.pages['ib-weekly-cash-event'];
    const c = p.countdown;
    const cfg = {
      lang: ctx.lang,
      dataUrl: '/data/ib-weekly-event/current.json',
      weekOf: p.weekOf,
      status: p.status,
      countdown: {
        opens: c.opens,
        closes: c.closes,
        closed: c.closed,
        closeAt: c.closeAt,
        unavailable: c.unavailable,
      },
      poolOf: p.pool.of,
      milestoneAt: p.milestones.at,
      milestoneReached: p.milestones.reached,
      milestonesEmpty: p.milestones.empty,
      boardEmpty: p.board.empty,
      none: p.board.none,
      noneLabel: p.board.noneLabel,
      scoreFallback: p.board.scoreFallback,
    };
    const cfgJson = JSON.stringify(cfg).replace(/</g, '\\u003c');
    const clockUnit = (key, label) =>
      `<span class="ib-clock__unit"><b data-${key} dir="ltr">—</b><small>${escapeHtml(label)}</small></span>`;

    return `
    <div data-ib-root aria-busy="true">
      <p class="ib-sample" data-sample role="status" hidden>${escapeHtml(p.sample)}</p>
      <p class="ib-notice" data-delayed role="status" hidden>${escapeHtml(p.delayed)}</p>
      <p class="ib-notice ib-notice--error" data-error role="alert" hidden>${escapeHtml(p.error)}</p>
      <p class="ib-notice ib-notice--error" data-error-keep role="status" hidden>${escapeHtml(p.errorKeep)}</p>
      <p class="ib-notice" data-provisional role="status" hidden>${escapeHtml(p.provisional)}</p>

      <section class="page-hero">
        <div class="container page-hero__inner">
          <div>
            <p class="eyebrow">${escapeHtml(ctx.t.meta.siteName)}</p>
            <h1>${escapeHtml(p.title)}</h1>
            <p class="lead">${escapeHtml(p.lead)}</p>
            <div class="ib-hero__meta">
              <span class="ib-chip" data-week>—</span>
              <span class="ib-chip ib-status" data-status>—</span>
            </div>
            <p class="ib-updated">${escapeHtml(p.updated)} <time data-updated dir="ltr">—</time> <span>${escapeHtml(p.zone)}</span></p>
          </div>
          ${mascot(ctx, { cls: 'page-hero__mascot', alt: ctx.t.hero.mascotAlt, width: 150, lazy: false, sizes: '(max-width: 600px) 84px, 120px' })}
        </div>
      </section>

      <section class="section section--tight" aria-labelledby="ib-clock-title">
        <div class="container ib-stats">
          <article class="card ib-card">
            <h2 id="ib-clock-title">${escapeHtml(c.title)}</h2>
            <p class="ib-count__label" data-countdown-label>${escapeHtml(p.loading)}</p>
            <div class="ib-clock" data-countdown-grid>
              ${clockUnit('dd', c.days)}
              ${clockUnit('hh', c.hours)}
              ${clockUnit('mm', c.minutes)}
              ${clockUnit('ss', c.seconds)}
            </div>
            <p class="ib-count__closed" data-countdown-closed hidden>${escapeHtml(c.closed)}</p>
            <p class="footnote" data-close-at></p>
          </article>
          <article class="card ib-card">
            <h2>${escapeHtml(p.pool.title)}</h2>
            <p class="ib-pool__value" data-pool-value dir="ltr">—</p>
            <div class="ib-pool__track" data-pool-bar role="progressbar" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-label="${escapeAttr(p.pool.bar)}">
              <span class="ib-pool__fill" data-pool-fill></span>
            </div>
            <p class="footnote">${escapeHtml(p.pool.note)}</p>
          </article>
        </div>
      </section>

      <section class="section section--alt section--tight" aria-labelledby="ib-miles-title">
        <div class="container">
          <header class="section-head">
            <h2 class="section-title" id="ib-miles-title">${escapeHtml(p.milestones.title)}</h2>
            <p class="section-sub">${escapeHtml(p.milestones.sub)}</p>
          </header>
          <ol class="ib-steps" data-milestones>
            <li class="ib-step ib-step--empty">${escapeHtml(p.loading)}</li>
          </ol>
        </div>
      </section>

      <section class="section section--tight" aria-labelledby="ib-board-title">
        <div class="container">
          <header class="section-head">
            <h2 class="section-title" id="ib-board-title">${escapeHtml(p.board.title)}</h2>
            <p class="section-sub">${escapeHtml(p.board.sub)}</p>
          </header>
          <div class="table-wrap" tabindex="0" role="region" aria-label="${escapeAttr(p.board.title)}">
            <table class="data-table ib-board">
              <thead>
                <tr>
                  <th scope="col">${escapeHtml(p.board.rank)}</th>
                  <th scope="col">${escapeHtml(p.board.partner)}</th>
                  <th scope="col">${escapeHtml(p.board.country)}</th>
                  <th scope="col" data-score-head>${escapeHtml(p.board.scoreFallback)}</th>
                  <th scope="col">${escapeHtml(p.board.milestone)}</th>
                </tr>
              </thead>
              <tbody data-board>
                <tr><td colspan="5">${escapeHtml(p.loading)}</td></tr>
              </tbody>
            </table>
          </div>
          <p class="footnote">${escapeHtml(p.refresh)}</p>
        </div>
      </section>

      <section class="section section--alt section--tight" aria-labelledby="ib-how-title">
        <div class="container ib-notes">
          <span class="tag">${escapeHtml(p.how.tag)}</span>
          <h2 id="ib-how-title">${escapeHtml(p.how.title)}</h2>
          <p>${escapeHtml(p.how.body)}</p>
          <p class="risk">${escapeHtml(ctx.t.footer.risk)}</p>
        </div>
      </section>
      <noscript><p class="ib-notice ib-notice--error">${escapeHtml(p.noscript)}</p></noscript>
    </div>
    <script type="application/json" id="ib-weekly-config">${cfgJson}</script>`;
  },
};
