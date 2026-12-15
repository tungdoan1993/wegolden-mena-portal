# IB weekly cash event — data file

The board at `/{lang}/ib-weekly-cash-event/` loads one public JSON file:

`/data/ib-weekly-event/current.json`

In the repo that file is `public/data/ib-weekly-event/current.json`. The build copies it as-is. The page fetches it in the browser with `cache: 'no-store'` and a `?t=` timestamp, then reloads it about every 5 minutes.

The page is not linked from the nav, the homepage, the sitemap, or the hreflang cluster of the public pages. It sends `noindex, nofollow`. The copy around the board (headings, status words, the placeholder note, the risk warning) lives in `src/i18n/{en,ar,fa}.json`. Tier names, the score label, and the score unit come from this file, not from the template.

The file committed today is a sample (`is_sample: true`) with fictional aliases. Replace it only with anonymised figures.

Feed `schema_version` `"0.4"` adds a required top-level `winners` array (empty until a week is approved). Each row is `{week, name_masked, country, category, amount}`. `country` is `EG`, `SY`, `IR`, or `IQ`. `category` is `milestones`, `golden_hour`, or `top3`. The `rank` key is present only on `top3` rows, and it is never `null` on the others. `ibs[]` may include `market: "IQ"`. A copy of the winner array may also exist at `feed/public_winners.json`; the page still reads `winners` from `current.json` only. Files with no `schema_version` stay valid. A later `0.x` minor is read with the fields this page already knows. A version string this page does not recognize does not raise the error line.

## What the page does with the file

- **Week and status.** `week_number` and `week_count` fill “Week N of 4”. The badge is derived, not copied blindly:
  1. `status: "closed"` always shows Closed (an early close).
  2. If the clock is at or past `week_end`, the badge is Closed even when `status` still says `live` or `upcoming`.
  3. If the clock is before `week_start`, the badge is Upcoming.
  4. Otherwise the badge is Live.
- **Clock.** Upcoming counts down to `week_start`. Live counts down to `week_end`. Closed shows no ticking clock. Times are rendered in Asia/Dubai (UTC+4).
- **Pool.** `pool_remaining` of `pool_total`, with the bar showing the share still remaining. `currency: "USD"` is shown with a `$`. The page does not treat this number as a payment to anyone.
- **Milestones.** Listed from the lowest `threshold` to the highest. The label and the threshold are printed as given. The bar is only that threshold’s place on the scale of the highest threshold. The count under a tier is how many visible rows have that `milestone_id`. The page does **not** decide that a score “qualifies” for a tier. That rule is not final.
- **Board.** The public page does not render a ranked alias board. Do not publish `leaderboard` rows that put `rank` next to `alias`. Unknown JSON fields are not rendered.
- **Sample, provisional, delayed.** `is_sample: true` shows the sample banner. `provisional: true` shows the provisional line. If `updated_at` is missing or more than 24 hours before the clock, the page says the figures may be delayed and still shows the last file. If a reload fails, the previous figures stay up with an error line. If the first load fails, the error line shows and the board stays empty.

## Field definitions

| Field | Required | Meaning |
|---|---|---|
| `is_sample` | yes | `true` while the file is fictional or the rules are not final. The page shows a banner in all three languages. |
| `provisional` | no | `true` until a person has checked the snapshot. Use this on the close snapshot until it is verified. |
| `updated_at` | yes | ISO-8601 instant of this export, with an offset. The page shows it in Dubai time. Older than 24 hours raises the delayed notice. |
| `week_number` | yes | This file’s week, starting at 1. |
| `week_count` | yes | Weeks in the event. The first event is 4. |
| `status` | yes | `upcoming`, `live`, or `closed`. See the clock rules above. `closed` forces the Closed badge. |
| `week_start` | no | ISO-8601 start of this week. Needed for the Upcoming countdown. The sample uses `2026-12-21T00:00:00+04:00`. |
| `week_end` | yes | ISO-8601 close of this week. The live countdown uses this. |
| `currency` | no | ISO currency code. `USD` is formatted as `$`. |
| `pool_total` | yes | This week’s pool, in `currency`. The event figure is 1000 USD per week. Do not put a partner’s own net deposit here. |
| `pool_remaining` | yes | Amount of that pool still shown as available. |
| `score.label` | yes | Column heading. A string, or an object with `en`, `ar`, and `fa`. |
| `score.unit` | yes | Unit printed next to each score. Same string-or-locale shape. |
| `milestones` | yes | Array of tiers. May be empty. |
| `milestones[].id` | yes | Stable id, used by `leaderboard[].milestone_id`. Lowercase letters, digits, hyphens. |
| `milestones[].label` | yes | Tier name, string or `{en, ar, fa}`. Sample tiers must say they are samples in every language you ship. |
| `milestones[].threshold` | yes | Number at which this tier is described. The page does not apply it as a hidden rule. |
| `leaderboard` | yes | Array of rows. Order in the file does not matter; the page sorts by `rank`. |
| `leaderboard[].rank` | yes | Integer rank as published. The page does not renumber ties. |
| `leaderboard[].alias` | yes | Anonymised label only. See privacy. |
| `leaderboard[].country` | no | ISO 3166-1 alpha-2. A flag is drawn for known codes. Anything else is not shown. |
| `leaderboard[].score` | yes | The qualifying figure. It may be rounded or banded. It must not be a raw Net deposit or a raw account balance. |
| `leaderboard[].milestone_id` | no | Id of the tier this row has reached, or omit it. |

Locale text: if a label is an object, the page uses the page language, then `en`, then nothing.

