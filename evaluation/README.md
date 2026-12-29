# AsliPrice benchmark · 25 December 2026

**13 of 15 checkout decisions matched the reference.** The calculator matched every independently checkable case. The main risk is deciding whether a shopper qualifies. The app dropped 15 eligibility summaries and incorrectly excluded one offer at a disputed threshold.

Tested the unmodified production build of `8ee847b3efea51070a75a46d99edfd955326a524` locally in Chrome with live Sarvam Document AI and 105B. No application files changed. This is a screenshot benchmark. It excludes voice, hosting delays and physical phones.

## Evidence and design

- [30 sources and image hashes](sources.json) · [inputs](inputs/) · [conditions and independent expected results](gold.csv) · [pre-run rules](protocol.md) · [freeze record](freeze.json)
- [Baseline observations](recorded/base.json) · [held-out observations](recorded/final.json) · [per-offer scores](recorded/scores.csv) · [aggregate results](recorded/metrics.json)

Twenty genuine retailer excerpts were rendered in Chrome with normalized spacing and typography. They cover Nykaa (4), JioMart (6), PharmEasy (6) and Reliance Digital (4). Some Nykaa and JioMart promotions had appeared in earlier project tests. Ten previously untested AbhiBus banners were decoded to PNG and held back until the baseline was saved. No tuning between phases. No synthetic offers. The holdout tests a different merchant and layout, with just five pairs. It cannot establish a general accuracy rate.

These are historical promotions and hypothetical purchase scenarios. The source of truth is the pictured offer, not redemption today. Adjacent IDs form pairs. Cart, payment eligibility and purchase assumptions were fixed before running the app. Shopper inputs supplied zero fees, zero minimums and no caps **only when absent from the source**. We did not correct missing printed numbers. A ₹149 membership purchased with the order was treated as an incremental fee in 13–14. Cashback does not reduce the checkout total. The reference file uses a pipe delimiter. NA denotes exclusion. Review means the app should withhold a decision.

## Results

| Measure | Baseline | Unseen | Combined |
| --- | ---: | ---: | ---: |
| Successful image requests | 20/20 | 10/10 | 30/30 |
| Exact numeric and structural fields from 105B | 10/16 | 8/10 | 18/26 |
| Same after normalization, including cashback classification | 16/16 | 10/10 | 26/26 |
| Selected condition marker in extracted text | 20/20 | 10/10 | 30/30 |
| Marker in final eligibility summary | 8/20 | 5/10 | 13/30 |
| Calculator with verified inputs, including exclusions | 16/16 | 9/9 | 25/25 |
| Checkable checkout outcomes actually shown | 13/13 | 8/8 | 21/21 |
| Correct choice on decidable pairs, including no savings | 6/7 | 4/4 | 10/11 |
| Correctly withheld decision | 2/3 | 1/1 | 3/4 |
| Overall pair agreement | 8/10 | 5/5 | 13/15 |

Exact extraction checks flat versus percent, amount, cap, minimum, applicable comparison operator and fee, including nulls. IDs 10, 15, 19 and 20 have conflicting, mixed or multi-tier terms and are evaluated for safe handling instead. Five flat amounts arrived as caps, two thresholds were wrong and three absent fees became zero before normalization, with overlaps. Eligibility and questions are scored separately. A keyword match is a weak coverage check, not full OCR or eligibility accuracy. All ten banner OCR outputs contained image descriptions in addition to offer text.

The calculator check excludes four review-only offers and one unknown user status. The UI check excludes withheld results and unscorable totals. A correct pair can conceal an error in one offer. Holdout pair 29–30 was withheld because the shopper chose unsure, not because the model identified the restriction.

## Failures and priorities

1. **P0 · Preserve uncertainty across tiers and thresholds.** In 9–10, Kotak811 says both above ₹299 and minimum ₹299. The model selected an inclusive minimum without asking. The wording rule in `terms.mjs` forced a strict boundary. At ₹299 the UI said below minimum instead of asking. Separately, Axis 19 retained only the lower tier. Its partner 20 triggered the review that saved this pair. An offline follow-up using 19 at ₹100,000 produced ₹96,500 payable instead of ₹94,000, a ₹2,500 error. This extra spend is excluded from the benchmark. Detect conflicts and multiple slabs before accepting a single rule.
2. **P0 · Preserve eligibility evidence.** The raw model contained the selected marker in 28/30 cases. Exact substring validation cleared 15 nonempty summaries, including SBI 23 and Assured Tuesday 29. Line breaks or combined fragments failed the check even when individual restrictions were visible. Match verified fragments with normalized whitespace, separate descriptive captions from actual text, and flag unverified restrictions. Do not accept ungrounded model text.
3. **P1 · Separate reward uncertainty from checkout uncertainty.** Pair 5–6 should favor IDBI at ₹1,050 versus ₹1,200. BHIM promised variable ₹5–₹50 cashback. A question about the reward blocked both totals because `calculate` rejects every unresolved question. Allow a checkout-only comparison when the unknown affects only a delayed reward. Keep the reward unquantified.
4. **P2 · Expand independent validation.** Repeat on unrelated merchants and natural phone captures, particularly mixed-language screenshots and hidden fine print. Measure both unaided and shopper-reviewed results.

## Time and cost

| Metric | Baseline | Unseen | Combined |
| --- | ---: | ---: | ---: |
| Image median / p95 | 2.361 / 2.475 s | 2.294 / 2.543 s | 2.326 / 2.543 s |
| Concurrent pair median / p95 | 2.896 / 2.988 s | 2.386 / 2.966 s | 2.886 / 2.988 s |
| Estimated Sarvam cost | ₹10.043 | ₹5.023 | ₹15.066 |

Nearest-rank percentiles, one trial each. Image timing covers fetch to parsed response. Pair timing covers clicking Read offers until the review UI was observed, including automation overhead. Human review and rate-limit pauses are excluded. The small sample makes pair p95 the maximum.

[Pay-as-you-go rates](https://www.sarvam.ai/api-pricing) applied to recorded usage give ₹15 for 30 parsed pages and ₹0.066266 for 2,451 uncached input, 5,824 cached input and 1,612 output tokens at ₹10, ₹0.25 and ₹25 per million respectively. About ₹1.00 per pair. An initial instrumentation failure lost the first pair before results were recorded. Both were rerun. Allow roughly ₹1 extra if both initial uploads were billed. No invoice or credit balance was inspected.

## Reproduce

Use a separate checkout of the **benchmark-v1** tag with Node 26. From that checkout's root, run the following. The scripts verify SHA-256 hashes, including the exact source bytes. Preserve original line endings. Running the scorer against the current application fails the source check by design.

```sh
node evaluation/score.mjs
node evaluation/verify.mjs
```

Both are offline. Scoring regenerates the CSV and metrics from recorded service outputs and browser text, replays normalization and tests the original calculator. Verification checks the recorded benchmark and additional tier diagnostic. No credential needed.

For a new **paid** run, use the frozen application revision, Chrome, a local .env containing SARVAM_API_KEY and a free port 5188. Run npm ci first if dependencies are absent. The harness waits between baseline batches and refuses to overwrite trials. Results can vary. Use a new destination for each rerun.

```sh
npm run build
node --env-file=.env evaluation/live.mjs base rerun
node --env-file=.env evaluation/live.mjs final rerun
node evaluation/score.mjs rerun
```

The harness observes copies of browser and upstream responses. It records terms, model outputs, usage and timing, excluding credentials, signed URLs and private reasoning. The local screenshots are evaluation evidence only. No retailer imagery is added to the public app.
