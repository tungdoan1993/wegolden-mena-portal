---
title: "Position Sizing and Stop-Loss in Forex: How to Calculate Lot Size From Your Risk"
meta_title: "Position Sizing and Stop-Loss: How to Calculate Lot Size"
slug: position-sizing-and-stop-loss
lang: en
date: 2026-11-30
description: "Position sizing and stop-loss in forex: fix your risk per trade, calculate lot size from stop distance and pip value, with two worked examples."
excerpt: "Most beginners choose a lot size first and a stop-loss second. This guide reverses the order: fix the money you accept to lose, place the stop where the idea fails, then calculate the lot size."
category: trading-techniques
tag: Risk management
hashtags: ["#WeGolden", "#WeGoldenMENA"]
minutes: 13
hero: images/hero.webp
hero_alt: "Gold candlesticks stepping down towards a dashed horizontal stop line, with a bracket measuring the distance, on a black background"
sources:
  - title: "Investor.gov (US SEC Office of Investor Education): Stop Order"
    url: "https://www.investor.gov/introduction-investing/investing-basics/glossary/stop-order"
    accessed: 2026-11-30
  - title: "ESMA: ESMA agrees to prohibit binary options and restrict CFDs to protect retail investors (press release, 27 March 2018)"
    url: "https://www.esma.europa.eu/press-news/esma-news/esma-agrees-prohibit-binary-options-and-restrict-cfds-protect-retail-investors"
    accessed: 2026-11-30
  - title: "Alpari: Position sizing and the 1% rule (education page)"
    url: "https://alpari.com/en/learn/risk-management/risk-and-position-sizing/"
    accessed: 2026-11-30
---

Ask a beginner how big their last trade was and you usually get a lot size: 0.10, or 0.50, or "as much as the account allowed". Ask where the stop-loss was and the answer often comes second, and sometimes it was added afterwards to make the trade feel safer. Position sizing and stop-loss work properly only in the opposite order. First you decide how much money you accept to lose if you are wrong. Then you place the stop where the trade idea has clearly failed. Only then does arithmetic tell you the lot size.

This guide shows that arithmetic with two worked examples, a small-account problem that catches many people, and an honest section on what a stop-loss cannot do. It is general education, not trading advice, and it does not describe any particular broker. All prices and results are illustrations.

## In one minute

- **Risk per trade** is the money you lose if the stop-loss is hit. Many educators use a small fixed share of the account, often 1% to 2%, as a reference point. It is a starting convention, not a recommendation.
- **The stop-loss goes where the idea fails,** measured on the chart, not where it suits the lot size you want.
- **Lot size is the output:** risk amount ÷ (stop distance in pips × pip value per lot). A wider stop means a smaller lot size, so the money at risk stays the same.
- **Round the lot size down,** never up, and check the real loss at the rounded size.
- **A stop-loss is a plan, not a guarantee.** Gaps, slippage and spread can make the real loss larger than planned.

## Position sizing and stop-loss: the formula, one step at a time

Position sizing answers one question: how big can this trade be so that, if my stop is hit, I lose the amount I decided on and no more?

**Lot size = risk amount ÷ (stop distance in pips × pip value per lot)**

Three inputs go in.

1. **Risk amount.** Account equity × risk percentage. On a 2,000 USD account at 1%, that is 20 USD.
2. **Stop distance in pips.** The distance from your entry to your stop price, divided by the pip size (0.0001 for most pairs, 0.01 for most yen pairs).
3. **Pip value per lot.** What a one-pip move is worth on one standard lot, in your account currency. On EUR/USD in a US-dollar account it is about 10 USD.

The bottom of the fraction, stop distance × pip value, is the loss on one full lot if the stop is hit. Dividing your risk amount by that figure gives the number of lots that loses exactly your risk amount. It is simply the profit-and-loss formula run backwards: loss = lots × stop distance × pip value, so lots = loss ÷ (stop distance × pip value).

![The position sizing formula as four connected boxes with a worked example: 2,000 USD equity, 1 percent risk, 30 pip stop, 10 USD pip value, result about 0.06 lot](images/position-size-formula-en.webp)

## Worked example 1: EUR/USD

A trader has 2,000 USD of equity and accepts a 1% risk per trade. The idea is to buy EUR/USD at an assumed 1.1000. On the chart, the idea fails below 1.0970, so the stop goes there.

