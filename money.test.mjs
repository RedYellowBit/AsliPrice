import test from "node:test";
import assert from "node:assert/strict";
import { calculate } from "./money.ts";
import { normalize } from "./terms.mjs";
const deal = {
  kind: "percent",
  value: 10,
  minimum: 500,
  exclusive: false,
  cap: 60,
  fee: 5,
};
test("cap before fees", () =>
  assert.deepEqual(calculate(1000, deal, true), {
    discount: 6000,
    fee: 500,
    saved: 5500,
    total: 94500,
    cashback: null,
  }));
test("minimum boundary and eligibility", () => {
  assert.equal(calculate(499.99, deal, true), null);
  assert.equal(calculate(500, deal, true).saved, 4500);
  assert.equal(calculate(500, { ...deal, exclusive: true }, true), null);
  assert.equal(calculate(800, deal, false), null);
});
test("cashback never lowers today's charge, even when capped", () => {
  const o = { ...deal, cashback: true };
  const r = calculate(1000, o, true);
  assert.equal(r.total, 100500);
  assert.equal(r.saved, -500);
  assert.equal(r.cashback, 6000);
  assert.equal(calculate(1000, { ...o, value: null }, true).cashback, null);
  assert.equal(calculate(1000, o, false), null);
});
test("flat, rounding and negative savings", () => {
  assert.equal(calculate(500.05, deal, true).saved, 4501);
  assert.equal(
    calculate(800, { ...deal, kind: "flat", fee: 11 }, true).saved,
    -100,
  );
  assert.equal(
    calculate(800, { ...deal, kind: "flat", value: 900, cap: null }, true)
      .total,
    500,
  );
});
test("reject bad data", () => {
  for (const value of [null, -5, 0, 110, 1.333])
    assert.throws(() => calculate(500, { ...deal, value }, true));
});
test("unknown inputs cannot produce a winner", () => {
  for (const field of ["cap", "fee", "minimum"])
    assert.throws(() => calculate(1000, { ...deal, [field]: null }, true));
  assert.throws(() => calculate(1000, deal, null));
  assert.throws(() =>
    calculate(1000, { ...deal, question: "Which tier?" }, true),
  );
  assert.equal(
    calculate(1000, { ...deal, cap: null, uncapped: true }, true).saved,
    9500,
  );
  assert.equal(calculate(1000, { ...deal, value: null }, false), null);
});
test("variable discounts, mixed benefits and percentage fees need clarification", () => {
  for (const source of [
    "Up to 10% off",
    "10% off with 5% cashback",
    "10% discount plus 3% processing fee",
  ]) {
    assert.throws(() => calculate(1000, normalize({ ...deal }, source), true));
  }
  assert.equal(
    normalize({ ...deal, kind: "flat" }, "Up to ₹50 off").value,
    null,
  );
});
test("example checkout savings account for the cap and extra fee", () => {
  const a = calculate(1000, { ...deal, value: 20, cap: 100, fee: 10 }, true);
  const b = calculate(1000, { ...deal, value: 15, cap: 200, fee: 0 }, true);
  assert.deepEqual([a.total, b.total, b.saved - a.saved], [91000, 85000, 6000]);
});
test("explicit flat amount and inclusive wording override model errors", () => {
  const o = normalize(
    { ...deal, kind: "flat", value: null, cap: 400, exclusive: true },
    "Flat Rs 400 instant discount on ₹4000 and above",
  );
  assert.equal(o.value, 400);
  assert.equal(o.exclusive, false);
  assert.equal(o.cashback, false);
});
test("instant cashback stays separate and variable rewards are unknown", () => {
  const o = normalize(
    { ...deal, kind: "flat", value: 50, cap: null },
    "Instant Cashback upto ₹50",
  );
  assert.equal(o.cashback, true);
  assert.equal(o.cap, 50);
  assert.equal(o.value, null);
});
