---
title: "Leverage in Forex Explained: How Margin and Position Size Set Your Real Risk"
meta_title: "Leverage in Forex Explained: Margin and Position Size"
slug: leverage-and-risk-for-beginners
lang: en
date: 2026-11-28
description: "Leverage in forex explained with a 1,000 USD account and five lot sizes: how margin, margin call and stop-out work, and why lot size sets risk."
excerpt: "Two traders, same 1,000 USD account, same leverage, very different risk. Five position sizes show how margin, margin call and stop-out work, and what effective leverage tells you."
category: forex-basics
tag: Education
hashtags: ["#WeGolden", "#WeGoldenMENA"]
minutes: 12
hero: images/hero.webp
hero_alt: "A gold balance beam tilted by a large block on one side and a small block on the other, on a black background"
sources:
  - title: "ESMA: ESMA agrees to prohibit binary options and restrict CFDs to protect retail investors (press release, 27 March 2018)"
    url: "https://www.esma.europa.eu/press-news/esma-news/esma-agrees-prohibit-binary-options-and-restrict-cfds-protect-retail-investors"
    accessed: 2026-11-28
---

Two traders open accounts with the same broker, each with 1,000 USD, each on the same leverage. One buys 0.10 lot of EUR/USD. The other buys 1.00 lot. Same leverage ratio, same platform, same market. Yet if the price moves about 90 pips against them, one account has a bad day and the other is closed out by the platform. That gap is what leverage in forex is really about, and it is why the ratio printed on your account, 30:1 or 500:1, tells you much less than you think.

This article explains leverage and margin with that one account and five position sizes, so you can see the arithmetic rather than take it on trust. It is general education, not trading advice, and it does not describe any particular broker's conditions. All prices and results below are illustrations with an assumed EUR/USD rate of 1.1000.

## In one minute

- **Leverage** lets you open a position larger than the money in your account. At 30:1, each 1 unit of your money can support about 30 units of position value.
- **Margin** is the part of your account the broker holds back while a position is open. It is a deposit, not a fee.
- Leverage **changes the margin you need, not the profit or loss per pip.** That depends on lot size.
- **Lot size and stop-loss distance set your real risk.** The ratio on your account only sets how large a position the platform will let you open.
- If losses eat into your free margin, the platform can issue a **margin call** and then **close positions automatically (stop-out)**. Levels differ by broker.

## What leverage in forex means

When you trade forex or CFDs, you do not pay the full value of a position. You put up a fraction as margin and the broker lets you control the rest.

Take a position worth 6,000 USD. At 30:1 it needs about 200 USD of margin (6,000 ÷ 30). At 500:1 the same position needs about 12 USD (6,000 ÷ 500). The position is identical. The profit or loss on a price move is identical. Only the deposit held back differs.

So higher leverage means **less margin per position**. It does not mean a higher chance of profit. It means you can open a bigger position with the same deposit, and a bigger position changes in value faster.

## The five numbers on your platform

Your platform shows a row of account figures. These five are the ones to learn.

| Term | Meaning | How it is calculated |
|---|---|---|
| Balance | Deposits plus results of **closed** trades | Does not change while a trade is open |
| Equity | Live value of the account including open profit or loss | Balance + floating profit or loss |
| Used margin | Money held back for open positions | Position value ÷ leverage |
| Free margin | What remains to open new trades or absorb losses | Equity − used margin |
| Margin level | A health gauge for the account | Equity ÷ used margin × 100 |

When the market moves against you, **equity falls first**. Used margin stays roughly the same, so margin level falls.

![Equity bars for a 1.00 lot position shrinking as the loss grows from 0 to 89 pips, with the margin call and stop-out levels marked](images/account-bar-anatomy-en.webp)

## One account, five position sizes

Here is the 1,000 USD account with five different position sizes on EUR/USD at an assumed 1.1000. One standard lot is 100,000 EUR, worth about 110,000 USD, and a one-pip move on one lot is worth about 10 USD.