| Step | Calculation | Result |
|---|---|---|
| Risk amount | 2,000 × 1% | 20 USD |
| Stop distance | (1.1000 − 1.0970) ÷ 0.0001 | 30 pips |
| Loss on one full lot at the stop | 30 × 10 USD | 300 USD |
| Lot size | 20 ÷ 300 | 0.0667 lot |
| Rounded down to 0.01 | | 0.06 lot |
| Real loss if the stop is hit | 0.06 × 30 × 10 USD | 18 USD (0.9%) |

Rounding up to 0.07 lot would give a loss of 21 USD, which is 1.05% and more than the plan. That is why the rule is to round down.

Now check what the position does to the account. 0.06 lot is 6,000 EUR, about 6,600 USD of exposure, so effective leverage is about 3.3 : 1 on 2,000 USD of equity. At 30:1 it needs about 220 USD of margin; at 500:1 about 13 USD. Notice that the leverage ratio changed the margin and nothing else: the 18 USD at risk is the same either way. This is the point developed in [leverage in forex explained](/en/leverage-and-risk-for-beginners.html), and the reason risk is sized first and margin is only checked afterwards.

## Same risk, different stops

The most useful thing to see once is what happens to the lot size when the stop distance changes and the risk stays fixed. Here is the same 2,000 USD account and the same 20 USD of risk on EUR/USD with five different stops.

| Stop distance | Calculation | Lot size | Rounded down | Loss at the stop |
|---|---|---|---|---|
| 10 pips | 20 ÷ (10 × 10) | 0.20 | 0.20 | 20 USD |
| 20 pips | 20 ÷ (20 × 10) | 0.10 | 0.10 | 20 USD |
| 30 pips | 20 ÷ (30 × 10) | 0.067 | 0.06 | 18 USD |
| 50 pips | 20 ÷ (50 × 10) | 0.04 | 0.04 | 20 USD |
| 100 pips | 20 ÷ (100 × 10) | 0.02 | 0.02 | 20 USD |

A wider stop does not mean a bigger loss. It means a smaller position. The reverse is the beginner's trap: wanting a bigger lot size and so squeezing the stop to 10 pips, a distance that ordinary price movement can reach before the idea has had any chance to work. Stops placed too tight are often hit by noise, and the trade that "would have worked" is closed for a loss.

![Horizontal bars showing lot size falling from 0.20 to 0.02 as the stop distance widens from 10 to 100 pips, with the loss at the stop staying near 20 USD](images/same-risk-different-stops-en.webp)

Where should the stop go? There is no formula that answers this, because it depends on the idea. Common reference points are just beyond a recent swing low for a buy or swing high for a sell, or beyond a price level the idea relies on. Some traders measure typical price movement with a volatility indicator and set the distance as a multiple of it. Whatever the method, the stop is chosen first, from the chart, and the lot size follows.

## Worked example 2: a pair that is not quoted in US dollars

The "10 USD per pip" shortcut works only when the quote currency is your account currency. For USD/JPY, a pip is 0.01 and the profit is earned in yen, so it needs converting.

Assume USD/JPY at 150.00 (illustrative). One standard lot is 100,000 USD. One pip is worth 0.01 × 100,000 = 1,000 yen, which at 150.00 is about 6.67 USD.

The same 2,000 USD account risks 20 USD with a 40-pip stop.

- Loss on one full lot at the stop: 40 × 6.67 = about 267 USD.
- Lot size: 20 ÷ 267 = 0.075 lot, rounded down to 0.07.
- Real loss at the stop: 0.07 × 40 × 6.67 = about 18.7 USD.

Two cautions. The pip value moves with the exchange rate, so recompute it when the rate changes materially. And contract sizes differ between instruments and between brokers: for gold, indices, oil or crypto CFDs, read the contract specification your broker publishes instead of assuming a lot is 100,000 units.

## The small-account problem

Position sizing has a floor. Most platforms have a smallest tradable size, commonly 0.01 lot, which on EUR/USD is worth about 0.10 USD per pip. On a small account, the formula can ask for a position smaller than the platform allows.

Take a 1,000 USD account with a 1% risk, which is 10 USD.

| Stop distance | Formula says | Smallest allowed | Real loss at the stop | Share of account |
|---|---|---|---|---|
| 40 pips | 0.025 lot | 0.02 lot (rounded down) | 8 USD | 0.8% |
| 100 pips | 0.010 lot | 0.01 lot | 10 USD | 1.0% |
| 150 pips | 0.0067 lot | 0.01 lot (cannot go lower) | 15 USD | 1.5% |

