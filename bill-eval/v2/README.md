# Irregular bills · December 28

[Expectations frozen before the calls](https://github.com/RedYellowBit/AsliPrice/commit/9e92aa3) · [Recorded results](results.json) · [Earlier pilot](../README.md)

Six fresh images went through the local production API once each. Expected values were transcribed or specified separately from extraction. A second person did not annotate the samples. The synthetic cases deliberately exercise known risks. This is a development check, not a blinded estimate of accuracy on Indian handwriting.

| Input | Source | Correct numeric fields | Text hits, Document AI / Windows | Local latency | Before edits |
|---|---|---:|---|---:|---|
| c12 · pen mark, tip, three totals | Printed photo | 7/7 | 8/8 · 7/8 | 3300 ms | Withheld total |
| c15 · low resolution, wrapped description | Printed photo | 12/13 | 8/8 · 6/8 | 3070 ms | Row review |
| Kirana · Hindi and English | AI-generated handwriting | 11/12 | 5/5 · 2/5 | 3216 ms | Rate withheld, ₹10 difference after review |
| Market · Telugu and English, no headings | Typeset | 7/9 | 4/4 · 0/4 | 2849 ms | Corrected row unresolved |
| Repair · Hindi and English, no headings | Typeset | 9/9 | 4/4 · 1/4 | 2539 ms | Found 3 × 70 ≠ 240 despite matching sum |
| Provisions · Telugu and English, no headings | Typeset | 9/9 | 4/4 · 0/4 | 2465 ms | Found ₹10 difference after 5% discount |

- Numeric fields are nonblank expected quantities, rates and charges, by row position. 55/59 matched. This omits item names and does not penalize extra predictions in blank slots. Five of six complete ordered charge lists and five of six final totals matched. Both explicit reductions were read correctly.
- The calculator abstained on 4/6 bills before edits. The two decided bills both contained planted errors. It caught 2/3 planted discrepancies. All three clean bills required review, so there is no meaningful false-positive rate. The UI requires final human confirmation in every case. Median response time was 2959.5 ms, including the local POST, provider polling and review, excluding human input.
- Text hits count exact numeric tokens from written line amounts and final total, consuming each occurrence once, irrespective of column or order. Document AI matched 33/33 and Windows English OCR matched 16/33. A number can match coincidentally. Windows lacks the tested Indic language packs on this device. This is a comparison of these two configurations, not an OCR leaderboard. The two printed photos alone scored 16/16 versus 13/16.
- The market row contained 2, crossed-out 32, replacement 35 and charge 70. The model selected 35 for the charge. The rate was withheld and the row flagged. After measuring, we added a guard to clear inconsistent intermediate amounts and recover generic item labels from source lines. The table preserves the first run. The later browser demo is separate.
- No cleared physical handwritten Indian samples were available. The [kirana image](../../public/kirana.png) is generated. The three other Indian fixtures use a handwriting-style font with Indic fallback. Do not cite this as validation on real handwriting.

## Reproduce

Use the [ExpressExpense SRD archive](https://expressexpense.com/blog/free-receipt-images-ocr-machine-learning-dataset/) and license described in the [pilot](../README.md). We visually checked the following metadata-free crops before API use. Keep them local. Zero-based ZIP entry 12 uses x=0, y=300, width=580, height=510. Entry 15 uses x=0, y=192, width=338, height=200 with the bottom-left date/time masked at x=0, y=171, width=108, height=29. Save as .local/c12.png and .local/c15.png. The photos show restaurant bills, with no independent transaction verification.

Run `node --env-file=.env bill-eval/collect.mjs --fresh` from the project root to call Sarvam on the six inputs. Run `./bill-eval/ocr.ps1 -Fresh` with English Windows OCR, then `node bill-eval/v2/score.mjs`. Use a separate checkout for reruns because scoring replaces results.json. Gold rows are quantity, unit rate, written amount. Delta is the signed difference in minor units and line is a zero-based mismatch index. A null observed delta means abstention and line −1 means no detected multiplication mismatch.

## Integration verification

Local live responses included Document AI job creation (201) and results (200), 105B JSON (200), Prism routing (200), Gemma review on ambiguous entries (200), Mayura Telugu translation (200), Bulbul WAV (200), Saaras translated question (200) and Dictate Telugu draft (200). The recorded Chrome session also used Hindi speech and edited the returned draft. Microphone inputs were synthetic. Chrome emulation does not validate physical camera optics, language fluency or shop noise.