## JSON Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://wegoldenpartners.com/data/ib-weekly-event/schema.json",
  "title": "WeGolden IB weekly cash event",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "is_sample",
    "updated_at",
    "week_number",
    "week_count",
    "status",
    "week_end",
    "pool_total",
    "pool_remaining",
    "score",
    "milestones",
    "leaderboard"
  ],
  "properties": {
    "is_sample": { "type": "boolean" },
    "provisional": { "type": "boolean" },
    "updated_at": { "type": "string", "format": "date-time" },
    "week_number": { "type": "integer", "minimum": 1 },
    "week_count": { "type": "integer", "minimum": 1 },
    "status": { "enum": ["upcoming", "live", "closed"] },
    "week_start": { "type": "string", "format": "date-time" },
    "week_end": { "type": "string", "format": "date-time" },
    "currency": { "type": "string", "pattern": "^[A-Z]{3}$" },
    "pool_total": { "type": "number", "minimum": 0 },
    "pool_remaining": { "type": "number", "minimum": 0 },
    "score": {
      "type": "object",
      "additionalProperties": false,
      "required": ["label", "unit"],
      "properties": {
        "label": { "$ref": "#/$defs/localeText" },
        "unit": { "$ref": "#/$defs/localeText" }
      }
    },
    "milestones": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["id", "label", "threshold"],
        "properties": {
          "id": { "type": "string", "pattern": "^[a-z0-9-]{1,40}$" },
          "label": { "$ref": "#/$defs/localeText" },
          "threshold": { "type": "number", "minimum": 0 }
        }
      }
    },
    "leaderboard": {
      "type": "array",
      "maxItems": 100,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["rank", "alias", "score"],
        "properties": {
          "rank": { "type": "integer", "minimum": 1 },
          "alias": { "type": "string", "minLength": 2, "maxLength": 32 },
          "country": { "type": "string", "pattern": "^[A-Z]{2}$" },
          "score": { "type": "number" },
          "milestone_id": { "type": "string", "pattern": "^[a-z0-9-]{1,40}$" }
        }
      }
    }
  },
  "$defs": {
    "localeText": {
      "oneOf": [
        { "type": "string", "minLength": 1, "maxLength": 80 },
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["en"],
          "properties": {
            "en": { "type": "string", "minLength": 1, "maxLength": 80 },
            "ar": { "type": "string", "minLength": 1, "maxLength": 80 },
            "fa": { "type": "string", "minLength": 1, "maxLength": 80 }
          }
        }
      ]
    }
  }
}
```

## Privacy

The JSON is public. Anyone who knows the URL can read it. `noindex` on the HTML page does not hide the file.

- A public record must not carry both a `WG-` alias and a weekly rank, position, or top-3 / category result. That means `rank`, `rank_week`, `rank_tied`, `position`, `top3`, `top_3`, or `meets_top_prize_minimum` must not sit on the same object as `alias`, `ib_code_masked`, or any `WG-` code. The same rule applies to `category` or `kind` when the value is `top3`.
- Rank is shown only in the Winners block, next to `name_masked`. A `winners[]` row must not include an alias. Fund buckets may use the id `top3` for the pool total; that object has no alias.
- The ranked alias board (`leaderboard[].rank` with `leaderboard[].alias`) is not published.
- Aliases only, and never next to a rank. Use a masked name (`Ah*** Mo*****`) on winner rows. A `WG-` code, when used on a fund or activity row, is not the back-office account id.
- Do not put full names, emails, phone numbers, wallet addresses, MT logins, or account ids in any field.
- The page drops a row whose alias contains `@`, `http`, `www.`, or a run of 7 or more digits, and it never prints a key it does not know. That is a backstop. Do not rely on it. If the secret is in the file, it is already public.
- `country`, when present, is a two-letter code and nothing else.
- `score` may be rounded or banded (for example `800` instead of `837.42`, or a band such as `500+`). Do not publish a raw Net deposit, a raw commission, or an account balance.
- Keep `additionalProperties` out. A reviewer should reject a file that adds `email`, `name`, `account_id`, or `net`.

## Who updates it, and how often

WG Data & Admin export the file by hand. The back office at admin.wegolden.com needs 2FA, so this is not an automated pull.

Suggested cadence, Asia/Dubai (UTC+4):

- **10:00** — snapshot for the morning.
- **18:00** — snapshot for the evening.
- **After the week closes** — one final snapshot. Set `status` to `closed`. Leave `provisional: true` until someone has checked the rows. After that check, publish again with `provisional: false`.

If a snapshot is missed, leave the previous file in place. After 24 hours the board tells readers the figures may be delayed.

`is_sample` stays `true` until the rules are final and the file holds real anonymised rows. The banner is the warning that the tiers on screen are not the offer.

## How to publish

**A. Replace the JSON in the repo.** Edit `public/data/ib-weekly-event/current.json` and push to `main` (a pull request is the safer path, including for the twice-daily update if someone else should see the diff). GitHub Pages deploys in about two minutes. The board picks the new file up on the next load or within about five minutes. Git keeps a history of what the public board showed.

**B. Upload the same JSON to Cloudflare R2 or KV** and point the page at that URL. No site rebuild. Data & Admin need an upload credential that is not committed. The object should be served with `Cache-Control: no-cache` (the page also cache-busts). If the host is not `wegoldenpartners.com`, add it to `connect-src` in `src/seo.js` or the browser will block the fetch.

**Use A for this prototype and for the first weeks of the event.** The page already reads a same-origin file, two publishes a day fit a short Pages deploy, and the git history is the audit log for a cash board. No new host, no new secret, and no CSP change. Move to B if the people who export the file should publish without touching the site repository.
