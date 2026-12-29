import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import sharp from "sharp";
import {
  approve,
  draft,
  matchesInvoice,
  sameBill,
  supplierDues,
  unpaid,
  totals,
  inventory,
  answer,
  csv,
} from "./ledger.ts";
import { features, choose } from "./scan.ts";
import { readBill } from "./bills.mjs";
const base = () => JSON.parse(fs.readFileSync("bill-eval/shop/0.json")).bill;
test("a partial balance cannot replace a purchase total", async () => {
  for (const full of [true, false]) {
    const b = base();
    const source =
      b.source.split("Total 470")[0] +
      (full ? "Total 470\n" : "") +
      "Part paid: 95\nBalance due 375";
    const result = await readBill(
      source,
      async () => ({ ...b, total: 375, footer: "Balance due 375" }),
      async () => {
        throw Error();
      },
    );
    assert.equal(result.total, full ? 470 : null);
    if (!full) assert.throws(() => approve(draft(result)));
  }
});
test("partial payment requires exact paise and never changes purchases", () => {
  const d = draft({ ...base(), source: "Bill No. T-85\nPart paid: ₹ 29.25" });
  const e = approve(d);
  assert.equal(e.invoice, "T-85");
  assert.equal(unpaid(e), 44075);
  assert.equal(totals([e], e.date).today, 47000);
  assert.match(answer([e], "due"), /440.75 rupees/);
  assert.match(csv([e]), /29.25.*440.75/);
  assert.deepEqual(supplierDues([e, { ...e, paid: true }]), [
    { supplier: e.supplier, paise: 44075 },
  ]);
  for (const paidAmount of [0, null, NaN, -1, 470, 500, 9.021])
    assert.throws(() => approve({ ...d, paidAmount }));
  for (const source of [
    "Advance",
    "Paid\nPart paid 35",
    "Part paid: 35\nPart paid: 80",
    "Payment not clear",
  ])
    assert.throws(() => approve(draft({ ...base(), source })));
});
test("same supplier invoice is detected even before resolving a crossed price", () => {
  const d = draft(base()),
    old = approve(d),
    a = approve({ ...d, invoice: "A-34" });
  assert.ok(sameBill(a, old));
  assert.ok(matchesInvoice(a, { ...d, invoice: " a-34 " }));
  assert.ok(!sameBill(a, approve({ ...d, invoice: "A-35" })));
  assert.ok(
    !sameBill(a, approve({ ...d, invoice: "A-34", supplier: "Another shop" })),
  );
  d.bill.rows[0].label = "alternate transcription";
  assert.ok(sameBill(a, approve({ ...d, invoice: "A-34" })));
});
test("separate mixed units, skip unknown", () => {
  const e = approve(draft(base()));
  e.rows = ["g", "kg", "pkt", null].map((unit) => ({ ...e.rows[0], unit }));
  assert.deepEqual(
    inventory([e]).map((i) => i.unit),
    ["g", "kg", "pkt"],
  );
});
test("a missing model field retains other evidence without filling in a price", async () => {
  const b = base();
  delete b.rows[0].rate;
  b.warning = null;
  const result = await readBill(
    b.source,
    async () => b,
    async () => {
      throw Error();
    },
  );
  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].rate, null);
});
test("a defocused supplier image and upside down repeat are not selected twice", async () => {
  const file = "bill-eval/workflow/inputs/02.png";
  const frame = async (angle, blur) =>
    features(
      await sharp(file)
        .rotate(angle)
        .resize(288, 384, { fit: "fill" })
        .blur(blur)
        .ensureAlpha()
        .raw()
        .toBuffer(),
    );
  const frames = choose([
    await frame(0, 0.3),
    await frame(0, 6),
    await frame(180, 0.3),
  ]);
  assert.equal(frames.filter((f) => f.selected).length, 1);
  assert.ok(frames[1].quality < 6);
  assert.ok(frames[0].duplicate || frames[2].duplicate);
});
