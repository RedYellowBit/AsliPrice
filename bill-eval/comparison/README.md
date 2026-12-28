# Ten-image comparison · 28 December 2026

**ChatGPT is untested.** This environment has no independent, fresh ChatGPT session. No comparative product ranking is justified. The ten cases are a replay of earlier development materials, not a new holdout. The [freeze](https://github.com/RedYellowBit/AsliPrice/commit/c3aebc5) preceded the comparison calls. See [AsliPrice output](asliprice), [Windows output](windows), [scores](asliprice-report.json), [Windows scores](windows-report.json) and [scorer](score.mjs).

## First response, before human edits

| Measure | AsliPrice | Windows en-US OCR | ChatGPT |
|---|---:|---:|---:|
| Expected charge and total tokens in raw text | 47/47 | 22/47 | — |
| Item names present in raw text | 37/37 | 25/37 | — |
| Correct populated numeric fields | 93/100 | N/A | Pending |
| Correct structured labels | 27/37 | N/A | Pending |
| Written charge amounts in correct positions | 35/37 | N/A | Pending |
| Evidence containing both correct name and charge | 35/37 | N/A | Pending |
| Missing charge amounts / additional rows | 2 / 0 | N/A | Pending |
| Unsupported numbers in expected blank positions | 1 | N/A | Pending |
| Corrected rows marked for review | 3/3 | N/A | Pending |
| Mismatches detected with correct arithmetic | 4/6 | N/A | Pending |
| Clean bills correctly cleared | 1/4 | N/A | Pending |
| Abstentions | 5/10 | N/A | Pending |
| Median milliseconds | 3048 | 164 | Pending |

All five automatic decisions were correct. Three clean cases needed review, so zero observed false alarms is weak evidence. A one-cent difference is counted as a numerical mismatch even if rounding could explain it. Four digital fixtures contain handwriting-style type or mixed scripts, two more use stylized text, and one uses AI-generated handwriting. In total seven are synthetic. The other three are cropped printed photos from [ExpressExpense SRD](https://expressexpense.com/blog/free-receipt-images-ocr-machine-learning-dataset/) under the [MIT notice](blind/NOTICE.txt). No physical Indian handwriting was available. Nothing here validates real-world fraud detection.

| ID | What to check | Frozen result |
|---|---|---|
| 01 | Hindi and English mechanic bill | Found a 30-unit line error even though the total adds up |
| 02 | Simulated handwriting with an overwritten rate | Withheld rate, review before confirming the ₹10 discrepancy |
| 03 | Printed price-only rows | Generic item labels and an unsupported rate, review |
| 04 | Hindi correction | Review, unresolved ₹10 discrepancy |
| 05 | Telugu correction without headings | Review, one missing charge |
| 06 | Printed tip and competing totals | Omitted tip, deferred total |
| 07 | Percentage plus written reduction | Matched |
| 08 | Telugu and English groceries | Detected ₹10 difference using the percentage, missed the printed discount amount |
| 09 | Flat discount | Detected ₹10 difference |
| 10 | Tax and gratuity | Detected 0.01 difference |

## Bring a fresh ChatGPT result

1. [Download the blind ZIP](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/bill-eval/comparison/ChatGPT-blind.zip) and extract it. Keep gold, this report, earlier chats, the repository and outputs out of the comparison session.
2. Start a fresh temporary conversation per file, attach only one numbered PNG and paste [PROMPT.txt](blind/PROMPT.txt) unchanged. Use the same model and settings each time. Record date, model label, time from submit to completed answer, clicks, questions and manual corrections. Save the first reply before intervening. Preserve refusals, invalid responses and timeouts separately. Do not retry for a better answer.
3. Save each first JSON reply at `bill-eval/comparison/chatgpt/01.json` through `10.json` with the corresponding ID. Optional numeric `ms` records measured wall time. Keep the original transcript. Run `node bill-eval/comparison/score.mjs`. Report missing/invalid cases as failures separately and do not rank partial results.

Task constraints are equivalent at the product level. AsliPrice takes only the image, sends re-encoded content to Document AI, asks 105B to extract without arithmetic and uses its own calculator. The manual prompt assigns both stages to ChatGPT. Neither product receives the answer key. Input PNG bytes match at entry, subsequent provider preprocessing is outside the test. All timing here excludes file selection and review. Windows timing includes local image decode and OCR after engine setup. AsliPrice timing includes local HTTP, remote inference, polling, review and calculator. Timing with a manual ChatGPT session will include its web interface.

## Methods and limits

I checked the visible rows against the earlier frozen keys and used Python Decimal independently of the app to verify multiplication, discounts and signed differences. No second human annotated the set. [Gold](gold.json) rows contain label, quantity, rate and written amount. Missing means unknown. Delta is written total minus listed charges after the reduction. Tokens match exact values once per occurrence regardless of position. Name matching ignores punctuation, numbers, spaces and case. Raw text presence is a substring check. Structured comparisons are positional, so one omission can shift later matches. Evidence checks name and amount in the returned excerpt, not a pixel region or independently authenticated provenance. Numeric fields count populated quantities, rates, amounts, printed discounts, percentages and final totals. Extra rows, wrong-slot numbers and missing charges are separate counts. The scorer checks signed delta and every independently checkable line. Abstentions are not wins.

For effort the recorded AsliPrice responses required five uncertain row decisions across four bills, plus one missing total and one omitted fee on 06. One charge on 05 was blank. Every audit also requires checking the original and confirming the list. Optional rate corrections add work. This is a form-state proxy, not measured customer time. Raw OCR offers fast text, but users must reconstruct rows and calculate differences themselves. AsliPrice offers linked evidence, editable repairs, local recalculation and speech. Whether ChatGPT offers clearer explanations or requires less work is unknown.

To reproduce offline, run the scorer from the repository root. It verifies hashes. To repeat paid calls, use an isolated checkout of c3aebc5 with capture.mjs and empty asliprice and windows directories inside this folder. Run `node --env-file=.env bill-eval/comparison/capture.mjs` and `./bill-eval/ocr.ps1 -Comparison` with Windows English OCR. Never replace the archived results. Scores describe the original comparison build. Subsequent fixes handle quantity reuse, generic names, percent-bearing charges and merged footer lines. They have separate regression tests and do not change these observations.
