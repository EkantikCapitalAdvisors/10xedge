# Content lock — Ekantik Ascent, 10× as fast as possible (`/`)

**Source of truth:** the *Ekantik Ascent — 10x Experiment Charter*, dated 9 November 2026,
plus the operator's answers of 11 November 2026 to its SET items. Both are recorded in
`_build/figures.json → experiment`. Where this page and the charter disagree, the
charter wins and the page is wrong.

It is a different engine from the ES-futures record on `/program/`. No figure crosses
between the two pages, and the root page carries no reference to the futures edge
(operator, 10 November 2026). `/program/` is still built and old deep links such as
`/#capacity` still forward to it.

## Changes of 26 November 2026 (operator)

| Change | On the page |
|---|---|
| Label: **10× as fast as possible** | Title, nav mark, H1 "Ekantik Ascent: 10× as fast as possible." |
| Caveat: **it can take one to three years** | Directly under the hero lede: "It could take one to three years, and it may not happen at all", with the stop date. Repeated in Honest odds and the disclosures. The linter fails the page if "as fast as possible" appears in the hero without it |
| Start **1 January 2027**; hard stop **31 December 2029** (operator's choice when asked) | Rules ("End: when the account reaches 10×, or 31 December 2029 at the latest"), kill criteria, badge, rail (day N of 1,096) |
| **No sign-up** | The form, `signup.js`, the Apps Script and the setup note are removed. The gold buttons open the invite `discord.gg/GawjC6ef7t`; the channel link the operator sent (`discord.com/channels/1292090291360104499/1509633961981378710`) sits beside it for existing members, because a channel link alone shows non-members an error. Both open #the-convexity-experiment; checked against the Discord invite API on 26 Nov 2026 |
| The options dashboard is the **historical data for reference** | Record section titled "The reference point", eyebrow "Historical data · demo account". Tiles keep the "Demo ·" prefix; the operator chose to keep the charter's demo label |

The scoreboard now runs to 31 December 2029 with Year 1 / Year 2 / Year 3 marks and
**two pace lines**: 10× in one year (dashed) and 10× in three years (dash-dot). Both are
labelled arithmetic, not a forecast.

**The charter is now out of date.** It still says 1 December 2026 to 30 November 2027,
twelve months. The page no longer cites it by date, and the linter fails the page if it
does. `CHARTER` is a launch gate until the charter is re-dated and countersigned.

## The charter, as the page states it

| Charter | On the page |
|---|---|
| One live account, $3,000 of the founder's own money (the charter's 12 months is superseded, see above) | Hero, rules table |
| "Can the Ascent design compound an account toward 10x its starting capital without breaking its own risk rules? The result is published in full, whatever it is." | Hero lede |
| "The target is a multiple, not a dollar figure." | Headline leads with 10×; scoreboard axis is in multiples; rules section says it in words |
| "10x is the design ceiling, not the expectation. We consider reaching it unlikely." | Hero status line, Honest odds, disclosures |
| Three outcomes; "The only failed experiment is one where a rule is broken." | Honest odds |
| Rules table | Rules, row for row |
| Three kill criteria; ends 30 November 2027 otherwise | Kill criteria |
| Public log: each trade, running record, weekly, monthly broker statement | Public log |
| What this is not (six items) | Its own section, and the disclosures |

### SET items (operator, 11 November 2026)

| Item | Value |
|---|---|
| Instruments | Long options: SPX same-day expiry; single-stock options 7–10 days from expiry |
| Maximum risk per trade | 10% of the account ($300 at the start) |
| Maximum total open risk | 10% of the account |
| Floor | $2,000 |
| Edge check | Expectancy over the last 30 trades turns negative |
| Posting | In real time |

## Decisions that differ from the charter's wording

- **Sign-up.** The charter says every post links to "the free Alpha portal signup". The
  operator chose no sign-up at all (26 Nov 2026): the page links straight to Discord. The
  Alpha portal is not mentioned; the linter fails the page if it, a form or an email
  field appears.
