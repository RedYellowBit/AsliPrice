# AsliPrice · Save More Money

[Open AsliPrice](https://asliprice.vercel.app) · [87-second MP4](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/AsliPrice.mp4) · [Repository](https://github.com/RedYellowBit/AsliPrice) · [Results](bill-eval/v2/README.md)

The shopkeeper crossed out one price and wrote another. Did the total change? AsliPrice reconstructs a bill, shows the evidence for each charge and asks about unclear figures. It checks the maths in paise. Shoppers can hear an explanation, ask about the discount or dictate and edit a message. Nothing is sent to the shop automatically.

## Judge walkthrough

1. Tap **Try a synthetic kirana bill** or upload a redacted photo. The example uses the live API.
2. Compare the soap row with the original. The crossed-out ₹20 was replaced by ₹25. Verify three soaps for ₹75, rice for ₹130, oil for ₹95 and milk for ₹60.
3. Verify the ₹10 discount and ₹360 written total. Confirm the figures and tap **Check the maths**. The expected total is ₹350. Ask about the ₹10 difference before drawing conclusions.
4. Select Hindi and tap **Listen**. Ask about the discount or dictate a message. The opening uses labelled AI illustrations. The app sequence is a Chrome screencast of the local production build with a synthetic bill, synthetic microphone input, live calls and returned Hindi speech.
5. [Compare offers](https://asliprice.vercel.app/?offers) remains available. The [original](evaluation/README.md) and [follow-up](evaluation-v2/README.md) comparison benchmarks are preserved.

## Evidence and scope

[Eight live Sarvam paths](README.md#live-integration-paths) support reading, structuring, review routing, independent review, questions, translation, playback and drafting. Model scores never settle disputed amounts.

On [six fresh bills](bill-eval/v2/README.md), Document AI recovered 33/33 expected charge and total numbers in text, versus 16/33 for Windows English OCR. Five charge lists matched. The calculator identified two of three planted discrepancies before edits and withheld four results. The [previous pilot](bill-eval/README.md) is separate. Real handwritten Indian bills still need validation.
