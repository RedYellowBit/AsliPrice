import test from "node:test";
import assert from "node:assert/strict";
import { readBill, layout } from "./bills.mjs";
import { audit, rowHint } from "./audit.ts";
import { readFileSync } from "node:fs";
test("table, native digits and strike markup survive normalisation", () => {
  assert.equal(
    layout("<tr><td>దాల్</td><td>౨</td><td><del>३</del> ४</td></tr>"),
    "దాల్ 2 ~~3~~ 4",
  );
});
const read = async (source, rows) =>
  readBill(
    source,
    async () => ({
      rows,
      discount: null,
      percent: null,
      total: null,
      warning: "",
      footer: "",
    }),
    async () => {
      throw Error();
    },
  );
test("unlabelled corrections cannot become a verified price", async () => {
  const b = await read("दाल 2 32 35 70\nकुल 70", [
    {
      label: "item",
      qty: 2,
      rate: 32,
      amount: 35,
      status: "clear",
      evidence: "दाल 2 32 35 70",
    },
  ]);
  const r = b.rows[0];
  assert.equal(r.label, "दाल");
  assert.equal(r.rate, null);
  assert.equal(r.amount, null);
  assert.match(rowHint(r), /Unreadable/);
  assert.throws(() => audit(b));
  Object.assign(r, { checked: true, rate: 35, amount: 70 });
  assert.equal(audit(b).flag, false);
});
test("duplicate totals require human selection", async () => {
  const b = await read("oil 3\nTotal 3\nBalance Due 5", [
    {
      label: "oil",
      qty: null,
      rate: null,
      amount: 3,
      status: "clear",
      evidence: "oil 3",
    },
  ]);
  assert.equal(b.total, null);
  assert.throws(() => audit(b));
});
test("a quantity cannot also supply an unstated unit price", async () => {
  const evidence = "4 Air filters ₹16.00";
  const b = await read(evidence + "\nTotal 16", [
    { label: "item", qty: 4, rate: 4, amount: 16, evidence, status: "clear" },
  ]);
  assert.equal(b.rows[0].rate, null);
  assert.equal(b.rows[0].label, "Air filters");
  assert.equal(b.rows[0].status, "uncertain");
});
test("separate printed occurrences support equal rates and amounts", async () => {
  const evidence = "Valve 1 125 125";
  const b = await read(evidence + "\nDisc. 20% 25 Grand Total 100", [
    {
      label: "Valve",
      qty: 1,
      rate: 125,
      amount: 125,
      evidence,
      status: "clear",
    },
  ]);
  assert.equal(b.discount, 25);
  assert.equal(b.percent, 20);
  assert.equal(b.total, 100);
  assert.equal(audit(b).lines[0].expected, 12500);
});
test("a fee with a printed rate needs review and is counted only once", async () => {
  const r = {
    label: "Parts",
    qty: 1,
    rate: 100,
    amount: 100,
    evidence: "Parts 1 100 100",
    status: "clear",
  };
  const t = "Service charge 7.5% ₹7.50";
  const source = r.evidence + "\n" + t + "\nTotal 107.50";
  const b = await read(source, [r]);
  assert.equal(b.rows[1].amount, 7.5);
  assert.throws(() => audit(b));
  b.rows[1].checked = true;
  assert.equal(audit(b).flag, false);
  assert.equal((await read(source, [r, b.rows[1]])).rows.length, 2);
});
test("a correct sum can conceal an incorrect multiplication", () => {
  const g = JSON.parse(readFileSync("bill-eval/v2/gold.json"));
  for (const c of Object.values(g)) {
    const rows = c.rows.map(([qty, rate, amount]) => ({
      qty,
      rate,
      amount,
      status: "clear",
    }));
    const a = audit({
      rows,
      total: c.total,
      discount: c.discount ?? null,
      percent: c.percent ?? null,
    });
    assert.equal(a.difference, c.delta);
    assert.equal(
      a.lines.findIndex((l) => l.difference),
      c.line ?? -1,
    );
    if (c.line != null)
      assert.match(rowHint(rows[c.line]), /Possible mismatch/);
  }
});
