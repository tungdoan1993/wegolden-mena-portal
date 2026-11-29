# Markets

A market is not a language. `config.editions` in `src/config.js` maps each language to a market:

| Language | URL | Market |
|---|---|---|
| en | `/en/` | `global` |
| ar | `/ar/` | `global` |
| fa | `/fa/` | `ir` |

`/fa/` stays the Farsi edition. There is no `/ir/` URL.

`src/markets/global.json` is the base. `src/markets/ir.json` inherits it and overrides only keys it declares. Nested objects merge. An array is replaced only when the override includes that key — it is not appended. Leave a key out to keep the global value. `ir.json` is `{}` today, so Iran shows the same promotions as the global edition.

## Promotions

Live promotions are the `promotions` array in `global.json`. A promo is rendered only when all of these are true at **build** time:

- `enabled` is `true`
- the edition's market is listed in `markets` (`"global"`, `"ir"`, or both)
- today's calendar date in **Asia/Dubai** is inside `start` and `end`

`start` and `end` are `YYYY-MM-DD` or `null`. `null` means that side is open. Both ends are inclusive: `end: "2026-12-31"` is still live on 31 December in Dubai, and hidden from 1 January. Dubai is UTC+4 all year, so the date rolls at 00:00 Dubai (20:00 UTC the day before), not at UTC midnight. The site is static — a date change appears on the next build.

Copy stays in `src/i18n/en.json`, `ar.json`, and `fa.json`. Each promo points at those strings:

- `copy.strip` — card fields (`icon`, `tag`, `value`, `title`, `body`), for example `promos.items.goldflash`
- `copy.topbar` — the fragment used in the yellow bar, for example `topbar.fragments.goldflash`

The bar is `prefix` + fragments joined by `separator` + `suffix` (`topbar` in each language file), in the order of the promos that are actually live. Detail sections for GoldFlash, the deposit bonus, and swap-free stay in `pages.promotions`.

## Add an Iran-only promo

Add it to the `promotions` array in `global.json` with `"markets": ["ir"]`, and add the same `id` under `promos.items` and `topbar.fragments` in the i18n files (Farsi is the one visitors read). It is then rendered on `/fa/` only. Do not replace the array in `ir.json` unless the Iran list should drop the global promos — a declared array replaces the whole list.

```json
{
  "id": "nowruz",
  "enabled": true,
  "start": null,
  "end": null,
  "markets": ["ir"],
  "copy": {
    "strip": "promos.items.nowruz",
    "topbar": "topbar.fragments.nowruz"
  }
}
```

## Turn a promo off

Set `"enabled": false`. It disappears from every edition, including ones listed in `markets`. To hide it on one market only, remove that market from `markets`. Setting `end` to a Dubai date before today hides it as well. Rebuild to publish the change.

Draft fixtures in `tools/fixtures/markets/` are loaded only with `node build.js --drafts`. They are not part of `npm run build`.
