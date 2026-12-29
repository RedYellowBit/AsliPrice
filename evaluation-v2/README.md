# Checkout benchmark update · 25 December 2026

**The fixes recovered both missed decisions in the original 15 pairs. Fresh pair accuracy stayed at 5/7.** Neither version selected an incorrect winner on the fresh pairs. Both withheld two decisions that could have been made. The new evidence display retained more restrictions, but it cannot establish whether a shopper meets them.

## What changed

1. Detected multiple thresholds and spend tiers require clarification. Kotak811's contradictory ₹299 boundary now blocks comparison. Both Axis and Yes Bank slabs are flagged separately. The Axis screenshot can no longer apply the ₹3,500 lower cap at ₹100,000 and overstate the payable amount by ₹2,500.
2. Evidence matching now tolerates wrapping and joined fragments, returns source clauses with their exclusion context and filters common image descriptions. All 15 previously lost summaries are nonempty. One original marker remains absent (MobiKwik, ID 24). A marker is only a keyword check. Longer evidence excerpts can increase this score without capturing every restriction.
3. A narrow set of reward-size questions can leave cashback unknown while comparing amounts due. The original IDBI/BHIM pair now shows ₹1,050 versus ₹1,200. Questions involving eligibility, charges or spend still block. Tiered and mixed benefits are unsupported.

## Paired results

| Metric | Original before | Original after | Fresh before | Fresh after |
| --- | ---: | ---: | ---: | ---: |
| Pair decision including review | 13/15 | 15/15 | 5/7 | 5/7 |
| Decidable pairs, including no instant savings | 10/11 | 11/11 | 4/6 | 4/6 |
| Required review, pairs | 3/4 | 4/4 | 1/1 | 1/1 |
| Required review, individual offers | 3/5 | 5/5 | 2/2 | 2/2 |
| Correct checkout result with known inputs | 24/25 | 25/25 | 10/13 | 10/13 |
| Correct delayed reward or variable designation | 5/6 | 6/6 | 3/4 | 3/4 |
| Exact single-rule extraction | 26/26 | 26/26 | 11/13 | 11/13 |
| Eligibility evidence includes reference keyword | 13/30 | 29/30 | 6/15 | 15/15 |

We scored each offer separately even if its partner was blocked. A missing decision counts as a miss on a solvable case. This differs from the original report's 21/21 displayed checkout outcomes. Extraction checks type, timing, amount, cap, minimum, boundary and fee. It excludes contradictory, mixed and tiered offers. The calculator-only result with manually correct inputs in the original report was already 25/25.

**Remaining failures.** On fresh ID 9 the model interpreted a flat 8% rate as a rupee discount with unknown value. For ID 14 it put a ₹125 bus discount into the cap and missed the explicit absence of a minimum. Both outcomes prompted review. Standalone ID 15 raised a question about a possible fee as well as the uncertain cashback amount. The safe response was to ask, but the reference shopper knew there was no extra fee, so it counts as a checkout and reward miss. No holdout answers or application rules were changed after testing.

## Latency and cost

The old and new versions share exactly the same OCR and model responses. The unchanged cloud stage ran once per new image. No second cloud timing was measured.

| Measurement | Original 30 | Fresh 15 |
| --- | ---: | ---: |
| Observed image median / p95 | 2.326 / 2.543 s | 2.343 / 2.537 s |
| Local scoring median per offer before → after | 2.7 → 14.8 µs | 2.6 → 16.8 µs |
| Estimated API cost for recorded inputs | ₹15.066 historical | ₹7.539 new |
| Additional API cost for paired replay | ₹0 | ₹0 |

Local times include normalization, calculation and field checks, median of 100 batch means after 10 warmups. They are machine-dependent. Original timing used browser fetch, fresh timing used local HTTP. Comparing those network medians cannot isolate the effect of a code change. Fresh concurrent pair median was 2.356 s. [Sarvam rates](https://www.sarvam.ai/api-pricing) used were ₹0.50 per page plus ₹10 / ₹0.25 / ₹25 per million uncached input / cached input / output tokens. Fresh usage was 15 pages, 1,261 uncached input, 2,880 cached input and 1,011 output tokens. No billing statement was inspected.

## Evidence and reproduction

The [original snapshot](https://github.com/RedYellowBit/AsliPrice/tree/a886fd1a6814a51f1fc9922298029e52c5757719/evaluation) is tagged benchmark-v1. Its evaluation tree remains b7a3edeea8abf44f275ba66cfa5f59e9a7ad722b. Fixes were committed at d89a585. [Independent labels](gold.csv), [source URLs and excerpt boundaries](inputs/sources.json), [images](inputs/), [protocol](protocol.md) and [hashes](freeze.json) were committed at 944db6f before inference. The 15 new historical offers use previously untested source URLs. They are retailer text excerpts rendered in Chrome, not shopper phone screenshots. Eight are from one EaseMyTrip promotion. A single evaluator labelled them before inference. Shopper context is hypothetical and no cross-merchant availability is implied.

[Raw observations](observed.jsonl) · [Case results](results.csv) · [Metrics](results.json). All 22 paired outcomes were checked against the built browser UI at 360 px with recorded responses. Standalone ID 15 was assessed through the calculator only. No synthetic cases entered the benchmark.

Use a separate checkout of [fb17e18](https://github.com/RedYellowBit/AsliPrice/tree/fb17e18d63bbe8fdc27dbe607301238aa1ecb7d1) with the **benchmark-v1** tag available. The source hashes are specific to that revision. With Node 26, Chrome and Git, run these commands in PowerShell from that checkout's root. Offline replay writes separate replay files.

```powershell
npm ci
npm test
npm run build
git archive --format=zip -o node_modules/v1.zip benchmark-v1 -- terms.mjs money.ts
Expand-Archive -LiteralPath node_modules/v1.zip -DestinationPath node_modules/.qa/v1
Set-Location evaluation-v2
node compare.mjs
node browser.mjs
```

For a new paid trial from this directory, supply a local key in the repository's .env and run `node --env-file=../.env collect.mjs` then `node compare.mjs rerun.jsonl rerun`. The collector uses port 5189 and refuses to overwrite a trial. The browser script verifies the saved observations. Public merchant pages can change. Use the frozen images to reproduce these cases.
