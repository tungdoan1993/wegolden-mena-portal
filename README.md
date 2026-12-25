# WeGolden MENA Portal — wegoldenpartners.com

Multilingual portal (English · العربية · فارسی) for WeGolden in the Middle East & North Africa.
Static site, zero dependencies — Node 18+ only.

```bash
npm run build     # → dist/
npm run serve     # build + preview at http://localhost:3000
```

Pushing to `main` builds and deploys automatically to GitHub Pages (`.github/workflows/deploy.yml`).

## Structure
```
wegolden-portal/
├── build.js                  # static generator: i18n × pages + content/blog → dist/ (+ CNAME, sitemap, robots)
├── content/blog/             # Markdown posts: <slug>/{en,ar,fa}.md and images/
├── content/winners/          # approved monthly IB winner lists: YYYY-MM.json
├── src/
│   ├── config.js             # domain, links, contacts, mascot, brochures, form endpoint  ← edit here
│   ├── markets/              # which promotions render per market (global, ir) — see src/markets/README.md
│   ├── i18n/                 # ALL copy — en.json, ar.json (RTL), fa.json (RTL), same keys
│   ├── pages/                # one template per page, shared by all languages
│   │   └── index · guides · blog · forex-bonus · promotions · partners · brochure · about · activities · partner-area
│   └── templates/            # layout.js, components.js, partials/header.js, partials/footer.js
├── public/                   # copied as-is into dist/
│   ├── assets/css/           # tokens.css (MENA brand) · base · layout · components · pages
│   ├── assets/js/main.js     # mobile nav, language memory, lead form
│   ├── assets/img/           # logo/ (MENA lockups, mark, app icon) · mascot/ · patterns/ · og-cover.png
│   └── brochure/             # partner flipbook(s), embedded on the Brochure page
└── .github/workflows/        # GitHub Pages deploy
```

