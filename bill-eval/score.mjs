import fs from "node:fs";
import { audit } from "../audit.ts";
const gold = JSON.parse(fs.readFileSync("bill-eval/gold.json"));
function hits(text, values) {
  const tokens = text.match(/\b\d+\.\d{2}\b/g)?.map(Number) || [];
  return values.filter((x) => {
    const i = tokens.indexOf(x);
    if (i < 0) return false;
    tokens.splice(i, 1);
    return true;
  }).length;
}
const data = [];
for (const [id, [charges, total, delta]] of Object.entries(gold)) {
  const b = JSON.parse(fs.readFileSync(".local/" + id + ".json"));
  const values = [...charges, total];
  let difference = null;
  try {
    difference = audit(b).difference;
  } catch {}
  data.push({
    id,
    ms: b.ms,
    charges: b.rows.map((r) => r.amount),
    total: b.total,
    discount: b.discount,
    percent: b.percent,
    exactCharges:
      JSON.stringify(b.rows.map((r) => r.amount)) === JSON.stringify(charges),
    exactTotal: b.total === total,
    difference,
    correct: difference === null ? null : difference === delta,
    ...(id.startsWith("c") && {
      expected: values.length,
      windows: hits(fs.readFileSync(".local/" + id + ".txt", "utf8"), values),
      docAI: hits(b.source, values),
    }),
  });
}
console.table(data);
fs.writeFileSync(
  "bill-eval/results.json",
  JSON.stringify(data, null, 2) + "\n",
);
