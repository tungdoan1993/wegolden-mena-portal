# Latest winners

Public winner cards on the Partners and Promotions pages are built from one JSON file per month in this folder. The normal build publishes nothing from here until an approved file is committed. `node build.js --drafts` also reads the fake sample in `tools/fixtures/winners/` (names such as `Exa***e A.`, marked Example). That sample is never part of `node build.js`.

## File

`content/winners/YYYY-MM.json`

```json
{
  "month": "2026-11",
  "approved_by": "Martin",
  "approved_at": "2026-12-05",
  "winners": [
    {
      "name_masked": "Moh***d A.",
      "country": "EG",
      "program": "power-rewards",
      "tier": "Gold",
      "amount_usd": 500,
      "consent": "yes"
    }
  ]
}
```

`month` must match the file name. Programme codes:

- `power-rewards`
- `welcome-ib-bonus`
- `global-rankings`
- `partners-league-s1`
- `office-support`
- `event-sponsorship`

`city` and `note` are optional. Use them for office support and event sponsorship. Those two programmes never show `amount_usd`. The card says `Office support partner - <city>` or `Event sponsored - <city>, <note>`.

`name_masked` is a given name that contains `***`, then a space, then one capital initial and a period (`Moh***d A.`). `consent` is `yes` or `no`. A `no` stays in the file and is left off the site.

A file is shown only when both `approved_by` and `approved_at` (`YYYY-MM-DD`) are filled in. If nothing is approved, the block is omitted.

## Top 5

The schema has no `rank` field. The build rejects a winner that includes `rank`. Top order is:

1. Newest approved month first.
2. Within a month, the order of the `winners` array. The build does not sort by amount, name, or country.

`consent: "no"` is removed before the list is cut. Each edition then keeps countries on its market allowlist and shows at most 5 cards. Programme and month tabs are built only from those cards. There is no separate winners ticker. Any list of winners, including a ticker, uses this same per-edition list. If that list is empty, the block is omitted on that edition.

## Regions

The page templates do not choose countries. `config.editions` maps a language to a market, and the market file lists `winners.regions`:

- `src/markets/global.json` lists the MENA codes and leaves out `IR`. English and Arabic both use this market, so both show MENA winners only.
- `src/markets/ir.json` replaces that array with `["IR"]`. Farsi uses this market and shows Iran winners only.

An empty `winners.regions` array matches nobody, so the block is hidden. A country code that is not on the list is left off that edition. It does not fail the build.

Kurdish (`ckb`) is not a published edition. `src/markets/prepared-editions.json` keeps an entry with `"enabled": false` and `"market": "global"` (the MENA list). The build does not add `/ckb/` pages. To turn it on later, set `enabled` to true and add `ckb` to `config.languages` and `config.editions` with the same market.

The build fails when a masked name does not match that pattern, or when any value in a winners file looks like an email, a phone number (7 or more digits, including numbers written with separators), or an IB ID (`IB` followed by digits). It also fails on the same confidential reward figures as the blog build. Do not put Master IB reward tiers or Net Deposit thresholds in these files.

## Monthly workflow

1. **Data & Admin** export the month’s winner list.
2. **GIA** reconciles the list and masks every name.
3. **anh Tùng** approves the masked file (`approved_by` and `approved_at`).
4. **WG Portal Web** publishes it by committing `content/winners/YYYY-MM.json` to `main`.

Raw unmasked lists must never be committed. Keep them out of this repository, including drafts, fixtures, and pull requests.
