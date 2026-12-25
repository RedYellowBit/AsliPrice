import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalize } from "./terms.mjs";
import { calculate } from "./money.ts";

const cases = new Map();
for (const split of ["base", "final"]) {
  for (const trial of JSON.parse(
    readFileSync(
      new URL("./evaluation/recorded/" + split + ".json", import.meta.url),
    ),
  )) {
    for (const { id, body } of trial.offers) {
      const raw = trial.trace.find((t) => t.input === body.source);
      cases.set(id, () => normalize(JSON.parse(raw.output), raw.input));
    }
  }
}
test("Kotak811 boundary conflict cannot silently exclude the shopper", () => {
  const o = cases.get(10)();
  assert.match(o.question, /conflict/);
  assert.throws(() => calculate(299, { ...o, fee: 0 }, true), /Unresolved/);
});
for (const id of [19, 20])
  test("Tier schedule " + id + " cannot reuse the lower cap", () => {
    const o = cases.get(id)();
    assert.match(o.question, /tiers/);
    for (const amount of [80000, 99999.99, 100000, 125000])
      assert.throws(
        () => calculate(amount, { ...o, fee: 0 }, true),
        /Unresolved/,
      );
  });
test("Equivalent thresholds and simple capped percentages stay comparable", () => {
  const o = normalize(
    cases.get(4)(),
    "10% off up to ₹500 on ₹4000 and above. Minimum spend ₹4,000.",
  );
  assert.equal(calculate(4000, { ...o, fee: 0 }, true).saved, 40000);
});
const phrases = {
  5: "Non EMI",
  6: "once per month",
  7: "first ever UPI",
  8: "only on first ever",
  9: "other users",
  13: "PLUSREST",
  14: "PLUSFAST",
  15: "first order",
  16: "first 3 orders",
  17: "HSBC Credit Card EMI",
  18: "IDBI Bank Credit",
  20: "Yes Bank Credit Card EMI",
  21: "NUEGOAB",
  23: "Thursday & Friday",
  29: "every Tuesday",
};
for (const [id, phrase] of Object.entries(phrases))
  test("Preserve grounded eligibility for case " + id, () => {
    const o = cases.get(+id)();
    assert(o.eligibility.replace(/\s+/g, " ").includes(phrase));
    for (const part of o.eligibility.split(" … "))
      assert(o.source.includes(part));
  });
test("Reject invented eligibility and keep exclusion context", () => {
  const o = cases.get(4)();
  assert.equal(
    normalize({ ...o, eligibility: "Free gift for members" }, o.source)
      .eligibility,
    "",
  );
  assert.match(
    normalize(
      { ...o, eligibility: "credit cards" },
      "Not valid on credit cards.",
    ).eligibility,
    /Not valid/,
  );
});
test("BHIM reward-only uncertainty leaves IDBI cheaper by ₹150", () => {
  const a = calculate(1200, { ...cases.get(5)(), fee: 0 }, true);
  const b = cases.get(6)();
  assert.match(b.rewardQuestion, /cashback/);
  const result = calculate(1200, { ...b, fee: 0 }, true);
  assert.equal(result.cashback, null);
  assert.equal(result.total - a.total, 15000);
});
test("Unknown reward does not waive spend, eligibility, fee or mixed-benefit checks", () => {
  const o = cases.get(6)();
  assert.throws(() => calculate(1200, { ...o, fee: 0 }, null));
  assert.throws(() => calculate(1200, { ...o, fee: null }, true));
  for (const question of [
    "What is the cashback amount and minimum spend?",
    "Is there a fee on this cashback amount?",
    "Which cards qualify for the cashback rate?",
  ]) {
    const offer = normalize({ ...o, question }, o.source);
    assert.throws(
      () => calculate(1200, { ...offer, fee: 0 }, true),
      /Unresolved/,
    );
  }
  assert.throws(
    () => calculate(1200, { ...cases.get(15)(), fee: 0 }, true),
    /Unresolved/,
  );
});