| Lot size | Position value | Per pip | Margin at 30:1 | Margin at 500:1 | Effective leverage | Pips to a 50% stop-out (at 500:1) |
|---|---|---|---|---|---|---|
| 0.01 | 1,100 USD | 0.10 USD | 37 USD | 2 USD | 1.1 : 1 | about 10,000 |
| 0.10 | 11,000 USD | 1 USD | 367 USD | 22 USD | 11 : 1 | about 990 |
| 0.50 | 55,000 USD | 5 USD | 1,833 USD | 110 USD | 55 : 1 | about 190 |
| 1.00 | 110,000 USD | 10 USD | 3,667 USD | 220 USD | 110 : 1 | about 89 |
| 2.00 | 220,000 USD | 20 USD | 7,333 USD | 440 USD | 220 : 1 | about 39 |

Effective leverage is position value divided by your equity. The last column assumes a stop-out at 50% margin level, which is an example, not a universal rule. It is the loss, in pips, that takes equity down to half of the used margin. Pip counts for the smallest sizes are theoretical: price almost never travels that far.

Four things stand out.

1. **The leverage ratio never changed the pip value.** Look down the "Per pip" column. It follows lot size only.
2. **At 30:1, the 0.50, 1.00 and 2.00 lot positions cannot be opened at all** on this account, because the margin they need is more than 1,000 USD. A leverage cap works through margin, by limiting how large a position a deposit can support. The largest position at 30:1 here is about 0.27 lot (1,000 ÷ 3,667).
3. **At 500:1, all five can be opened.** The platform says yes to 2.00 lots, and the account then has about 39 pips of room. On EUR/USD that distance can be covered in minutes around major news.
4. **Effective leverage tells you what the ratio does not.** An account on 500:1 trading 0.10 lot runs at 11:1. The same account trading 1.00 lot runs at 110:1. The number that describes your exposure is the second one.

![Horizontal bars showing how many pips of adverse movement each lot size can take before a 50 percent stop-out on a 1,000 USD account](images/pips-to-stop-out-en.webp)

## Margin call and stop-out, followed through

Stay with the 1.00 lot position at 500:1. Used margin is 220 USD. Equity starts at 1,000 USD, so margin level is 1,000 ÷ 220, about 455%.

Now the price moves against you. Each pip costs 10 USD.

| Loss in pips | Equity | Margin level | What may happen |
|---|---|---|---|
| 0 | 1,000 USD | about 455% | Normal |
| 40 | 600 USD | about 273% | Free margin shrinking |
| 78 | 220 USD | 100% | Margin call level at many brokers; new trades may be blocked |
| 89 | 110 USD | 50% | Stop-out level at many brokers; positions are closed |

Only 11 pips separate the example margin call from the example stop-out. That is the part beginners tend not to see: the warning and the closing are close together when the position is large.

Definitions:

- **Margin call:** a warning level. Many platforms stop you from opening new trades once margin level reaches it, and some brokers send a message.
- **Stop-out:** the level at which the platform closes positions automatically, often starting with the largest losing one.

Levels are set by each broker and can differ by account type. Percentages like 100% and 50% are common examples, not universal rules. Check the figures published for your own account.

Stop-out also does not guarantee the exit price. If the market gaps, the position can close at a worse level than the one where the platform acted. Whether you can end up owing more than you deposited depends on your account terms and on local rules (see the FAQ below).

## Size the trade from your risk, not from your margin

The more useful way to use this arithmetic is backwards. Decide first what you accept to lose, then work out the size.

Say you accept to lose 1% of the account, 10 USD, on a trade, and your analysis places the stop-loss 20 pips from your entry.

- Risk per pip allowed: 10 USD ÷ 20 pips = 0.50 USD per pip.
- At about 10 USD per pip per lot, that is 0.05 lot.
- Position value: about 5,500 USD. Effective leverage: 5.5 : 1.
- Margin needed at 30:1: about 183 USD, which fits comfortably.

Leverage played no part in choosing the size. It only decided whether the platform would allow it. That is the habit worth building: **risk amount, then stop distance, then lot size, and only then check the margin.**

The same logic explains why a bonus credit can be mistaken for money you own. It boosts margin, it cannot be used to cover losses or drawdown, and you should judge your room from your own funds (see [forex bonus explained](/en/forex-bonus-explained.html)).

## What regulators have said

Because leverage can magnify losses quickly, some regulators limit it for retail clients.

