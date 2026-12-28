# AsliPrice · Save More Money

[Open AsliPrice](https://asliprice.vercel.app) · [60-second MP4](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/AsliPrice.mp4) · [Repository](https://github.com/RedYellowBit/AsliPrice) · [Results](bill-eval/README.md)

A shop writes ₹245 in charges and gives a ₹10 discount. Why does the total still say ₹245? AsliPrice reads a bill, lets shoppers check each figure against the photo and calculates the difference in paise. Shoppers can hear an explanation, ask about the discount or dictate and edit a message. Nothing is sent automatically.

## Judge walkthrough

1. Tap **Try a synthetic grocery bill** or upload a redacted photo. The example uses the live API.
2. Expand the original. Check rice at 2 × ₹60, oil at ₹85 and soap at 2 × ₹20. Correct any misread figures. Verify the ₹10 discount and ₹245 printed total.
3. Check any highlighted rows, confirm and tap **Check the maths**. The expected total is ₹235.
4. Select Hindi and tap **Listen**. Ask about the discount or dictate a message. The demo uses the local production build, synthetic bill and microphone input, and returned Hindi audio.
5. [Compare offers](https://asliprice.vercel.app/?offers) remains available. The [original](evaluation/README.md) and [follow-up](evaluation-v2/README.md) comparison benchmarks are preserved.

## Evidence and scope

[Eight live Sarvam paths](README.md#live-integration-paths) support reading, structuring, review routing, independent review, questions, translation, playback and drafting. Model scores never settle disputed amounts.

On five public restaurant receipt crops, five totals and four charge lists matched. Four required review or manual entry. A one-cent difference on the remaining receipt could reflect rounding. On three separate synthetic bills the calculator flagged a missed discount, matched a correct invoice and abstained on a mixed-script correction. See the [measurement protocol](bill-eval/README.md) for selection, retries and limits. Real handwritten Indian bills still need validation.
