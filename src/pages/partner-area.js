import { readFileSync, existsSync } from 'node:fs';
import { icon, pageHero } from '../templates/components.js';
import { escapeAttr, escapeHtml } from '../seo.js';
import { resolveLeadEndpoint } from '../../public/assets/js/lead-form.js';

const PAYLOAD = new URL('../encrypted/ib-scheme.json', import.meta.url);

/**
 * Partner Area — login-gated detailed IB scheme.
 * The content ships encrypted (src/encrypted/ib-scheme.json) and is decrypted in the browser
 * by assets/js/partner-area.js once the partner enters the correct ID and password.
 * AP identity is collected on the gate and posted to HubSpot after a successful decrypt.
 */
export default {
  title: (t) => t.pages.partnerArea.title,
  scripts: [{ src: 'js/partner-area.js', module: true }],
  noindex: true,
  render(ctx) {
    const p = ctx.t.pages.partnerArea;
    const payload = existsSync(PAYLOAD) ? readFileSync(PAYLOAD, 'utf8') : '';
    const endpoint = resolveLeadEndpoint(ctx.config);
    const partnersEmail = ctx.config.contact.partners;
    const field = (name, label, type = 'text', autocomplete = name) => {
      const dir = name === 'email' || name === 'phone' || name === 'id' || name === 'password' ? ' dir="ltr"' : '';
      return `
          <label class="field"><span>${escapeHtml(label)}</span><input name="${name}" type="${type}" required autocomplete="${autocomplete}"${dir}></label>`;
    };

    return `
    ${pageHero(p, ctx)}

    <section class="section">
      <div class="container narrow">
        <div class="partner-gate" data-partner-gate data-lang="${escapeAttr(ctx.lang)}" data-endpoint="${escapeAttr(endpoint)}">
          <div class="partner-tabs" role="tablist" aria-label="${escapeAttr(p.title)}">
            <button class="partner-tab" type="button" role="tab" id="partner-tab-login" aria-controls="partner-panel-login" aria-selected="true" tabindex="0">${escapeHtml(p.tabLogin)}</button>
            <button class="partner-tab" type="button" role="tab" id="partner-tab-request" aria-controls="partner-panel-request" aria-selected="false" tabindex="-1">${escapeHtml(p.tabRequest)}</button>
          </div>

          <div class="card login-card partner-gate-card" role="tabpanel" id="partner-panel-login" aria-labelledby="partner-tab-login">
            <form data-partner-login data-lang="${escapeAttr(ctx.lang)}" novalidate>
              <span class="icon-badge">${icon('shield')}</span>
              <h2>${escapeHtml(p.loginTitle)}</h2>
              <p class="footnote">${escapeHtml(p.loginNote)}</p>
              <div class="form-grid">
                ${field('name', p.name, 'text', 'name')}
                ${field('email', p.email, 'email', 'email')}
                ${field('phone', p.phone, 'tel', 'tel')}
                ${field('country', p.country, 'text', 'country-name')}
              </div>
              ${field('id', p.id, 'text', 'username')}
              ${field('password', p.password, 'password', 'current-password')}
              <p class="footnote partner-consent-note" data-consent-text>${escapeHtml(p.loginConsent)}</p>
              <button class="btn btn-primary btn-block" type="submit">${escapeHtml(p.submit)}</button>
              <p class="form-status" role="status" data-error="${escapeAttr(p.error)}" data-loading="${escapeAttr(p.loading)}" data-fields="${escapeAttr(p.fieldsError)}"></p>
              <p class="footnote">${escapeHtml(p.help)} <a href="mailto:${escapeAttr(partnersEmail)}">${escapeHtml(partnersEmail)}</a></p>
            </form>
          </div>

          <div class="card login-card partner-gate-card" role="tabpanel" id="partner-panel-request" aria-labelledby="partner-tab-request" hidden>
            <form data-partner-request data-lang="${escapeAttr(ctx.lang)}" novalidate>
              <span class="icon-badge">${icon('user')}</span>
              <h2>${escapeHtml(p.requestTitle)}</h2>
              <p class="footnote">${escapeHtml(p.requestNote)}</p>
              <div class="form-grid">
                ${field('name', p.name, 'text', 'name')}
                ${field('email', p.email, 'email', 'email')}
                ${field('phone', p.phone, 'tel', 'tel')}
                ${field('country', p.country, 'text', 'country-name')}
              </div>
              <label class="field">
                <span>${escapeHtml(p.profile)}</span>
                <select name="profile" required>
                  <option value="">${escapeHtml(p.profilePlaceholder)}</option>
                  ${p.profileOptions.map((option) => `<option value="${escapeAttr(option)}">${escapeHtml(option)}</option>`).join('')}
                </select>
              </label>
              <label class="field">
                <span>${escapeHtml(p.notes)}</span>
                <textarea name="notes" rows="3"></textarea>
              </label>
              <label class="check"><input type="checkbox" name="consent" required> <span data-consent-text>${escapeHtml(p.consent)}</span></label>
              <button class="btn btn-primary btn-block" type="submit">${escapeHtml(p.requestSubmit)}</button>
              <p class="form-status" role="status" data-success="${escapeAttr(p.requestSuccess)}" data-error="${escapeAttr(p.requestError)}" data-loading="${escapeAttr(p.requestLoading)}" data-fields="${escapeAttr(p.fieldsError)}"></p>
              <p class="footnote">${escapeHtml(p.requestHelp)} <a href="mailto:${escapeAttr(partnersEmail)}">${escapeHtml(partnersEmail)}</a></p>
            </form>
          </div>
        </div>

        <div class="partner-content" data-partner-content hidden>
          <div class="partner-session" data-partner-session>
            <div class="partner-session__identity" data-partner-identity>
              <p class="partner-session__label">${escapeHtml(p.verifiedLabel)}</p>
              <p class="partner-session__name" data-partner-name></p>
              <p class="partner-session__meta"><span data-partner-email dir="ltr"></span><span aria-hidden="true"> · </span><span data-partner-id dir="ltr"></span></p>
            </div>
            <div class="partner-bar">
              <button class="btn btn-ghost" type="button" data-partner-logout>${escapeHtml(p.logout)}</button>
              <button class="btn btn-ghost" type="button" data-partner-print>${escapeHtml(p.print)}</button>
            </div>
          </div>
          <div class="partner-watermark" data-partner-watermark aria-hidden="true"></div>
          <div data-partner-output></div>
        </div>
      </div>
    </section>
    <script type="application/json" id="ib-payload">${payload}</script>`;
  },
};
