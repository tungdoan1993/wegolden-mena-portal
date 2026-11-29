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

A file is shown only when both `approved_by` and `approved_at` (`YYYY-MM-DD`) are filled in. The site lists the latest approved month first, up to 8 cards. With more than one programme or month in that set, the block adds programme and month filters. If nothing is approved, the block is omitted.

The build fails when a masked name does not match that pattern, or when any value in a winners file looks like an email, a phone number (7 or more digits, including numbers written with separators), or an IB ID (`IB` followed by digits). It also fails on the same confidential reward figures as the blog build. Do not put Master IB reward tiers or Net Deposit thresholds in these files.

## Monthly workflow

1. **Data & Admin** export the month’s winner list.
2. **GIA** reconciles the list and masks every name.
3. **anh Tùng** approves the masked file (`approved_by` and `approved_at`).
4. **WG Portal Web** publishes it by committing `content/winners/YYYY-MM.json` to `main`.

Raw unmasked lists must never be committed. Keep them out of this repository, including drafts, fixtures, and pull requests.
