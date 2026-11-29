import { pageHero, button, icon, leadForm, sectionHead } from '../templates/components.js';
import { renderWinners } from '../winners/render.js';

/**
 * Public Partners page = interim office and event support (published amounts only)
 * + the partner brochure (flipbook, no MIB reward amounts)
 * + a pointer to the login-only Partner Area for the confidential reward levels.
 */

const EVENT_ICONS = ['user', 'users', 'crowd'];
const OFFICE_SHARES = ['30%', '50%', '70%'];

function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
}

function money(value) {
  return `<bdi dir="ltr">${value}</bdi>`;
}

function supportSection(ctx) {
  const s = ctx.t.pages.partners.support;
  const email = ctx.config.contact.partners;
  const body = fill(s.body, {
    officeMax: money(s.officeMax),
    eventMax: money(s.eventMax),
  });
  const contact = fill(s.contact, {
    email: `<a href="mailto:${email}">${email}</a>`,
  });

  return `
    <section class="section support-offer" id="ib-support" aria-labelledby="ib-support-title">
      <div class="container">
        ${sectionHead({ eyebrow: s.eyebrow, title: s.title, sub: s.lead, id: 'ib-support-title' })}
        <p class="support-offer__badge"><span class="tag">${s.badge}</span></p>
        <p class="body-text support-offer__body">${body}</p>

        <div class="support-stats">
          <article class="card support-stat">
            <span class="icon-badge">${icon('building')}</span>
            <p class="support-stat__kicker">${s.upTo}</p>
            <p class="support-stat__value"><bdi dir="ltr">${s.officeMax}</bdi><span class="support-stat__unit">${s.officeUnit}</span></p>
            <h3>${s.officeLabel}</h3>
          </article>
          <article class="card support-stat">
            <span class="icon-badge">${icon('calendar')}</span>
            <p class="support-stat__kicker">${s.upTo}</p>
            <p class="support-stat__value" dir="ltr">${s.eventMax}</p>
            <h3>${s.eventLabel}</h3>
          </article>
        </div>

        <h3 class="support-offer__h" id="office-support-title">${s.officeTitle}</h3>
        <p class="body-text">${s.officeLead}</p>
        <ol class="tier-bars" aria-labelledby="office-support-title">
          ${s.levels
            .map(
              (level, i) => `
            <li class="tier">
              <span class="tier__name">${level.name}</span>
              <span class="tier__track" aria-hidden="true"><span class="tier__fill" style="--share:${OFFICE_SHARES[i]}"></span></span>
              <span class="tier__pct" dir="ltr">${level.pct}</span>
              <span class="tier__cap"><bdi dir="ltr">${level.cap}</bdi> <span class="tier__period">${level.period}</span></span>
            </li>`,
            )
            .join('')}
        </ol>

        <h3 class="support-offer__h" id="event-support-title">${s.eventTitle}</h3>
        <p class="body-text">${s.eventLead}</p>
        <ol class="event-tiers" aria-labelledby="event-support-title">
          ${s.events
            .map(
              (event, i) => `
            <li class="card event-tier">
              <span class="icon-badge">${icon(EVENT_ICONS[i])}</span>
              <p class="event-tier__amount" dir="ltr">${event.amount}</p>
              <p class="event-tier__guests"><bdi dir="ltr">${event.range}</bdi> ${event.guests}</p>
            </li>`,
            )
            .join('')}
        </ol>

        <h3 class="support-offer__h" id="event-steps-title">${s.howTitle}</h3>
        <ol class="steps" aria-labelledby="event-steps-title">
          ${s.steps.map((step) => `<li class="card step"><h3 dir="auto">${step.title}</h3><p>${step.body}</p></li>`).join('')}
        </ol>

        <h3 class="support-offer__h" id="office-eligibility-title">${s.eligTitle}</h3>
        <ul class="check-list" aria-labelledby="office-eligibility-title">
          ${s.elig.map((item) => `<li>${icon('check')}<span>${item}</span></li>`).join('')}
        </ul>
        <p class="footnote">${s.eligNote}</p>

        <div class="card support-close">
          <p class="support-offer__badge"><span class="tag">${s.badge}</span></p>
          <p>${s.notAuto}</p>
          <p>${contact}</p>
        </div>

        <aside class="support-risk" id="partner-risk" role="note">
          <p>${s.risk}</p>
        </aside>
      </div>
    </section>`;
}

export default {
  title: (t) => t.pages.partners.title,
  render(ctx) {
    const p = ctx.t.pages.partners;
    const src = `../${ctx.config.brochures[ctx.lang] || ctx.config.brochures.en}`;
    return `
    ${pageHero(p, ctx)}

    ${renderWinners(ctx)}

    ${supportSection(ctx)}

    <section class="section section--alt">
      <div class="container">
        <div class="brochure-bar">
          <p class="footnote">${p.hint}</p>
          ${button(p.open, src, 'outline', { arrow: true, external: true })}
        </div>
        <div class="brochure-frame">
          <iframe src="${src}" title="${p.title}" loading="lazy" allowfullscreen></iframe>
        </div>
        <div class="partner-terms" id="partner-terms">
          <p class="footnote center">${p.legal}</p>
          <p class="footnote center">${fill(p.publicNotice, { email: `<a href="mailto:${ctx.config.contact.partners}">${ctx.config.contact.partners}</a>` })}</p>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container narrow">
        <article class="card locked-card">
          <span class="icon-badge icon-badge--lg">${icon('shield')}</span>
          <div>
            <h2>${p.lockedTitle}</h2>
            <p>${p.lockedBody}</p>
            <div class="btn-row">
              ${button(p.loginCta, ctx.href('partner-area'), 'primary', { arrow: true })}
              ${button(p.requestCta, '#partner-form', 'outline')}
            </div>
          </div>
        </article>
      </div>
    </section>

    ${leadForm(ctx)}`;
  },
};