## Common tasks
| Task | Where |
|---|---|
| Change text / translation | `src/i18n/<lang>.json` |
| Turn a promotion on or off, or limit it to Iran | `src/markets/` — see [src/markets/README.md](src/markets/README.md) |
| Links, Telegram, emails, domain | `src/config.js` |
| Enable Iran / Ethiopia Telegram CS bots | paste the official `https://t.me/...` URLs into `links.telegramBots.iran` and `links.telegramBots.ethiopia` in `src/config.js` (leave `''` until the handles are confirmed). Rebuild. The floating button becomes a menu automatically. |
| Show the mascot on Farsi pages | add `'fa'` to `mascot.languages` in `src/config.js` |
| Add an Arabic/Farsi brochure | put the file in `public/brochure/`, add it to `brochures` in `src/config.js` |
| Connect the IB form to HubSpot | `hubspotForm.portalId` and `hubspotForm.formGuid` in `src/config.js` (both required). `leadFormEndpoint` is used only when those are empty |
| Brand colours / fonts | `public/assets/css/tokens.css` (source: brand-assets/brand.json → mena) |
| Add a blog post | `content/blog/<slug>/` — see [Adding a blog post](#adding-a-blog-post) |
| Publish IB winners | `content/winners/YYYY-MM.json` — see [Latest winners](#latest-winners) |
| Add a page | file in `src/pages/`, add to `config.pages`, add `nav.<key>` + `pages.<key>` in each i18n file, add to NAV in header/footer |

RTL: Arabic and Farsi set `dir="rtl"`; CSS uses logical properties, so there is no separate RTL stylesheet.

## Adding a blog post
New posts are Markdown files. The build writes `/{lang}/<slug>.html`, adds a card on that language's blog index (newest date first), and adds the URL to `sitemap.xml`. No page template and no edit to `src/config.js`. Push to `main` to publish.

`forex-bonus` stays a hand-written page. Leave it as it is.

```
content/blog/<slug>/
├── en.md
├── ar.md                 # leave a language out to skip that page
├── fa.md                 # optional — Farsi is not required
└── images/               # referenced as images/file.png
```

A missing language file is not generated and not linked (language switcher, hreflang, or sitemap). `hreflang="x-default"` points at the English article when `en.md` exists.

```yaml
---
title: How to read a forex spread
slug: how-to-read-a-spread    # same as the folder, same in every language
lang: en                      # must match the file name
date: 2026-11-20              # YYYY-MM-DD, Asia/Dubai calendar
description: One or two sentences for search and social. 160 characters maximum.
excerpt: The line under the title on the blog card and the page hero.
category: forex-basics        # forex-basics | broker-comparison | wegolden | trading-techniques
tag: Education
hashtags: ["#WeGolden", "#WeGoldenMENA"]  # optional; plain text at the end of the article
minutes: 4
hero: images/hero.png         # optional; also used as the social image
hero_alt: Bid and ask on a chart
meta_title: Short browser title  # optional, 60 characters maximum, used verbatim
sources:                      # optional
  - title: Source name
    url: https://example.com/article
    accessed: 2026-11-18
---
```

`description` is that page's `<meta name="description">`, `og:description`, and `twitter:description`. It does not use the shared site description. `og:title` and the page heading stay the article `title`. The browser `<title>` is `meta_title` when that field is set (no suffix is added). Otherwise it is `Title | WeGolden` when that is 60 characters or fewer, and the article title alone when the suffix would make it longer.

`hashtags`, when present, is a list of plain-text tags. The build prints them once, in a small line at the end of the article, and adds each one as `article:tag`. They are not links and not headings. On Arabic pages the line stays in the article's right-to-left flow and the tags themselves stay left-to-right. A final paragraph that is only `Tags:` or `الوسوم:` followed by those same tags is left out, so the line is not shown twice. Any other closing line stays in the article.

The body is Markdown: `#` headings (they render under the page title, starting at h2), lists, tables, links, images, **bold**, and *italic*. Write images as `![alt text](images/file.png)` — png, jpg, gif, or webp. The build copies `images/` to `/blog/<slug>/`, lazy-loads images in the body, and adds width and height when the file header has them. Raw HTML, including `<script>`, is escaped and not executed.

Keep posts educational: no profit promises and no confidential partner reward figures. The build uses the same salted-hash check as `npm run check` and fails without printing the figure.

A `date` still in the future in Asia/Dubai is left out of the HTML, the blog index, and the sitemap. A post dated **2026-11-30** is not published on 28 or 29 November Dubai time. The deploy workflow also runs at 00:15 Asia/Dubai, so a post committed early goes live on its date. Future dates are skipped even with `--drafts`.

The build fails, naming the file, when required front matter is missing, the slug does not match the folder (or another folder uses it, or it is already a site page), a local image path is broken, `description` is longer than 160 characters, `meta_title` is longer than 60 characters, or `hashtags` is not a list of text.

`npm test` covers that validation and the sample article in `tools/fixtures/blog/` (English and Arabic, no Farsi). The sample is not part of `npm run build`. Preview it with:

```bash
node build.js --drafts --out /tmp/wg-preview
```

Dates on the card and the article bar use the site's Gregorian format ("20 November 2026" / "20 نوفمبر 2026" / "20 نوامبر 2026").

## Latest winners

Approved IB winner lists are JSON files in `content/winners/` (`YYYY-MM.json`). The Partners and Promotions pages show at most 5 cards. There is no rank field: newest approved month first, then the order in the file. English and Arabic show MENA winners and leave out Iran. Farsi shows Iran winners only. Those country lists live on the market files, not in the page templates. Kurdish is configured in `src/markets/prepared-editions.json` and left disabled, so there is no Kurdish edition. A month is published only after `approved_by` and `approved_at` are both set. Names stay masked (`Moh***d A.`). Office support and event sponsorship cards do not show an amount. If a region list matches nobody, that edition omits the block.

Workflow: Data & Admin export → GIA reconcile and mask → anh Tùng approves → WG Portal Web commits the file. Raw unmasked lists must never be committed. The file format, the checks that fail the build, and the opt-out line are in [content/winners/README.md](content/winners/README.md).

Sample cards (fake names, marked Example) render only with:

```bash
node build.js --drafts --out /tmp/wg-preview
```

## Health check
`npm run check` tests the live site: speed (first byte, LCP, load), JS errors, failed requests, broken images and links,
horizontal overflow at 360–1920 px, header fit, flipbooks, Partner Area lock, and confidential reward figures on public pages.
Thresholds: `tools/site-check.config.json`. Confidential reward phrases are not stored in the repo; copy `tools/site-check.private.example.json` to `private/site-check.config.json` (gitignored) to enable those checks. Without that file the checker still runs. Exit code 1 = at least one FAIL. A scheduled Claude task runs it every 2 days.

## Custom domain
`dist/CNAME` is generated from `config.domain`. DNS (Cloudflare, zone wegolden.com):
4 A records → GitHub Pages IPs + `CNAME www → tungdoan1993.github.io` (DNS only until the GitHub certificate is issued), then
GitHub → Settings → Pages → Custom domain `wegoldenpartners.com` → Enforce HTTPS.
