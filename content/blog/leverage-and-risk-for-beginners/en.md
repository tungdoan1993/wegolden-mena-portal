---
title: "Leverage and Risk for Beginners: How Margin Really Works"
slug: leverage-and-risk-for-beginners
lang: en
date: 2026-11-30
description: "Plain-English guide to leverage, margin, margin call and stop-out, with a worked example showing why position size, not the leverage ratio, sets your risk."
excerpt: "Leverage lets you control a larger position with a small deposit, and it magnifies losses as well as gains. Learn margin, margin call and stop-out with one worked example."
category: forex-basics
tag: Education
minutes: 8
hero_alt: "Illustration of a balance scale weighing a small deposit against a larger trading position"
sources:
  - title: "ESMA agrees to prohibit binary options and restrict CFDs to protect retail investors (press release, 27 March 2018)"
    url: "https://www.esma.europa.eu/press-news/esma-news/esma-agrees-prohibit-binary-options-and-restrict-cfds-protect-retail-investors"
    accessed: 2026-11-28
---

Leverage is one of the first words every new forex trader hears, and one of the most misunderstood. Brokers show it as a ratio such as 30:1 or 500:1, and beginners often read it as "how much I can make". It is better read as "how much exposure the platform will let me take on". This article explains leverage and margin step by step, with one worked example, so you can explain it to a client or understand it before you place a trade.

This is general education. It is not trading advice and it does not describe any specific broker's conditions.

## In one minute

- **Leverage** lets you open a position that is larger than the money in your account. A ratio of 30:1 means each 1 unit of your money can support about 30 units of position value.
- **Margin** is the part of your account the broker sets aside to keep that position open. It is a deposit held back, not a fee.
- Leverage **magnifies losses and gains by the same logic**. A small price move against a large position can remove a large share of your account.
- **Position size (lots) and your stop-loss decide your real risk**, not the leverage ratio printed on your account.
- When losses reduce your free margin too far, the platform can issue a **margin call** and then **close positions automatically (stop-out)**. The exact levels differ from broker to broker.

## 1. What leverage is

When you trade forex or CFDs, you do not pay the full value of the position. You deposit a fraction of it as margin, and the broker allows you to control the rest.

Example of the idea (illustrative): with leverage of 30:1, a position worth 6,000 USD needs about 200 USD of margin (6,000 ÷ 30). With 500:1, the same position needs about 12 USD (6,000 ÷ 500).

Higher leverage therefore means **less margin per position**. It does not mean a higher chance of profit. It means that you are able to open a bigger position with the same deposit, and a bigger position changes in value faster.

## 2. The five numbers on your trading platform

Your platform shows a row of account figures. Learn these five.

| Term | Meaning | How it is calculated |
|---|---|---|
| Balance | Your deposits plus the results of **closed** trades | Does not change while a trade is open |
| Equity | The live value of your account, including open profit or loss | Balance + floating profit or loss |
| Used margin | Money set aside for your open positions | Position value ÷ leverage |
| Free margin | What is left to open new trades or absorb losses | Equity − used margin |
| Margin level | A health gauge for the account | Equity ÷ used margin × 100 |

When the market moves against you, **equity falls first**. Used margin stays about the same, so margin level falls.

## 3. A worked example

All numbers below are **illustrations** with an assumed price of 1.1000 for EUR/USD. They are not forecasts and not real market quotes. We use a 1,000 USD account.

**Position A: 0.10 lot (a small position)**

| Item | Value |
|---|---|
| Position value | 0.10 lot = 10,000 EUR ≈ 11,000 USD |
| Margin at 30:1 | about 367 USD |
| Margin at 100:1 | about 110 USD |
| Margin at 500:1 | about 22 USD |
| Profit or loss per pip | about 1 USD |
| Loss if price moves 100 pips against you | about 100 USD (10% of the account) |

**Position B: 1.00 lot (a large position for this account)**

| Item | Value |
|---|---|
| Position value | 1.00 lot = 100,000 EUR ≈ 110,000 USD |
| Margin at 500:1 | about 220 USD (so the platform may allow it) |
| Profit or loss per pip | about 10 USD |
| Loss if price moves 100 pips against you | about 1,000 USD (100% of the account) |
| Margin level when opened | 1,000 ÷ 220 ≈ 455% |

Now assume a broker that issues a stop-out at a margin level of 50% (an example only; your broker may use another level). Stop-out happens when equity falls to 50% of used margin, that is 110 USD. The account can lose about 890 USD first. At 10 USD per pip, that is about **89 pips**, which is a distance the market can cover quickly in fast conditions, such as around major news.

What this shows:

1. The leverage ratio changed the **margin** needed (22 USD, 110 USD or 367 USD for Position A). It did **not** change the profit or loss per pip. That depends on lot size.
2. Position B was only possible because high leverage kept the required margin low. The platform said "yes", but the account had very little room for error.
3. The word that matters is **effective leverage**: total position value ÷ your equity. Position A is about 11:1. Position B is about 110:1. This is the number that tells you how exposed you are.

