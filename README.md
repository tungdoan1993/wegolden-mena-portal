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
├── build.js                  # static generator: i18n × pages → dist/ (+ CNAME, sitemap, robots)
├── src/
│   ├── config.js             # domain, links, contacts, mascot, brochures, form endpoint  ← edit here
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
| Links, Telegram, emails, domain | `src/config.js` |
| Show the mascot on Farsi pages | add `'fa'` to `mascot.languages` in `src/config.js` |
| Add an Arabic/Farsi brochure | put the file in `public/brochure/`, add it to `brochures` in `src/config.js` |
| Connect lead form to HubSpot | `leadFormEndpoint` in `src/config.js` |
| Brand colours / fonts | `public/assets/css/tokens.css` (source: brand-assets/brand.json → mena) |
| Add a page | file in `src/pages/`, add to `config.pages`, add `nav.<key>` + `pages.<key>` in each i18n file, add to NAV in header/footer |

RTL: Arabic and Farsi set `dir="rtl"`; CSS uses logical properties, so there is no separate RTL stylesheet.

## How to add a blog post
Blog index: `/{en,ar,fa}/blog.html` (`src/pages/blog.js`). Cards are built from `blog.items` in each i18n file, newest date first.

1. **Write the copy** in all three languages under the same key in `src/i18n/en.json`, `ar.json`, `fa.json`:
   `pages["<slug>"]` → `title`, `lead`, and the article's own fields (see `pages["forex-bonus"]` as a model).
   Keep it educational: no profit promises, no WeGolden-specific bonus or reward terms, and always end with `riskTitle` + `riskBody`.
2. **Add the card** to `blog.items` in each i18n file (same values except the translated text):
   `{ "slug": "<slug>", "title": "...", "excerpt": "...", "tag": "Education", "date": "YYYY-MM-DD", "minutes": 4 }`
3. **Create the page** `src/pages/<slug>.js` — copy `src/pages/forex-bonus.js`, change the key, keep
   `articleBar(ctx, '<slug>')` (Back to Blog + date) and the risk block at the bottom.
4. **Register it**: add `'<slug>'` to `pages` in `src/config.js` (after `'forex-bonus'`).
5. **Build and check**: `npm run build`, open `dist/{en,ar,fa}/blog.html` and `dist/{en,ar,fa}/<slug>.html`
   (RTL for AR/FA, links, phone width), then `npm run check:local`.
6. **Publish**: commit and push to `main` — GitHub Actions deploys in 1–2 minutes.

Dates show as "26 November 2026" / "26 نوفمبر 2026" / "26 نوامبر 2026" (Gregorian, Latin digits) via `src/templates/blog.js`.

## Health check
`npm run check` tests the live site: speed (first byte, LCP, load), JS errors, failed requests, broken images and links,
horizontal overflow at 360–1920 px, header fit, flipbooks, Partner Area lock, and confidential reward figures on public pages.
Thresholds: `tools/site-check.config.json`. Confidential reward phrases are not stored in the repo; copy `tools/site-check.private.example.json` to `private/site-check.config.json` (gitignored) to enable those checks. Without that file the checker still runs. Exit code 1 = at least one FAIL. A scheduled Claude task runs it every 2 days.

## Custom domain
`dist/CNAME` is generated from `config.domain`. DNS (Cloudflare, zone wegolden.com):
4 A records → GitHub Pages IPs + `CNAME www → tungdoan1993.github.io` (DNS only until the GitHub certificate is issued), then
GitHub → Settings → Pages → Custom domain `wegoldenpartners.com` → Enforce HTTPS.
