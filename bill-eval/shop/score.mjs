import fs from "node:fs";
import assert from "node:assert/strict";
const read = (f) =>
  JSON.parse(fs.readFileSync(new URL(f + ".json", import.meta.url)));
const key = read("expected");
let found = 0,
  ocr = 0,
  labels = 0,
  numbers = 0,
  supplier = 0,
  date = 0,
  status = 0;
for (const [i, k] of key.bills.entries()) {
  const { bill: b, ms } = read(i);
  const win = read("windows" + i);
  const values = [...k.rows.map((r) => r[4]), k.total];
  function hits(text) {
    const list = (text.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    return values.filter((n) => {
      const j = list.indexOf(n);
      if (j === -1) return false;
      list.splice(j, 1);
      return true;
    }).length;
  }
  found += hits(b.source);
  ocr += hits(win.text);
  supplier += Number(k.supplier === b.supplier);
  date += Number(b.date?.split(/[-/]/).reverse().join("-") === k.date);
  status += Number(k.payment === b.payment);
  k.rows.forEach(([name, qty, unit, rate, amount], index) => {
    const row = b.rows[index];
    labels += Number(name === row?.label);
    numbers +=
      Number(row?.qty === qty) +
      Number(row?.rate === rate) +
      Number(row?.amount === amount);
    assert.equal(qty * rate, amount);
  });
  assert.equal(
    k.rows.reduce((sum, r) => sum + r[4], 0) - (k.discount ?? 0),
    k.total,
  );
  assert.equal(b.total, k.total);
  assert.equal(b.discount, k.discount);
  console.log(k.supplier, ms, win.ms);
}
const { frames, ms } = read("frames");
console.log({
  found,
  ocr,
  labels,
  numbers,
  supplier,
  date,
  status,
  frames: frames.length,
  ms,
  selected: frames.filter((s) => s.includes("✓")),
  blur: frames.filter((s) => s.includes("Blur")).length,
});