- In March 2018, the European Securities and Markets Authority (ESMA) announced measures for retail CFD trading in the EU. They included leverage limits from 30:1 (major currency pairs) down to 2:1 (cryptocurrencies), a margin close-out rule at 50% of the minimum required margin, and negative balance protection on a per-account basis.
- In the same announcement ESMA said that analyses by national regulators across the EU showed that **74% to 89% of retail CFD accounts typically lose money**, with average losses per client ranging from 1,600 to 29,000 euros. This figure is from 2018 and refers to retail CFD accounts in the EU.

These are EU rules and EU data. Other countries and brokers have different rules, including different leverage limits and protections. Which rules apply to you depends on the legal entity that opens your account and on where you live, which is covered in [how to open and verify a trading account safely](/en/open-and-verify-trading-account.html).

## Seven habits that reduce leverage mistakes

These are practices educators commonly teach. They do not remove risk.

1. Decide the **maximum you accept to lose on one trade** before you open it, and size from that figure.
2. Use a **stop-loss** and know where it is. Margin is not a plan.
3. Calculate your **effective leverage** before you trade.
4. Keep a large share of equity as **free margin.** Adding to a losing position uses it up quickly.
5. Be careful around **major news releases** and market open and close, when prices can move fast and spreads can widen.
6. Practise on a **demo account** first. Demo results do not carry real-money pressure.
7. Never trade with money you cannot afford to lose, such as rent, savings for family needs or borrowed money.

## Frequently asked questions

**What is leverage in forex?**
A ratio that lets you open a position larger than your deposit. At 30:1, a deposit of 1 unit can support about 30 units of position value.

**Is higher leverage better?**
No. It lowers the margin per position but makes it easier to open a position that is too large. Risk is set by lot size and stop-loss distance.

**Does leverage change how much I make or lose per pip?**
No. That depends on lot size. Leverage changes the margin reserved.

**What is margin in forex?**
A deposit the broker holds while your position is open. It is released when the position closes, adjusted for profit or loss. It is not a fee. Spread, commission and swap are separate costs.

**What is a margin call?**
A warning level set by the broker when margin level falls too low. Many platforms stop new trades at that point, and some send a message.

**What is a stop-out?**
The level at which the platform closes positions automatically to stop losses growing.

**What happens if I ignore a margin call?**
If losses continue and margin level reaches the stop-out level, positions can be closed automatically. In a fast market this can happen within minutes.

**Can I lose more than I deposit?**
It depends on the broker, the account terms and the rules where you live. Some regulators require negative balance protection for retail clients, as the ESMA measures above do. Read your account terms before trading.

**What leverage should a beginner use?**
No ratio fits everyone. Start from the amount you can afford to lose and work out position size from that. Lower effective leverage leaves more room for error.

**How do I calculate required margin?**
Position value divided by leverage. A 110,000 USD position at 500:1 needs about 220 USD, and at 30:1 about 3,667 USD.

## Quick glossary

| Term | One-line definition |
|---|---|
| Leverage | Ratio that lets you open a position larger than your deposit |
| Margin | Deposit held back by the broker to keep a position open |
| Lot | Standard unit of trade size; 1 standard lot is 100,000 units of the base currency |
| Pip | The usual smallest quoted price step for most pairs (0.0001 for EUR/USD; 0.01 for most JPY pairs) |
| Equity | Balance plus floating profit or loss |
| Free margin | Equity minus used margin |
| Margin level | Equity ÷ used margin × 100 |
| Margin call | Warning level set by the broker |
| Stop-out | Level at which positions are closed automatically |
| Effective leverage | Total position value ÷ equity |
| Stop-loss | Order that closes a position at a set loss level; gaps and slippage can affect the fill |

## Where to read the official conditions

Each broker sets its own leverage rules and margin call and stop-out levels. Read the account conditions published by your broker before you trade. For WeGolden, the published account and leverage page is [wegolden.com/account](https://wegolden.com/account/) (English) and [wegolden-mena.com/account-leverage](https://wegolden-mena.com/account-leverage/) (Arabic). The terms that apply to you are always those in your client agreement and on the broker's official pages.

## Risk warning

Trading forex and CFDs on margin carries a high level of risk and may not be suitable for all investors. Leverage can work against you as quickly as it works for you, and you may lose all of your invested capital. The numbers in this article are illustrations, not forecasts or promises of any result. Past performance is not a reliable indicator of future results. Never trade with money you cannot afford to lose, and seek independent advice if you are unsure. WeGolden's services are not offered in restricted jurisdictions.

Tags: #WeGolden #WeGoldenMENA
