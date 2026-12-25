/**
 * Site-wide settings. Edit THIS file for links and contacts —
 * never hard-code them inside pages or templates.
 * Items marked TODO need the real value before going live.
 */
export const config = {
  domain: 'wegoldenpartners.com',
  siteUrl: 'https://wegoldenpartners.com',
  languages: ['en', 'ar', 'fa'],
  defaultLanguage: 'en',
  // Market is separate from language. Farsi stays at /fa/ and reads the Iran market.
  // Data: src/markets/global.json, with overrides in src/markets/ir.json.
  // Kurdish (ckb) is prepared in src/markets/prepared-editions.json and stays off.
  editions: {
    en: 'global',
    ar: 'global',
    fa: 'ir',
  },

  links: {
    openAccount: 'https://my.wegolden.com', // TODO: add MENA tracking / IB ref param
    clientArea: 'https://my.wegolden.com',
    mainSite: 'https://wegolden.com',
    // Official IB application. Shown only when this portal has no lead endpoint.
    becomeIb: 'https://wegolden.com/ib/',
    // Official social profiles, per language. Footer lists every entry in order.
    // Header and the Updates page use the telegram entry for that language.
    social: {
      en: {
        telegram: 'https://t.me/wegoldenmena',
        facebook: 'https://www.facebook.com/WeGoldenMena',
        linkedin: 'https://www.linkedin.com/company/wegolden/',
      },
      ar: {
        telegram: 'https://t.me/wegoldenmena',
        facebook: 'https://www.facebook.com/WeGoldenMena',
        linkedin: 'https://www.linkedin.com/company/wegolden/',
      },
      fa: {
        telegram: 'https://t.me/wegoldeniran',
        instagram: 'https://www.instagram.com/wegolden.iran/',
        linkedin: 'https://www.linkedin.com/company/wegolden/',
      },
    },
    // Regional customer-support Telegram bots. Leave both as empty strings until
    // official WeGolden handles are confirmed. Never invent a handle, and never
    // put a WMT bot URL here.
    // Empty (current): the floating Telegram button links straight to the
    // official channel for that language (social.en/ar → t.me/wegoldenmena,
    // social.fa → t.me/wegoldeniran).
    // Filled: paste the full https://t.me/... URL. The next build turns the
    // floating button into a compact menu (official channel + each filled bot).
    // No template or CSS change is required.
    telegramBots: {
      iran: '',
      ethiopia: '',
    },
  },

  // Official promotion terms (wegolden.com). Which promos render is src/markets/*.json.
  // Strip and topbar copy: i18n → promos.items / topbar.fragments.
  // Each offer page reuses the detail copy in i18n → pages.promotions.
  promoTerms: {
    goldflash: 'https://wegolden.com/goldflash',
    // Official 20% Tradable Bonus T&C. Do not change this URL.
    // Visible label is i18n bonusTermsCta: "20% Tradable Bonus terms".
    bonus: 'https://wegolden.com/20-tradable-bonus/',
    bonus100: 'https://wegolden.com/bonus100/',
    freeswap: 'https://wegolden.com/freeswap/',
  },

  // Official HQ pages for IB programmes that have no public copy on this site.
  // Farsi on wegolden.com lives under /ir/, not /fa/.
  hqLocales: { en: '', ar: 'ar', fa: 'ir' },
  ibProgrammes: [
    { id: 'welcome-ib-reward', path: 'welcome-ib-reward' },
    { id: 'ib-power-rewards', path: 'ib-power-rewards' },
  ],

  contact: {
    support: 'support@wegolden.com',
    partners: 'partners@wegolden.com',
  },

  // Official MENA mascot (brand-assets/mena/mascot). Languages where it is shown.
  // Farsi is off until approved (kandura is Gulf dress — brand.json usage note).
  mascot: {
    src: 'img/mascot/mena-cat-kandura.png',
    webp: 'img/mascot/mena-cat-kandura.webp',
    webpWidth: 713,
    // Smaller cuts of the same frame so phones do not download the full 713px file.
    srcset: [
      { src: 'img/mascot/mena-cat-kandura-240.webp', width: 240 },
      { src: 'img/mascot/mena-cat-kandura-480.webp', width: 480 },
      { src: 'img/mascot/mena-cat-kandura-640.webp', width: 640 },
    ],
    ratio: 713 / 959,
    languages: ['en', 'ar'],
    // Event-page poses. Shown only where `languages` includes the page language.
    poses: {
      celebrating: {
        src: 'img/mascot/mascot-hamed-celebrating.png',
        webp: 'img/mascot/mascot-hamed-celebrating-640.webp',
        webpWidth: 640,
        srcset: [
          { src: 'img/mascot/mascot-hamed-celebrating-240.webp', width: 240 },
          { src: 'img/mascot/mascot-hamed-celebrating-480.webp', width: 480 },
        ],
        ratio: 640 / 827,
      },
      starEyes: {
        src: 'img/mascot/mascot-hamed-star-eyes.png',
        webp: 'img/mascot/mascot-hamed-star-eyes-640.webp',
        webpWidth: 640,
        srcset: [
          { src: 'img/mascot/mascot-hamed-star-eyes-240.webp', width: 240 },
          { src: 'img/mascot/mascot-hamed-star-eyes-480.webp', width: 480 },
        ],
        ratio: 640 / 965,
      },
      standing: {
        src: 'img/mascot/mascot-hamed-standing.png',
        webp: 'img/mascot/mascot-hamed-standing-640.webp',
        webpWidth: 640,
        srcset: [
          { src: 'img/mascot/mascot-hamed-standing-240.webp', width: 240 },
          { src: 'img/mascot/mascot-hamed-standing-480.webp', width: 480 },
        ],
        ratio: 640 / 1006,
      },
    },
  },

  // Default share image. Crawlers fetch the WebP; og-cover.png is the same frame, kept as a fallback file.
  ogImage: {
    path: '/assets/img/og-cover.webp',
    width: 1200,
    height: 630,
    type: 'image/webp',
  },

  // Partner brochure (flipbook). AR/FA editions are generated by tools/build-brochures.mjs from the EN master.
  brochures: {
    en: 'brochure/partner-catalogue-en.html',
    ar: 'brochure/partner-catalogue-ar.html',
    fa: 'brochure/partner-catalogue-fa.html',
  },

  // Home-page intro video. Set ONE of these; leave both empty to show the placeholder card.
  introVideo: {
    youtubeId: '',
    // LinkedIn post (official embed player): the post's urn:li:ugcPost / urn:li:share id
    linkedinUrn: 'urn:li:ugcPost:7523257022298046464',
    linkedinUrl: 'https://www.linkedin.com/posts/wegolden-forexib-introducingbroker-ugcPost-7523257022298046464-lee-/',
  },

  // HubSpot Forms API v3. Both values are public (they appear in form embed code).
  // When both are set, the IB form POSTs to
  // https://api.hsforms.com/submissions/v3/integration/submit/{portalId}/{formGuid}.
  // If either is empty, leadFormEndpoint is used. If that is empty too, nothing is
  // submitted: the page offers the official IB application, Telegram, and the partners email.
  hubspotForm: {
    portalId: '244658139',
    formGuid: 'ef6f5d9a-0e47-4f37-900f-0bb8dadd4f21',
  },

  // Optional full submit URL. Used only when hubspotForm portalId and formGuid are not both set.
  leadFormEndpoint: '',

  // Reward figures on the public event page and its terms.
  // The owner set this true for the 15 Dec 2026 preview. Set false to replace
  // those figures with a line that points partners to the Partner Area.
  showRewardAmountsPublic: true,

  // promotions.html is a redirect stub, not a page in this list. Offer pages are built from src/promotions/offers.js.
  pages: ['index', 'guides', 'blog', 'forex-bonus', 'partners', 'brochure', 'about', 'activities', 'partner-area'],
};
