/**
 * Telegram destinations for the portal.
 * Official channels: config.links.social[lang].telegram
 * Regional CS bots: config.links.telegramBots.{iran,ethiopia}
 * Empty or whitespace-only bot slots are ignored.
 */

const BOT_REGIONS = ['iran', 'ethiopia'];

export function officialTelegramUrl(config, lang) {
  const social = config.links?.social?.[lang] || config.links?.social?.[config.defaultLanguage];
  return typeof social?.telegram === 'string' ? social.telegram.trim() : '';
}

export function telegramBotUrl(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** Populated regional CS bots, in iran then ethiopia order. */
export function regionalTelegramBots(config) {
  const bots = config.links?.telegramBots || {};
  return BOT_REGIONS.map((id) => ({ id, href: telegramBotUrl(bots[id]) })).filter((item) => item.href);
}

export function hasRegionalTelegramBots(config) {
  return regionalTelegramBots(config).length > 0;
}