- **"$30,000".** The dollar value of 10× appears only where it is read off a scale: the
  scoreboard and the contracts-by-equity strip. It is never stated as the goal. The
  linter fails the page if it appears in the headline, the title or any other section.

## Three things flagged to the operator, not decided

1. **Sizing below $6,000.** "One contract per $3,000 of account equity", read literally,
   is zero contracts after the first loss. The page says *one contract until equity
   reaches $6,000*. This is a launch gate until confirmed
   (`protocol.sizingBelowStart.verified`).
2. **The demo alerts were not sized to these rules.** 17 of the 37 demo alerts with a
   logged risk put more than $300 at risk. The demo section says so; the count is
   generated from the journal.
3. **The dashboard** calls the same data a "model portfolio", counts four alerts twice
   (43 fills, +$6,629, against a true 39 and +$5,489), and is denominated
   $10,000 → $100,000. The page says "demo" and keeps reconciliation notes beside the
   reference card until the dashboard is fixed at source.

Also for the operator: from $3,000, four maximum-size losses in a row reach the $2,000
floor. The page states this under Honest odds.

## What is generated, and never typed by hand

Everything about the run, the rules' numbers and the demo data comes from
`figures.json → experiment` through `_build/chart.mjs`: the hero rail, the scoreboard
and its tiles, the contracts strip, every number in the rules and kill criteria, the
demo tiles and plot, and the reconciliation notes. To move any of them:

```
node _build/refresh-experiment.mjs            # dry run: what changed at source
node _build/refresh-experiment.mjs --apply    # accept it
node _build/build.mjs && node _build/lint.mjs
```

Until 1 January 2027 the page renders its pre-launch state, whatever the journal
holds. From that date the scoreboard counts only alerts **dated on or after the start**;
an undated journal row can never appear on it.

## Demo data is labelled demo everywhere

A charter launch gate, enforced by the linter rather than by a checklist: each of the
four tiles begins "Demo ·", the plot's caption begins "Demo account", a badge sits above
the tiles, the section opens by saying the data is from a demo account, and the demo
figures may not appear in any other section.

## Superseded and removed

The earlier version of this page used the Convexity protocol: the earned-doubling
ladder, the six-trade buffer and revert rules, the daily one-loss rule, the weekly cap,
eight stop conditions, the Expression and Fidelity gates, and a four-scenario table.
None of it is in the charter and none of it is on the page; the linter fails the page
if those terms return. The "$3,000 to $30,000 in one year" headline and every "model
portfolio" description of the experiment are gone for the same reason.

## Demo journal clean-up (26 November 2026)

Done at the operator's decision, in the Accelerator repo (commit `624e302`); the
removed rows are kept in `data/archive/options_trades_removed_2026-11-26.json`.

- The undated copies of O20, O21 and O22 were deleted; the dated rows stay.
- O19: the complete row was kept (risk $640, exit $10.40); the 16 July copy (risk $340) was deleted.
- O34–O38 were deleted: they had no trade date and could not be placed in time.
- O33's risk was set to the full premium, $420.

The journal is now 34 unique, dated alerts (23 wins, 67.6%, net +$4,989, profit
factor 3.40, average +0.53R), and the dashboard and this page count the same rows.
The page's "listed twice" and "no date" notes disappeared on the next refresh, as
designed.

Still true of the journal: O2–O10 carry their import date (3 April 2026), not their
trade date. The page says so.

## Defects found 10 November 2026 (history)

- `options_trades.json` repeats O19, O20, O21, O22.
- O34–O38 have no date; O33 and O34 have no logged risk (average R uses n = 37).
- O2–O10 are dated 3 April 2026 but expire in February and March: an import date.
- Later rows log risk as less than the premium, so the page says "where R is the risk logged".
- `dollar_pl` equals (exit − entry) × 100 on all 18 rows that log an exit price: the
  data is before commissions and fees, and the page says so.
- The accelerator site still describes this Discord channel's experiment as
  "$10K → $100K, as fast as possible, live since June 30, 2026". The charter says one
  live $3,000 account from 1 December 2026. Two public pages should not disagree.
