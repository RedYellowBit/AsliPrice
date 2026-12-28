import fs from "node:fs";
import { audit } from "../../audit.ts";
const gold = JSON.parse(fs.readFileSync("bill-eval/v2/gold.json"));
const results = [];
for (const [id, g] of Object.entries(gold)) {
  const path = ".local/" + (id.startsWith("c") ? id : "c" + id);
  const b = JSON.parse(fs.readFileSync(path + ".json"));
  const tokens = [...g.rows.map((r) => r[2]), g.total];
  function hits(text) {
    const pool = (text.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    return tokens.filter((x) => {
      const i = pool.indexOf(x);
      if (i < 0) return false;
      pool.splice(i, 1);
      return true;
    }).length;
  }
  const rows = b.rows.map((r) => [r.qty, r.rate, r.amount]);
  let delta = null,
    line = null;
  try {
    const a = audit(b);
    delta = a.difference;
    line = a.lines.findIndex((l) => l.difference);
  } catch {}
  results.push({
    id,
    ms: b.ms,
    rows,
    total: b.total,
    discount: b.discount,
    percent: b.percent,
    matchedFields: g.rows.flatMap((r, i) =>
      r.filter((v, k) => v !== null && rows[i]?.[k] === v),
    ).length,
    fields: g.rows.flat().filter((x) => x !== null).length,
    amountsExact:
      JSON.stringify(rows.map((r) => r[2])) ===
      JSON.stringify(g.rows.map((r) => r[2])),
    totalExact: b.total === g.total,
    delta,
    line,
    correct:
      delta === null ? null : delta === g.delta && line === (g.line ?? -1),
    expected: tokens.length,
    windows: hits(fs.readFileSync(path + ".txt", "utf8")),
    sarvam: hits(b.source),
  });
}
console.table(results.map(({ rows, ...r }) => r));
fs.writeFileSync(
  "bill-eval/v2/results.json",
  JSON.stringify(results, null, 2) + "\n",
);
