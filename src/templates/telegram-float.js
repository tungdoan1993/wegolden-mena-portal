import { escapeAttr, escapeHtml } from '../seo.js';
import { hasRegionalTelegramBots, officialTelegramUrl, regionalTelegramBots } from '../telegram.js';
import { icon } from './components.js';

const REL = 'noopener noreferrer';

function copy(ctx) {
  const t = ctx.t.telegramFloat || {};
  return {
    label: t.label || ctx.t.utility.telegram,
    openMenu: t.openMenu || t.label || ctx.t.utility.telegram,
    official: t.official || ctx.t.utility.telegram,
    iran: t.iran || 'Iran',
    ethiopia: t.ethiopia || 'Ethiopia',
    newTab: ctx.t.nav.opensNewTab,
  };
}

function menuLink(href, label, newTab) {
  return `<a role="menuitem" href="${escapeAttr(href)}" target="_blank" rel="${REL}">${icon('telegram')}<span>${escapeHtml(label)}</span><span class="sr-only"> ${escapeHtml(newTab)}</span></a>`;
}

/**
 * Floating Telegram control for every layout page.
 * Empty telegramBots → one external link to the official channel for this language.
 * Any filled bot URL → compact details menu: official channel plus each filled bot.
 */
export function telegramFloat(ctx) {
  const { config, lang } = ctx;
  const official = officialTelegramUrl(config, lang);
  if (!official) return '';
  const text = copy(ctx);
  const triggerInner = `${icon('telegram')}<span class="tg-float__label">${escapeHtml(text.label)}</span>`;

  if (!hasRegionalTelegramBots(config)) {
    return `
  <a class="tg-float" href="${escapeAttr(official)}" target="_blank" rel="${REL}" data-telegram-float>
    ${triggerInner}<span class="sr-only"> ${escapeHtml(text.newTab)}</span>
  </a>`;
  }

  const items = [
    { href: official, label: text.official },
    ...regionalTelegramBots(config).map((bot) => ({
      href: bot.href,
      label: bot.id === 'iran' ? text.iran : text.ethiopia,
    })),
  ];

  return `
  <details class="tg-float-wrap" data-telegram-float data-telegram-menu>
    <summary class="tg-float" aria-label="${escapeAttr(text.openMenu)}">
      ${triggerInner}
    </summary>
    <div class="tg-float__menu" role="menu" aria-label="${escapeAttr(text.openMenu)}">
      ${items.map((item) => `<div role="none">${menuLink(item.href, item.label, text.newTab)}</div>`).join('')}
    </div>
  </details>`;
}
