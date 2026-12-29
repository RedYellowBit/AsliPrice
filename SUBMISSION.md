# AsliPrice · Your shop. Your language. Your khata.

[Open AsliPrice](https://asliprice.vercel.app) · [88-second film](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/AsliPrice.mp4) · [4:5 version](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/AsliPrice-social.mp4) · [GitHub](https://github.com/RedYellowBit/AsliPrice) · [Controlled evaluation](bill-eval/shop/README.md)

A rice delivery is paid. The oil supplier will collect later. By closing time, which bill still needs payment?

AsliPrice helps a kirana shopkeeper turn a short video of supplier bills into a purchase register. The browser picks clear, distinct views. Sarvam Document AI reads the selected documents. The shopkeeper checks ambiguous figures against the original before saving. AsliPrice adds the approved purchases in paise, separates supplier dues from paid bills and answers spoken questions about the shop.

## Judge walkthrough

1. Open a clean browser profile. Download the [controlled video](https://raw.githubusercontent.com/RedYellowBit/AsliPrice/main/bill-eval/shop/controlled.mp4). These are synthetic documents. Both are dated 28 December 2026.
2. Choose **Scan bills → Choose video**. Confirm that one frame per supplier is selected. **All frames** includes a repeated bill and blurred transitions. Tap **Read bills** to use the live API.
3. Compare the first bill with **Original bill**. Five kilos of rice and two of dal cost ₹480 before the ₹10 discount. Check the ₹470 paid status and confirm.
4. On the second bill, inspect the crossed-out oil rate. Three litres at ₹120 cost ₹360. Two kilos of rice add ₹130. Correct any extraction errors, verify the row, check that ₹490 is outstanding and confirm. Model responses can vary.
5. Check the two khata entries and expand rice in **Inventory**. The recorded purchases total 7 kg across both suppliers. The home screen counts purchases on their invoice date, so ₹960 appears under today's purchases only on 28 December in India.
6. From home choose Telugu and **Ask by voice**. Ask “సరఫరాదారులకు నేను ఇంకా ఎంత చెల్లించాలి?” The two test bills alone leave ₹490 due. Mark the second bill paid only to test full settlement. The outstanding amount becomes zero.

## Two-day bookkeeping test

The [measured workflow](bill-eval/workflow/README.md) used ten synthetic supplier images followed by five more. After one rate correction and three duplicate skips, the 12 purchases totalled ₹7,570 with ₹3,857 outstanding. The calculator and text register agreed. Automation reduced retyping in this exercise. Human speed and [ChatGPT spreadsheet performance](bill-eval/workflow/CHATGPT.md) remain unmeasured.

## Scope

The [eight integration paths](README.md#live-integration-paths) serve document reading, interpretation, uncertainty review, speech and drafting. The browser decides whether arithmetic balances. No model can approve a record. The [auditor](https://asliprice.vercel.app/?audit) retains the editable Dictate message. [Compare offers](https://asliprice.vercel.app/?offers) remains available under Other tools.

This prototype keeps a single INR purchase register per browser profile. Keep paper originals and export CSV regularly. Confirm part payments at entry and view the remainder by supplier. Later settlement is in full only. Sales and remaining stock are outside this release. [Radha’s evening at the kirana store](DEMO.md) is an illustrated dramatization with real application recordings and synthetic bills. The [earlier ten-image comparison](bill-eval/comparison/README.md) and [other results](bill-eval/README.md) are separate from the shop exercise. Physical handwritten Indian bills and an independent ChatGPT comparison remain unverified.
