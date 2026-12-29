# Does AsliPrice save work? · 29 December 2026

**Less transcription in this controlled run. No demonstrated speed advantage for people. No ChatGPT result yet.** There was no independent ChatGPT image session here. [Run the spreadsheet comparison](CHATGPT.md) with the same [ten images](day1.zip) and [five arrivals](day2.zip). Batch tools, persistent workbooks, analysis and follow-up questions are allowed. No substitute model was used.

## Observed results

| Workflow and arrivals | Posting incl. balances | Rice history | Total | Register fields typed | Logical actions |
|---|---:|---:|---:|---:|---|
| Calculator and text khata, 10 | 20 s | 7 s | 27 s | 121 | 121 field writes, 4 summary values, 2 history groups |
| AsliPrice, 10 | 34.568 s | 0.167 s | 34.735 s | 1 | 35 posting + 3 history |
| Calculator and text khata, 5 more | 18 s | 10 s | 28 s | 61 | 61 field writes, 4 summary values, 2 history groups |
| AsliPrice, 5 more | 14.313 s | 0.145 s | 14.458 s | 0 | 18 posting + 3 history |
| ChatGPT plus spreadsheet | Pending | Pending | Pending | Pending | Pending |

Both completed registers matched every expected invoice and item, with zero missing, wrong or duplicate postings and ₹0 absolute error for each supplier after review.

| Cumulative | Entries | Purchases | Padma due | Surya due | Lotus due | Total due | Rice purchased |
|---|---:|---:|---:|---:|---:|---:|---|
| First batch | 8 | ₹5,340 | ₹1,420 | ₹535 | ₹1,074 | ₹3,029 | 11 kg and 19 packets |
| After next batch | 12 | ₹7,570 | ₹1,923 | ₹860 | ₹1,074 | ₹3,857 | 19 kg and 25 packets |

The calculator run finished the first batch sooner and needed no network. In AsliPrice the second batch reused the register after refresh, rejected an old invoice before correcting its ambiguous rate and recalculated all dues without retyping amounts. One rate on image 07 needed entry and verification on day one. The history view grouped prices and quantities in three interactions each day. Manual lookup required reading the register and regrouping by unit. A spreadsheet could also automate this. Its effort, errors and speed remain unknown.

## What was measured

* [Freeze 40d067f](https://github.com/RedYellowBit/AsliPrice/commit/40d067f) fixed the [input hashes](freeze.json) and [key](expected.json) before execution. All 15 images are synthetic English invoices, including three unique handwriting-font corrections, three part payments, two exact repeats and one slightly rotated repeat. No real pen strokes. The next day was simulated with dated bills, a reload and a 61-second rate-limit break outside timing. This is a separate workload from the [original mixed-script ten](../comparison/README.md), which lack the necessary supplier history.
* [Manual evidence](manual.json) records an agent reading contact sheets, transcribing into a text register and using JavaScript calculator expressions. One shared date per day and 15 values per unique invoice. Timing includes agent and tool execution to whole seconds. Action counts are observed output units, not keyboard events. Calculator keystrokes, visual comparisons and physical writing were not instrumented. Day two's manual history records additions and updated totals. The app opens full histories.
* [Browser driver](run.mjs) used the local production build, Chrome at 360 × 780, one file selection per batch and real HTTP calls. [First batch](live/day1.json) and [second batch](live/day2.json) contain timed actions, rendered balances, histories and IndexedDB snapshots. Each click, batch selection, fill or selection counts once. Review opened and closed every original. Automation compared fields with the earlier manual transcription, including collapsed fields, and instantly supplied corrections. It did not send the key to the models. No human reading or decision time. Posting ends after opening supplier balances. Cumulative purchases were independently summed from storage. History ends after opening both rice groups. Photo capture, file preparation, app startup and export excluded.
* [App responses 1–15](live) retain the source text, interpreted fields, review instructions, request milliseconds and service status events. Requests occupied 29.697 s and 12.294 s. The two exact repeats hit the local server cache. Document AI v1, sarvam-105b and sarvam-prism ran on 13 reads, gemma4 on 5. These are API model identifiers. Internal revisions and vendor payloads are unavailable here. Before timing, a driver race skipped two images despite HTTP success. The driver now waits for queue advancement. A replay exposed unnecessary duplicate corrections, fixed by checking supplier and invoice before row approval. Timings are from the subsequent uninterrupted live run.
* Same operator designed the fixtures and performed the simulation. This was neither blind nor a human productivity study. The 55 s and 49.193 s totals have different clocks and interaction costs. No percentage time saving follows. The set is small, highly regular and uses two items per invoice. The action counts are not interchangeable taps. A human crossover trial with unseen photos, randomized order and the same operator and device would be needed for a speed claim.

## Reproduce and check

The test driver has a fixed photo-to-register mapping, including which images repeat, and supplies the known dates and corrected values during review. It only clicks **Skip bill** for duplicates when the application displays the duplicate warning. The mapping is test-only. Evaluate extraction on the saved first responses before any corrections. The final register measures assisted posting with known corrections, so it cannot establish autonomous extraction accuracy or the effort required to spot an error.

From the repository root run `python bill-eval/workflow/verify.py` to check the packs, hashes, Decimal arithmetic, both registers, supplier balances and grouped rice quantities independently of the app. Use a normal Git checkout for the original Windows key line endings. Run `npm run build` then `node --env-file=.env bill-eval/workflow/run.mjs` for offline replay with Chrome. Add `--live` only for a new credit-consuming run. Outputs go to a new ignored directory. Do not regenerate fixtures or overwrite the archived results.

## Release checks

The separate two-bill video exercise selected two documents from 16 samples with two blurred frames, supported manual override, blocked an unresolved oil rate and retained both approvals after refresh. The browser test also checks CSV and settlement. Injected connection reset and 502 errors left earlier approvals intact and allowed rotate and retry. Synthetic Hindi and Telugu microphone questions returned ₹490 in the selected language with decodable audio. These checks do not measure accent or noisy-shop performance.

A live Hindi-English audit initially returned an unstructured result despite successful service calls. Missing optional fields now preserve sibling rows. A retry recovered the corrected soap row for manual verification, showed ₹350 vs ₹360, played a Hindi explanation and produced an editable English Dictate draft. Model variation prevents attributing that recovery solely to the change. The live test observed saaras:v4, mayura:v1, bulbul:v3 and /v2/dictate successes in addition to the four document paths. No message was sent.
