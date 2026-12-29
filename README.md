# AsliPrice · A digital khata for kirana shops

[Open the app](https://asliprice.vercel.app) · [Submission and 88-second demo](SUBMISSION.md) · [Public repository](https://github.com/RedYellowBit/AsliPrice)

Record supplier bills in one short video. Check uncertain entries and approve each purchase before it reaches your khata. Ask how much you bought today, how much you owe, or when you last bought rice.

## Two-day bookkeeping test

The [measured workflow](bill-eval/workflow/README.md) used ten synthetic supplier images followed by five more. After one rate correction and three duplicate skips, the 12 purchases totalled ₹7,570 with ₹3,857 outstanding. The calculator and text register agreed. Automation reduced retyping in this exercise. Human speed and [ChatGPT spreadsheet performance](bill-eval/workflow/CHATGPT.md) remain unmeasured.

## Try the shop workflow

1. Choose English, Telugu or Hindi. Open **Scan bills** and record with the rear camera on supported phones, choose a video, or upload up to ten photos. Keep one full bill steady for two seconds at a time. Cover personal details first. [Download a synthetic practice video](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/bill-eval/shop/controlled.mp4). Use a separate browser profile to keep practice records out of your books.
2. Check selected frames. **All frames** lets you change the selection. Video stays in the browser. Only the chosen images are sent for reading, one per review. Compare supplier, invoice number, date, payment and flagged amounts with **Original bill**. A sideways image can be rotated and read again. This uses another request. Expand **Check all charges** to correct rows, exclude cancellations, add omissions and check discounts. Confirm only a complete, balanced INR purchase. Skip unresolved bills.
3. **View khata** shows purchases and unpaid bills. Open a supplier entry for the recorded figures, extracted text, full settlement or removal. To correct a saved bill, remove it and re-enter the original. **Inventory** groups purchases by product name and unit with dated prices and suppliers. It skips missing quantities, missing units and common fees. It cannot measure remaining stock, sales or shrinkage.
4. **Ask by voice** sends microphone audio for transcription and intent classification. The browser calculates from approved entries and sends the answer for translation and speech. A changed digit sequence suppresses playback. Recognition, classification and translations can still be wrong. Check the displayed question and amount. Last purchase uses exact names with a small rice alias list. Today's purchases include purchases on credit and use the invoice date in India.

### Storage and limits

IndexedDB stores approved rows, supplier details, payment state and original extracted text on this browser profile. No account, cloud sync, encrypted vault, raw photo archive or CSV import. Other users of the profile can see these records. Clearing browser data can erase them. Use **Export khata** regularly and keep the original bills. CSV contains one row per charge with discount and total on the first row only. Choose paid, due or part paid. Confirm the amount already paid for partial payments. **Due by supplier** subtracts it once. Later settlement is in full only. Skip unknown payment status, returns, non-INR bills and ambiguous dates. Numeric dates follow day/month/year or ISO.

Choose a browser-decodable video up to 60 seconds and 200 MB. Two samples per second are compared by edge sharpness and layout similarity. Up to six frames can be read per batch. Similar layouts can merge and camera motion can split a bill. The save guard checks supplier and invoice number. When either record lacks a number it compares normalized supplier, date, total and item labels with amounts. A supplier reusing invoice numbers in another year may trigger a warning. It may block two identical legitimate purchases or miss differently transcribed duplicates. Review selections and records. No background capture or automatic financial posting.

[Shop workflow evaluation](bill-eval/shop/README.md) · [1080p demo](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/AsliPrice.mp4)

## [Single-bill auditor](https://asliprice.vercel.app/?audit)

[Watch in 4:5](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/AsliPrice-social.mp4) · [Footage and audio credits](DEMO.md) · [Ten-bill comparison](bill-eval/comparison/README.md) · [Blind ChatGPT upload pack](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/bill-eval/comparison/ChatGPT-blind.zip)

On ten previously used images, the comparison build recovered 35 of 37 written charges, identified four of six arithmetic discrepancies and withheld five decisions for review. ChatGPT results are pending. The replay includes seven synthetic bills and three redacted printed receipts. It does not establish performance on real Indian handwriting.

Photograph a redacted bill or choose one JPG, PNG or WebP up to 20 MB. Large images are resized locally before the 4 MB API upload. Compare each row with the original. Tap **On bill** to see its extracted text next to the photo. Correct uncertain prices, exclude cancelled lines and add omitted charges or taxes. Confirm only when the list matches.

Try the [synthetic kirana bill](public/kirana.png). The soap rate changes from ₹20 to ₹25. Three soaps cost ₹75. The four charges add up to ₹360, but the written ₹10 discount brings the expected total to ₹350. [Watch the 1080p demo](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/AsliPrice.mp4).

The [fresh six-bill evaluation](bill-eval/v2/README.md) records 55/59 expected numeric line fields and five exact charge lists. Four bills required review. The two printed photos and four synthetic images do not establish performance on physical Indian handwriting.

## What the auditor checks

The calculator uses integer paise, quantities to three decimals and half-up rounding. It checks quantity × rate when both are present. Separately it adds the written amounts, then subtracts a single bill-wide discount. When both a discount rate and amount are entered it compares them and uses the written reduction once. Blank discount fields mean no discount after confirmation. Resolve conflicting figures, item-specific promotions, tax bases and inclusive tax manually. A difference can reflect rounding, an omitted line or a misread digit. It is a reason to ask the shop for clarification.

## Live integration paths

1. [Document AI](https://docs.sarvam.ai/doc-ai/parse/overview) reads the re-encoded photo. Table rows stay together when HTML blocks are flattened.
2. [105B](https://docs.sarvam.ai/api/token-factory/chat-completions) proposes structured charges and source excerpts. The server checks numeric evidence and leaves unsupported fields blank. A digit can still be assigned to the wrong column.
3. [Prism](https://docs.sarvam.ai/api/token-factory/decisions-api) routes risky layouts to expanded photo review. It cannot waive confirmation.
4. [Token Factory Gemma 4](https://docs.sarvam.ai/api/token-factory/models) gets a limited ambiguous excerpt for a second review prompt when rows, totals or interpretation need review. Its advice cannot change a number.
5. [Saaras v4](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) translates spoken questions into English. 105B selects a supported shop question without receiving ledger rows. The separate auditor uses local keyword matching for the total, discount or difference.
6. [Mayura](https://docs.sarvam.ai/api-reference/text/translate-text) translates the explanation on demand into Hindi or Telugu. Compare translated figures with the original.
7. [Bulbul v3](https://docs.sarvam.ai/api-reference/text-to-speech/convert) reads the explanation in English, Hindi or Telugu.
8. [Dictate](https://docs.sarvam.ai/api/api-guides-tutorials/dictate/overview) produces an editable shopkeeper message. The user decides whether to share it outside AsliPrice.

All eight paths returned live responses during development. Token Factory also hosts 105B and Prism. The separate review path uses Gemma. [Pilot results, failures, voice checks and limits](bill-eval/README.md) cover five public restaurant photos and three separately scored synthetic examples. No verified Indian handwriting benchmark yet.

Crop out identifying details. Sarvam processes image, extracted text, selected explanation and microphone data as needed. The server caches extracted results by image hash in memory for 15 minutes. It does not intentionally persist photos or clips. Service-side retention is outside this app. New uploads, voice and language actions share the instance limits below.

## [Compare offers](https://asliprice.vercel.app/?offers)

Tap **Try two example offers** and then **Read offers** to send two labelled practice screenshots through the live extraction pipeline. At ₹1,000 the 20% offer costs ₹910 after its cap and fee. The 15% offer costs ₹850. Both examples are fictional and open to everyone.

Compare two shopping screenshots for the same purchase. Type a rupee amount or tap the microphone and speak in English, Hindi or Telugu. Upload one JPG or PNG per offer, up to 4 MB each. Check the original text, correct the fields, and confirm whether you qualify for each offer.

## What you pay

The winner has the lowest checkout cost. A discount applies only when you meet the spend rule and other conditions. The calculator rounds to paise, applies the cap and adds fixed fees. It also compares against paying without an offer. Cashback never reduces today's bill, even if labelled instant. The app shows potential cashback separately. An uncertain reward can stay blank.

For eligible offers, enter the minimum and fee explicitly. Enter zero only when verified. A known percentage benefit needs a cap or explicit confirmation that it has none. Uncertain eligibility, conflicting thresholds and detected tier schedules block a winner. When only cashback size is uncertain, checkout can proceed without assigning the reward a value. Verify dates, cards, codes, claim steps and restrictions against the original image. Use a single benefit and a single applicable tier. Stacked deals, changing fees and the value of reward points are outside this calculator.

## How it works

React and TypeScript run in the browser. Express calls only Sarvam from the server.

- [Document AI Parse](https://docs.sarvam.ai/api-reference/doc-ai/job/parse) reads the image as text blocks after Sharp resizes and re-encodes it.
- [Sarvam 105B](https://docs.sarvam.ai/api/token-factory/chat-completions) returns JSON through v2 chat completions. Zod validates the offer, then explicit wording helps resolve flat values and thresholds. `money.ts` handles all price arithmetic.
- [Saaras v4](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) translates the recorded amount. 105B extracts one numeric amount for review.

Crop personal information before uploading. Sarvam receives image and audio inputs. The app keeps parsed screenshots in memory by hash for 15 minutes. It limits uploads per server instance to 12 requests per IP and 20 total per minute, plus 100 uncached submissions per 24-hour window. Cold starts reset counters and different instances do not share them. These controls cannot enforce a global credit ceiling.

## Setup

Use Node.js 26. Run `npm ci`, copy `.env.example` to `.env`, and set `SARVAM_API_KEY` locally. Never expose it through a Vite variable. Run `npm run dev` and open http://127.0.0.1:5173. Microphone permission requires localhost or HTTPS.

- `npm test` runs offline regression checks. After building, run `node --env-file=.env bill-eval/shop/mobile.mjs` for the controlled mobile replay. [Evaluation and live test options](bill-eval/shop/README.md).
- `node --env-file=.env bill-eval/camera.mjs` checks camera selection, compression of a large PNG and retry handling using intercepted uploads in Chrome.
- `node --env-file=.env bill-eval/scan.mjs` checks tracked files and build assets for the configured key and common secret patterns. This is not a history scan.
- `node --env-file=.env bill-eval/browser.mjs` exercises a live synthetic upload in Chrome. For local microphone testing provide a short synthetic English discount question at `.local/en-IN.wav`. With APP_URL set, it skips microphone input and tests upload, review, Hindi audio and edits against the deployment.
- `npm run build` type-checks and bundles the client. `npm start` serves it with the API.
- `node smoke.mjs` runs an optional Chrome test against the running local server. It uses the two example screenshots and makes billable Sarvam calls on a cold cache. Set `OFFLINE_ONLY=1` for layout and interrupted-request checks without Sarvam calls. Set `APP_URL` to test a deployment.
- For Vercel use the Vite preset, set the key as a sensitive production variable, and deploy with `vercel --prod`. The function in `api/` serves the Express endpoints. The original deployment used the CLI.

## Release verification · December 29, 2026

Node 26 clean installation, 59 offline tests, the production build, controlled mobile and camera tests, and the [two-day register replay](bill-eval/workflow/README.md) passed on Windows. The [ten-image scorer](bill-eval/comparison/README.md) reproduced the archived reports. Chrome replay uses recorded service outputs. The browser driver reads the manual register to correct fields after extraction. Its elapsed time excludes human decision-making. The independent ChatGPT comparison remains pending.

Trace document parsing, interpretation, speech recognition, translation, synthesis and dictation in [server.mjs](server.mjs). [bills.mjs](bills.mjs) applies Prism routing and optional Gemma review. [Shop](Shop.tsx) and the [auditor](Auditor.tsx) present the results. [Recorded supplier responses](bill-eval/workflow/live) include document service events. Speech checks and their limits are documented in the [workflow report](bill-eval/workflow/README.md#release-checks).

## Offer verification · December 25, 2026

The [updated offer benchmark](evaluation-v2/README.md) compares revision `fb17e18` to the [frozen baseline](https://github.com/RedYellowBit/AsliPrice/tree/benchmark-v1/evaluation). Use those respective revisions for historical scripts. All 15 original pair decisions matched on replay. Five of seven fresh pairs matched, with two unresolved comparisons.

The earlier live example flow returned ₹150 net savings for B and a ₹60 advantage. The browser test checked horizontal fit at 320, 390 and 1280 pixels, interrupted both uploads, retried with the images retained and verified that an unanswered fee blocked comparison. A live Hindi voice request returned the expected 116. Browser emulation does not cover physical devices.

### Earlier retailer and language checks

Eleven offer excerpts from retailer HTML were rendered in Chrome with simplified styling and submitted as screenshots to live Document AI and 105B. These are historical test cases, not claims of current availability. The table records the checked terms after normalization.

| Retailer and offer | Benefit | Spend rule |
| --- | --- | --- |
| [Nykaa Beauty/Fashion · IndusInd debit](https://www.nykaa.com/indusind-bank-offer/lp) | 10% off, ₹500 cap | ≥ ₹4,000 |
| [Nykaa Man · IndusInd debit](https://www.nykaa.com/indusind-bank-offer/lp) | 10% off, ₹500 cap | ≥ ₹2,000 |
| [Nykaa · ICICI credit](https://www.nykaa.com/icici-bank-offer/lp) | ₹400 off | ≥ ₹4,000 |
| [Nykaa · HDFC](https://www.nykaa.com/hdfc-bank-offes/lp) | 10% off, ₹500 cap | > ₹4,000 |
| [Nykaa · IDFC FIRST](https://www.nykaa.com/idfc-bank-offer/lp) | 10% off, ₹500 cap | ≥ ₹4,000 |
| [JioMart · IDBI non-EMI](https://www.jiomart.com/page/idbi-bank-card-offers) | 15% off, ₹150 cap | ≥ ₹599 |
| [JioMart · BHIM all users](https://www.jiomart.com/page/bhim-app-offer-1st-31st-dec-2026) | Variable cashback up to ₹50 | ≥ ₹99 |
| [JioMart · BHIM first UPI](https://www.jiomart.com/page/bhim-app-offer-1st-31st-dec-2026) | ₹20 cashback | ≥ ₹99 |
| [JioMart · BHIM first RuPay credit UPI](https://www.jiomart.com/page/bhim-app-offer-1st-31st-dec-2026) | ₹50 cashback | ≥ ₹299 |
| [JioMart · MobiKwik new UPI user](https://www.jiomart.com/page/mobikwik-upi-offer-8th-31st-dec-2026) | ₹100 scratch-card cashback | Not shown in crop |
| [JioMart · POP UPI](https://www.jiomart.com/page/pop-rupay-cc-new-user-offer-1st-31st-dec-2026) | 5% cashback using coins | ≥ ₹199 |

Four flat values initially came back as caps and one inclusive threshold was read as exclusive. Replaying all 11 captured results after correcting those rules matched the benefit types, values, caps and spend rules above. Eligibility summaries were sometimes empty. Users must check the original terms.

Chrome mobile emulation at 360 and 390 px passed locally and on Vercel. With a ₹5,000 test amount, eligibility assumed and zero fees, the ICICI offer cost ₹4,600 at checkout. The BHIM RuPay example cost ₹5,000 with ₹50 potential cashback. These examples test calculation across offer types, not cross-store availability.

Prerecorded number excerpts from [FLEURS](https://huggingface.co/datasets/google/fleurs) validation audio (Hindi row 26, Telugu row 46) passed through Chrome's microphone interface and the live speech pipeline. Hindi returned 116 and Telugu returned 108. These checks cover isolated numbers, not noisy rooms, full conversations or physical phones.

Local abuse checks returned 403 for a missing application header and 429 on the 13th same-client request. A local scan for the configured key and common credential patterns found no matches in source, prior Git history or built assets.
