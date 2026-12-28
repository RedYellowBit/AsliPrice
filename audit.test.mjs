import test from "node:test";
import assert from "node:assert/strict";
import { audit } from "./audit.ts";
import { grounded, readBill } from "./bills.mjs";
const row = {
  label: "oil",
  qty: 1.5,
  rate: 5.01,
  amount: 7.52,
  status: "clear",
  evidence: "oil 1.5 5.01 7.52",
};
const b = {
  rows: [row],
  total: 6.77,
  percent: 10,
  discount: 0.75,
  footer: "Total 6.77",
  warning: "",
};
test("extra digits require review even with a low Prism score", async () => {
  const evidence = "oil 1 80 90 90";
  const parsed = await readBill(
    evidence + "\nTotal 90",
    async () => ({
      ...b,
      rows: [{ ...row, qty: 1, rate: 80, amount: 90, evidence }],
      footer: "Total 90",
      discount: null,
      percent: null,
      total: 90,
    }),
    async () => ({ answers: { review: { noul: 0 } } }),
  );
  assert.equal(parsed.rows[0].rate, null);
  assert.throws(() => audit(parsed), /Review/);
});
test("frozen totals agree with independent integer sums", async () => {
  const { readFileSync } = await import("node:fs");
  const gold = JSON.parse(readFileSync("bill-eval/gold.json"));
  for (const [id, [charges, total, delta]] of Object.entries(gold)) {
    const reduction = { sample: 1000, garage: 8500 }[id] ?? 0;
    assert.equal(
      Math.round(total * 100) -
        charges.reduce((s, x) => s + Math.round(x * 100), 0) +
        reduction,
      delta,
      id,
    );
  }
});
test("half paise rounds up and percent is checked", () => {
  assert.equal(audit(b).flag, false);
  assert.equal(audit({ ...b, discount: null }).due, 677);
  assert.equal(audit({ ...b, total: 6.52, discount: 1 }).flag, true);
});
test("line mismatch separate from final discrepancy", () => {
  const r = audit({ ...b, rows: [{ ...row, rate: 5 }], total: 7 });
  assert.equal(r.lines[0].difference, 2);
  assert.equal(r.difference, 23);
});
test("missing numbers, invalid precision and unresolved cancellations", () => {
  for (const patch of [
    { amount: null },
    { qty: -1 },
    { amount: 1.005 },
    { status: "crossed" },
    { exclude: true },
  ])
    assert.throws(() => audit({ ...b, rows: [{ ...row, ...patch }] }));
  for (const patch of [
    { total: null },
    { discount: 8 },
    { percent: 101 },
    { total: NaN },
  ])
    assert.throws(() => audit({ ...b, ...patch }));
  assert.equal(
    audit({ ...b, rows: [{ ...row, rate: null }] }).lines[0].expected,
    null,
  );
});
test("source must support exact numbers and excerpts", () => {
  assert.equal(grounded(5, "oil 5", "oil 50"), null);
  assert.equal(grounded(125000, "1,25,000", "1,25,000"), 125000);
  assert.equal(grounded(5, "oil 5.01", "oil 5.01"), null);
  assert.equal(grounded(5, "oil 5", "milk 5"), null);
});
test("review cannot promote missing evidence to a fact", async () => {
  const r = await readBill(
    row.evidence,
    async () => ({ ...b, rows: [{ ...row, amount: 72 }] }),
    async () => {
      throw Error();
    },
  );
  assert.equal(r.rows[0].amount, null);
  assert.equal(r.total, null);
  assert.throws(() => audit(r));
});
test("discount is never added twice", async () => {
  const r = await readBill(
    row.evidence + "\nDiscount 10% 0.75\nTotal 6.77",
    async () => ({
      ...b,
      rows: [row, { ...row, evidence: "Discount 10% 0.75" }],
    }),
    async () => {
      throw Error();
    },
  );
  assert.equal(audit(r).due, 677);
});