At a 150-pip stop the formula wants a position the platform does not offer. The only way to trade it is to accept 1.5% of the account at risk, which breaks the plan. The honest answers are to pass on that trade, to look for a setup with a closer stop, or to find out whether your account offers smaller sizes. Raising the lot size to the minimum and hoping is not on the list.

## Add up the risk across open trades

The 1% rule applies to one trade. Your account faces the total.

Three trades risking 1% each put up to 3% of the account at risk at the same time. If the trades are unrelated, they are unlikely to fail together. But EUR/USD long, GBP/USD long and AUD/USD long are three positions with the same underlying bet, a weaker US dollar, and one piece of news can hit all three stops within minutes.

Practical habits that follow from this:

- Keep a written cap on **total open risk**, for example 2% to 3% of equity (an illustration, not a recommendation).
- Before opening a position, ask whether it adds to an exposure you already have.
- Size from **equity**, not from the balance you started the day with: floating losses on open trades have already reduced what you can afford to lose.
- If your account carries bonus credit, size from your own funds, not from a total that includes the credit. The bonus cannot be used to cover losses or drawdown (see [forex bonus credit vs equity](/en/forex-bonus-explained.html)).

## Why a small fixed share protects you

Small percentages look timid until you see how losses compound. The arithmetic of recovery is not symmetrical: a loss needs a larger gain to get back to the starting point.

| Account falls by | Gain needed to recover |
|---|---|
| 10% | 11.1% |
| 20% | 25% |
| 30% | 42.9% |
| 50% | 100% |

(Gain needed = loss ÷ (1 − loss).)

Ten losing trades in a row at 1% risk, each sized from the current equity, take an account down about 9.6%, which needs a gain of about 10.6% to recover. Ten losing trades in a row at 10% risk take it down about 65%, which needs a gain of about 187%. No method avoids losing streaks, and a long enough sequence of trades will include one. A fixed small share makes a losing streak survivable. Because the percentage applies to current equity, the position also shrinks automatically as the account shrinks.

![Four bars showing the gain needed to recover from losses of 10, 20, 30 and 50 percent of an account: 11.1, 25, 42.9 and 100 percent](images/recovery-needed-en.webp)

## What a stop-loss cannot do

A stop-loss is an order to close a position when price reaches a level. It is useful and it is limited. Know the limits before you rely on it.

**It is not a guaranteed price.** Investor.gov, the US SEC's investor education site, describes a stop order as becoming a market order once the stop price is reached, so the execution price may differ from the stop price, especially in a fast-moving market. That page is about stocks, but the mechanism is the same on a forex or CFD platform.

**Gaps.** Between the Friday close and the Sunday open, or after a major announcement, price can jump over your stop level. The order then fills at the first available price beyond it. Holding a position through a major release or over a weekend carries this risk, and the formula does not see it.

**Slippage.** Even without a gap, a fast market can fill you a few pips beyond the stop. Illustration: on example 1, a 36-pip fill instead of 30 pips turns an 18 USD loss into about 21.6 USD, which is 1.08% instead of 0.9%.

**Spread and costs.** Spread, commission and swap are not in the formula. On most platforms a buy position's stop is triggered by the bid price, so the spread sits inside the distance you are paying for. Add a pip or two of cost to your expected loss, especially on short stops where costs are a large share of the distance.

**It is not the same as a stop-out.** A stop-loss is your order and your level. A stop-out is the broker's platform closing positions automatically when margin level falls too low (explained in [the leverage guide](/en/leverage-and-risk-for-beginners.html)). If you rely on stop-out as your stop, you have no plan.

**Moving it is a decision about risk.** Pulling a stop further away after the trade goes against you raises the loss you have accepted without changing the position size. If a stop needs to move, it should move in the direction of the trade, to reduce risk, and only according to rules you wrote down beforehand. Stops kept "in your head" do not close anything while you are away from the screen.

**Protection against owing more than you deposited depends on where you live.** ESMA's 2018 measures for retail CFD clients in the EU include negative balance protection on a per-account basis and a margin close-out at 50% of the minimum required margin. Other jurisdictions and brokers differ, so check your account terms. The same ESMA announcement reported that analyses by national regulators found 74% to 89% of retail CFD accounts typically lose money. A position-sizing rule makes losses smaller and more predictable; it does not change that background.

