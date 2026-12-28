# Two supplier bills in one video

This is an engineering check on a [controlled eight-second clip](controlled.mp4). Both bills use handwriting-style type. There are no new physical receipts, camera shake, real customers or independent human annotators in this run. The [expected ledger](expected.json) and video were committed in cd4708a before the first API run. The expected answers were authored separately from the application and checked by arithmetic. This clip became a development case after the first run. Do not use it as an unseen test.

## First run on 28 December 2026

Chrome sampled 16 positions in 881 ms including the upload control. It selected one frame per distinct bill at 1.75 and 3.25 seconds. It marked both blurred transitions as blur and the other twelve frames as similar, including every frame from the repeated first bill. Zero manual frame changes were needed. [Frame log](frames.json) rounds displayed times to tenths. The repetition was of the same digital image. Changes in angle, glare, identical invoice layouts, or a busy background could split a bill or merge two bills.

| Input | Written item amounts and final total in Sarvam text | Windows en-US OCR | AsliPrice API | Windows |
|---|---:|---:|---:|---:|
| [A](0.jpg) | 3/3 | 2/3 | 3515 ms | 429 ms |
| [B](1.jpg) | 3/3 | 2/3 | 3218 ms | 161 ms |

[First A](0.json) · [First B](1.json) · [Windows A](windows0.json) · [Windows B](windows1.json)

Both pipelines started with the identical JPEGs. The server re-encodes before upload. Tokens are matched by value once each wherever found, so an obsolete rate can match a charge. Windows split 470 and missed 490. Windows timing includes local decode and recognition after engine setup. The API timing includes remote processing, polling, structuring and review. These are two observations per system under different workloads. Windows supplied text only. No Windows document selection, arithmetic, ledger or user effort score applies.

Structured extraction returned two correct supplier names, two dates, one of two payment states, 3/4 exact item labels and 11/12 correct quantities, rates and charges. No extra rows appeared. The second oil label absorbed numbers and the explicit credit status was missing from the structured field. The rate was withheld for review. Both written totals and the one printed discount matched. Both bills balance, so discrepancy recall cannot be measured here. The earlier [ten-image run](../comparison/README.md) includes arithmetic errors.

After that run, generic corrections use a literal standalone payment marker and remove a quantity and unit suffix from ambiguous names where supported. On the final filmed live run the shopkeeper workflow required entering the corrected oil rate, verifying the row and confirming each bill once. This counts actions, not measured human time. Repeated model responses differed. The recording is a later run, not the archived first response.

- A gives 5 × ₹60 + 2 × ₹90 − ₹10 = ₹470 paid.
- B gives 3 × ₹120 + 2 × ₹65 = ₹490 outstanding. The initial rate ₹130 was crossed out.
- Approved purchases on 28 December total ₹960. Outstanding payments equal ₹490. Rice purchases total 7 kg. Today's display follows India time, so the same sample will not increase today's purchases on other dates.
- In the mobile replay, setting ₹130 blocked approval. Correcting the rate and verifying the row allowed saving. The tests checked reload, CSV, duplicate protection and a confirmed payment reducing outstanding to zero. The Telugu question used synthetic microphone input. The speech pipeline classified a supplier balance request and returned ₹490.

## Reproduce

The recorded [Telugu question](question-te.wav) is synthetic. The [intent](intent.json) and [translated text](translation.json) came from the filmed run. To exercise the live speech services against the archived bill responses, use `node --env-file=.env bill-eval/shop/mobile.mjs --voice`. This consumes speech and model credits. It checks for an audio response and the expected digits in the translation.

Run from the repository root after setup and a production build. Chrome is required for the browser scripts.

- `node bill-eval/shop/score.mjs` checks archived extraction, OCR, timings and key arithmetic. `npm test` includes deterministic ledger checks.
- `node --env-file=.env bill-eval/shop/mobile.mjs` intercepts reads with archived responses. Pass `--live` to spend credits on two synthetic images. Set APP_URL to check the deployment. The test uses a temporary browser profile.
- `node --env-file=.env bill-eval/shop/capture.mjs` samples the clip to .local/shop-run. Add `--live` to read the selected images with Sarvam. Run `./bill-eval/ocr.ps1 -Shop` on Windows to compare the same local files. These commands replace local scratch outputs only.
- [Blind pack](blind.zip) contains the two images and [prompt](PROMPT.txt). Upload both images together with that exact text to a fresh ChatGPT session. Preserve the first reply, elapsed time and any follow-up actions separately. Do not show this report or expected answers. This is a comparison of extraction and proposed accounting from selected frames. It does not test video selection. No independent ChatGPT session was available and there is no product ranking.

For a future holdout, record new cleared and redacted physical bills, freeze independent annotations including uncertain and cancelled rows before running either system, and archive the first outputs without tuning to them.
