import test from "node:test";
import assert from "node:assert/strict";
import { calculate } from "./money.ts";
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
  }));
test("minimum boundary and eligibility", () => {
  assert.equal(calculate(499.99, deal, true), null);
  assert.equal(calculate(500, deal, true).saved, 4500);
  assert.equal(calculate(500, { ...deal, exclusive: true }, true), null);
  assert.equal(calculate(800, deal, false), null);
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
