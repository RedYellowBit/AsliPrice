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