## 4. Margin call and stop-out

These two terms describe what the platform does when losses use up your free margin.

- **Margin call:** a warning level. Many platforms stop you from opening new trades once margin level reaches it. Some brokers also send a message.
- **Stop-out:** the level at which the platform closes positions automatically, often starting with the largest losing position, to prevent your losses from growing further.

The levels are set by each broker and can differ by account type. Common examples are 100% for margin call and 50% for stop-out, but you must check the figures published for your own account. Do not assume.

## 5. What regulators have said

Because leverage can amplify losses quickly, some regulators restrict it for retail clients.

- In March 2018, the European Securities and Markets Authority (ESMA) announced measures for retail CFD trading in the EU. They included leverage limits from 30:1 (major currency pairs) down to 2:1 (cryptocurrencies), a margin close-out rule at 50% of the minimum required margin, and negative balance protection per account.
- In the same announcement ESMA said that analyses by national regulators across the EU showed that **74% to 89% of retail CFD accounts typically lose money**, with average losses per client ranging from 1,600 to 29,000 euros. This figure is from 2018 and refers to retail CFD accounts in the EU.

These are rules and data for the EU. Other countries and brokers may have different rules, including different leverage limits and different protections. This is why it matters to read the conditions of the account you actually open.

## 6. Seven habits that reduce leverage mistakes

These are risk-management practices that educators commonly teach. They do not remove risk.

1. Decide the **maximum amount you accept to lose on one trade** before you open it, and size the position from that amount, not from the margin the platform allows.
2. Use a **stop-loss** and know where it is. Margin is not a plan.
3. Calculate your **effective leverage** before you trade.
4. Keep a large share of your equity as **free margin**.
5. Be careful around **major news releases** and market open and close, when prices can move fast and spreads can widen.
6. Practise on a **demo account** first. Note that demo results do not include real-money pressure.
7. Never trade with money you cannot afford to lose, such as rent, savings for family needs or borrowed money.

## 7. Frequently asked questions

**Is higher leverage better?**
No. Higher leverage lowers the margin needed per position, but it makes it easier to open a position that is too large. Your risk is set by lot size and stop-loss distance.

**Does leverage change how much I make or lose per pip?**
No. Profit or loss per pip depends on the position size in lots. Leverage changes the margin the platform reserves.

**Is margin a fee?**
No. It is a deposit held while the position is open. It is released when the position closes, adjusted for profit or loss. Trading costs such as spread, commission and swap are separate.

**What happens if I ignore a margin call?**
If losses continue and margin level reaches the stop-out level, the platform can close positions automatically. This can happen quickly in a fast market.

**Can I lose more than I deposit?**
It depends on the broker, the account terms and the rules in your jurisdiction. Some regulators require negative balance protection for retail clients (for example, the ESMA measures mentioned above). Check the terms of your account before you trade.

**What leverage should a beginner use?**
There is no ratio that is right for everyone. Start from how much you can afford to lose and work out position size from that. Lower effective leverage gives more room for error.

## 8. Quick glossary for training use

| Term | One-line definition |
|---|---|
| Leverage | Ratio that lets you open a position larger than your deposit |
| Margin | Deposit held back by the broker to keep a position open |
| Lot | Standard unit of trade size; 1 standard lot is 100,000 units of the base currency |
| Pip | The usual smallest quoted price step for most currency pairs (for example 0.0001 for EUR/USD; 0.01 for most JPY pairs) |
| Equity | Account balance plus floating profit or loss |
| Free margin | Equity minus used margin |
| Margin level | Equity ÷ used margin × 100 |
| Margin call | Warning level set by the broker |
| Stop-out | Level at which positions are closed automatically |
| Effective leverage | Total position value ÷ equity |
| Stop-loss | Order that closes a position at a set loss level (it can be affected by gaps and slippage) |

## Where to read the official conditions

Each broker sets its own leverage rules, margin call and stop-out levels. Before you trade, read the account conditions published by your broker. For WeGolden, the published account and leverage page is [wegolden.com/account](https://wegolden.com/account/) (English) and [wegolden-mena.com/account-leverage](https://wegolden-mena.com/account-leverage/) (Arabic). The terms that apply to you are always those in your client agreement and on the broker's official pages.

## Risk warning

Trading forex and CFDs on margin carries a high level of risk and may not be suitable for all investors. Leverage can work against you as quickly as it works for you, and you may lose all of your invested capital. The numbers in this article are illustrations, not forecasts or promises of any result. Past performance is not a reliable indicator of future results. Never trade with money you cannot afford to lose, and seek independent advice if you are unsure. WeGolden's services are not offered in restricted jurisdictions.
