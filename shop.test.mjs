import test from "node:test";
import { matchingFigures } from "./ledger.ts";
test("spoken translations must preserve amounts and dates", () => {
  assert.ok(matchingFigures("490 rupees.", "౪౯౦ రూపాయలు"));
  assert.ok(matchingFigures("12500.75 rupees.", "१२,५००.७५ रुपये"));
  assert.ok(!matchingFigures("490 rupees.", "940"));
  assert.ok(!matchingFigures("2026-12-28", "2026-12-23"));
});
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  approve,
  draft,
  inventory,
  totals,
  answer,
  invoiceDate,
  csv,
} from "./ledger.ts";
import { features, choose } from "./scan.ts";
import { readBill } from "./bills.mjs";
const get = (i) =>
  JSON.parse(readFileSync("bill-eval/shop/" + i + ".json")).bill;
test("unverified or inconsistent figures cannot reach the khata", () => {
  const d = draft(get(0));
  for (const b of [
    { total: null },
    { total: 480 },
    { discount: 30 },
    { rows: [{ ...d.bill.rows[0], rate: 23 }], total: 290 },
  ]) {
    assert.throws(() => approve({ ...d, bill: { ...d.bill, ...b } }));
  }
  for (const x of [{ payment: "" }, { supplier: " " }, { date: "2026-02-30" }])
    assert.throws(() => approve({ ...d, ...x }));
  assert.throws(() => approve(draft(get(1))));
});
test("credit card, partial and conflicting payment labels do not settle a bill", () => {
  for (const source of [
    "Credit Card",
    "Paid\nCredit",
    "Paid\nPartial",
    "Advance\nPaid",
    "Unpaid 200",
  ])
    assert.equal(draft({ ...get(0), source }).payment, "");
  assert.equal(invoiceDate("02.01.2026"), "2026-01-02");
  assert.equal(invoiceDate("2.1.26"), "");
});
test("replay archived rows with correction and confirm purchases by unit", async () => {
  const b = get(1),
    d = draft(
      await readBill(
        b.source,
        async () => b,
        async () => {
          throw Error();
        },
      ),
    );
  assert.equal(d.bill.rows[0].label, "Oil");
  assert.equal(d.payment, "due");
  Object.assign(d.bill.rows[0], { rate: 120, checked: true });
  const records = [approve(draft(get(0))), approve(d)];
  assert.deepEqual(totals(records, "2026-12-28"), { today: 96000, due: 49000 });
  assert.deepEqual(totals(records, "2026-12-29"), { today: 0, due: 49000 });
  assert.equal(inventory(records).find((i) => i.name === "Rice").qty, 7000);
  assert.match(answer(records, "last", "బియ్యం"), /2026-12-28/);
  assert.match(answer(records, "due"), /490 rupees/);
  assert.doesNotMatch(answer(records, "invalid"), /490/);
  records[1].rows[1].unit = "bags";
  assert.equal(inventory(records).length, 4);
  records[1].paid = true;
  assert.equal(totals(records).due, 0);
});
test("duplicate key ignores status and order, CSV escapes spreadsheet input", () => {
  const d = draft(get(0)),
    a = approve(d);
  d.payment = "due";
  d.bill.rows.reverse();
  assert.equal(approve(d).id, a.id);
  a.supplier = " =SUM(1,2)";
  assert.ok(csv([a]).includes('"\' =SUM(1,2)"'));
});
test("flat frames excluded, best repeat retained, similar frames remain recoverable", () => {
  const dark = features(new Uint8ClampedArray(288 * 384 * 4));
  const f = choose([
    dark,
    { signature: [1, 0], quality: 10 },
    { signature: [0, 1], quality: 20 },
    { signature: [1, 0], quality: 12 },
  ]);
  assert.deepEqual(
    f.map((x) => x.selected),
    [false, false, true, true],
  );
  assert.equal(f[1].duplicate, true);
});
