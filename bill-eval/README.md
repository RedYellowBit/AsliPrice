# December 28 pilot

The five printed restaurant receipt photographs are from [ExpressExpense SRD](https://expressexpense.com/blog/free-receipt-images-ocr-machine-learning-dataset/) under the publisher's MIT grant. The grant permits use and processing, including by an API provider. No separate endorsement from the publisher is implied. The photos appear to show real receipts. Transaction authenticity was not independently established. These are not Indian handwriting samples. No suitable set of verified handwritten Indian transactions with clear reuse terms was located.

Download the publisher's archive (MD5 c8eb0f2d286da5ab742e7a5b59f15147). Zero-based ZIP entry indices and vertical crop bounds in original pixels are c1 [430,750), c3 [250,645), c6 [510,780), c9 [470,758), c14 [396,1000). Keep the full width. Only visually checked, metadata-free PNG crops of line items and totals went to Sarvam. Originals, crops and raw OCR stay out of Git and Vercel. For a local rerun put these inspected crops in .local/c1.png etc. Run bill-eval/ocr.ps1 with Windows English OCR, then node --env-file=.env bill-eval/collect.mjs (paid API calls) and node bill-eval/score.mjs. The last command replaces results.json. Archive a new run separately.

Gold was transcribed and added independently of API output in f9b4beb. Each tuple contains ordered charges including taxes and tips, printed total, then printed minus calculated total in minor units. There was no second human annotator. In c6, 24 + 12 + 3.19 + 7.20 = 46.39 versus 46.40 printed. A cent can be rounding. No overcharge is established.

| December 28 run | Printed crops | Synthetic |
|---|---:|---:|
| Printed total exact | 5/5 | 3/3 |
| Complete ordered charge amounts exact | 4/5 | 2/3 |
| Arithmetic available before row edits | 1/5 | 2/3 |
| Abstentions | 4/5 | 1/3 |
| Differences found / expected | 1/1 | 1/2 |
| False alarms among decided cases | 0 | 0 |
| Median successful local API latency | 2866 ms | 2852 ms |

These are development measurements, not a blind holdout. [Recorded numbers](results.json) include time from local POST through extraction and review, excluding human confirmation. An earlier pass informed tax, discount and table handling. The mixed case failed once on the measured pass and was retried. Latencies exclude failures. Later extra-digit safeguards were tested separately. The app always requires final confirmation. Scoring calls the calculator on unedited rows without checking uncertain boxes. Three printed cases required row confirmation and c14 needed manual reconstruction. Do not infer precision or recall on a population from this set.

Windows OCR matched 23/34 expected two-decimal price tokens and Document AI matched 34/34 on the same printed crops. The metric counts each occurrence once regardless of order and excludes intermediate subtotals from gold. It does not measure row alignment, labels, quantity accuracy or false positive tokens. No language model interpreted Windows output.

The separate synthetic images use browser-rendered handwriting-style type, not human writing. The grocery example has a missed ₹10 reduction, the garage example has 10% off ₹850, and the mixed Hindi/English example crosses out 80 leaving 90. Its Milk charge was unresolved. A prior reading picked 80. This motivated requiring confirmation for extra numeric cells. No handwriting accuracy claim.

Voice smoke checks used synthetic speech. English, Hindi and Telugu discount questions returned English Saaras translations and editable Dictate text. Mayura produced Hindi and Telugu text and Bulbul returned WAV audio. The browser exercised Hindi playback, English microphone input and editing with a synthetic microphone. These checks establish connectivity, not native-speaker evaluation.
