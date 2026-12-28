# AsliPrice · Save More Money

[Open AsliPrice](https://asliprice.vercel.app) · [87-second MP4](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/AsliPrice.mp4) · [4:5 video](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/AsliPrice-social.mp4) · [Repository](https://github.com/RedYellowBit/AsliPrice) · [Results](bill-eval/comparison/README.md)

The shopkeeper crossed out one price and wrote another. Did the total change? AsliPrice reconstructs a bill, shows the evidence for each charge and asks about unclear figures. It checks the maths in paise. Shoppers can hear an explanation, ask about the discount or dictate and edit a message. Nothing is sent to the shop automatically.

## Judge walkthrough

1. Tap **Try a synthetic kirana bill** or upload a redacted photo. The example uses the live API.
2. Compare the soap row with the original. The crossed-out ₹20 was replaced by ₹25. Verify three soaps for ₹75, rice for ₹130, oil for ₹95 and milk for ₹60.
3. Verify the ₹10 discount and ₹360 written total. Confirm the figures and tap **Check the maths**. The expected total is ₹350. Ask about the ₹10 difference before drawing conclusions.
4. Select Telugu and tap **Listen**. Ask about the discount or dictate a message. The [illustrative film](DEMO.md) composites a live mobile Chrome recording onto licensed phone footage. It uses a synthetic test bill and microphone input, real API responses and Telugu playback.
5. [Compare offers](https://asliprice.vercel.app/?offers) remains available. The [original](evaluation/README.md) and [follow-up](evaluation-v2/README.md) comparison benchmarks are preserved.

## Evidence and scope

[Eight live Sarvam paths](README.md#live-integration-paths) support reading, structuring, review routing, independent review, questions, translation, playback and drafting. Model scores never settle disputed amounts.

On a [ten-image replay](bill-eval/comparison/README.md), Document AI found 47/47 expected charge and total numbers in text, versus 22/47 for Windows English OCR. AsliPrice recovered 35/37 written charges in the right positions. The calculator caught four of six discrepancies before edits and withheld five decisions. ChatGPT has not been independently evaluated. The [six-bill test](bill-eval/v2/README.md) and [earlier pilot](bill-eval/README.md) overlap with the replay. Physical handwritten Indian bills still need validation.