## Common mistakes

- **Choosing the lot size first** and fitting the stop around it.
- **Reusing a lot size from a previous trade,** although the stop distance is different this time.
- **Using "10 USD per pip" on every pair** and every account currency.
- **Rounding up** to the next lot step.
- **Increasing size after a loss** to win it back. This is the opposite of a fixed share: it makes the next loss larger at the moment the account is smaller.
- **Sizing from margin,** or from how much the platform will let you open.
- **Forgetting that several trades share the same risk,** as in the three dollar-linked pairs above.
- **Skipping the written plan.** If you cannot state the entry, the stop, the risk amount and the lot size before you send the order, the trade is not ready.

## A five-line pre-trade check

| Line | Write down |
|---|---|
| 1 | Entry price and the stop price where the idea fails |
| 2 | Stop distance in pips |
| 3 | Risk amount in money (equity × your fixed percentage) |
| 4 | Lot size, rounded down, and the real loss at that size |
| 5 | Total open risk after this trade, and margin level after it |

Practise the five lines on a demo account first. Demo trading carries no real-money pressure, so it tests the arithmetic and the habit, not your nerves.

## Frequently asked questions

**What is position sizing in forex?**
Deciding how many lots to trade so that the loss at your stop-loss equals a risk amount you chose in advance.

**How do I calculate lot size from a stop-loss?**
Lot size = risk amount ÷ (stop distance in pips × pip value per lot). With 20 USD of risk, a 30-pip stop and about 10 USD per pip per lot on EUR/USD, that is 0.067 lot, rounded down to 0.06.

**What is the 1% rule in forex?**
A convention of risking about 1% of the account on one trade. Alpari's education page, for example, calls 1% the convention most commonly quoted. It is a reference point, not a rule. The right figure depends on your finances, strategy and tolerance for losses, and for some people it is lower.

**Should the stop-loss be fixed in pips?**
No. A stop should sit where your trade idea is proven wrong. A fixed pip distance for every pair and every day ignores how much the market is moving. Choose the stop first, then size the position to it.

**Does a wider stop-loss mean I lose more?**
Not if the position size shrinks to match. With the same risk amount, a wider stop means fewer lots, so the loss at the stop stays the same.

**Does leverage change my lot size?**
No. Leverage changes the margin the platform reserves. Lot size comes from your risk amount and your stop distance. Margin is only a check that the position fits.

**What if the formula gives a lot size below 0.01?**
Then the trade cannot be taken at your chosen risk on that platform. Pass on it, find a closer stop, or check whether smaller sizes are available. Do not round up and accept the larger risk.

**Can a stop-loss fail?**
It can fill at a worse price than planned during gaps or fast markets, and it does not protect a position if the order was never placed. It limits losses in normal conditions; it does not cap them in every condition.

**How much of my account should I risk in total across open trades?**
There is no universal number. Many people set a written cap on total open risk, a small multiple of their per-trade percentage, and count trades on related instruments as one bet.

**Should I use the balance or the equity to calculate risk?**
Equity. It includes floating profit and loss on open trades, so it reflects what you can actually afford to lose right now.

## Quick glossary

| Term | One-line definition |
|---|---|
| Position sizing | Choosing the lot size so the loss at the stop equals a pre-set risk amount |
| Risk amount | Money you accept to lose on one trade: equity × risk percentage |
| Stop-loss | Order that closes a position when price reaches a set level |
| Stop distance | Pips between entry and stop price |
| Pip value | Value of a one-pip move for one lot, in your account currency |
| Lot step | Smallest increment of trade size the platform allows |
| Slippage | Difference between the expected and actual execution price |
| Gap | Price jump with no trading in between, often over a weekend or after news |
| Total open risk | Sum of the money at risk across all open trades |
| Effective leverage | Total position value ÷ equity |

## Risk warning

Trading forex and CFDs on margin carries a high level of risk and may not be suitable for all investors, and you may lose all of your invested capital. A stop-loss and a position-sizing rule can limit losses but do not guarantee any result: stops can fill at worse prices, and no method removes the risk of loss or promises a profit. The figures in this article are illustrations, not forecasts or recommendations of any risk percentage. Past performance is not a reliable indicator of future results. Never trade with money you cannot afford to lose, and seek independent advice if you are unsure. Services may not be available in every country.

Tags: #WeGolden #WeGoldenMENA
