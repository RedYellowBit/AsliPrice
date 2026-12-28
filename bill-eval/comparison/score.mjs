import fs from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
for (const [name, hash] of Object.entries(read("hashes.json"))) {
  const data = fs.readFileSync(name === "gold.json" ? name : "blind/" + name);
  assert.equal(createHash("sha256").update(data).digest("hex"), hash);
}
const norm = (x) =>
  String(x)
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}]/gu, "");
const tokens = (x) => (String(x).match(/\d+(?:\.\d+)?/g) || []).map(Number);
function hits(text, expected) {
  const pool = tokens(text);
  return expected.filter((x) => {
    const i = pool.indexOf(x);
    if (i < 0) return false;
    pool.splice(i, 1);
    return true;
  }).length;
}
const gold = read("gold.json");
for (const system of ["windows", "asliprice", "chatgpt"]) {
  const cases = [];
  for (const [i, g] of gold.entries()) {
    const id = String(i + 1).padStart(2, "0");
    const path = system + "/" + id + ".json";
    if (system === "chatgpt" && !fs.existsSync(path)) continue;
    const b = read(path);
    const ref = [...g.rows.map((r) => r[3]), g.total];
    const result = { id, ms: b.ms ?? null };
    if (system !== "chatgpt") {
      const raw = norm(b.source ?? b.text);
      result.textLabels = g.rows.filter(([label]) =>
        raw.includes(norm(label)),
      ).length;
    }
    if (system !== "chatgpt")
      Object.assign(result, {
        tokenHits: hits(b.source ?? b.text, ref),
        tokenCount: ref.length,
      });
    if (system !== "windows") {
      const a = b.rows;
      assert(
        Array.isArray(a) &&
          ["match", "review", "mismatch"].includes(b.decision),
        path,
      );
      const delta = g.delta;
      const truth = delta !== 0 || !!g.lineDifferences;
      const review = b.decision === "review";
      const correct =
        b.decision === (truth ? "mismatch" : "match") &&
        b.delta === delta &&
        g.rows.every(
          ([, q, r], j) =>
            q === null ||
            r === null ||
            b.lineDifferences?.[j] === (g.lineDifferences?.[j] ?? 0),
        );
      Object.assign(result, {
        numeric: 0,
        expected: 0,
        extraValues: 0,
        itemNames: 0,
        charges: 0,
        missingCharges: 0,
        extraRows: Math.max(0, a.length - g.rows.length),
        evidence: 0,
        rows: g.rows.length,
        decision: b.decision,
        truth: truth ? "mismatch" : "match",
        correct,
        uncertainRows: a.filter((r) => r.status !== "clear").length,
        correctionFlagged: g.correction
          ? ["uncertain", "crossed"].includes(a[g.correction - 1]?.status)
          : null,
      });
      const score = (actual, target) => {
        if (target == null) {
          if (actual != null) result.extraValues++;
          return;
        }
        result.expected++;
        if (actual === target) result.numeric++;
      };
      for (const [j, [label, q, r, v]] of g.rows.entries()) {
        const row = a[j] ?? {};
        score(row.qty, q);
        score(row.rate, r);
        score(row.amount, v);
        if (norm(row.label) === norm(label)) result.itemNames++;
        if (row.amount === v) result.charges++;
        if (row.amount == null) result.missingCharges++;
        if (
          row.amount === v &&
          tokens(row.evidence).includes(v) &&
          norm(row.evidence).includes(norm(label))
        )
          result.evidence++;
      }
      for (const k of ["discount", "percent", "total"]) score(b[k], g[k]);
    }
    cases.push(result);
  }
  if (!cases.length) {
    console.log(system, "pending");
    continue;
  }
  const sums = {};
  for (const k of Object.keys(cases[0]))
    if (k !== "ms" && typeof cases[0][k] === "number")
      sums[k] = cases.reduce((s, c) => s + c[k], 0);
  const times = cases
    .map((c) => c.ms)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const median = times.length
    ? (times[Math.floor((times.length - 1) / 2)] +
        times[Math.floor(times.length / 2)]) /
      2
    : null;
  const report = {
    system,
    n: cases.length,
    sums,
    medianMs: median,
    timed: times.length,
    cases,
  };
  console.log(system, sums, median);
  if (system !== "windows")
    console.table(
      cases.map(
        ({
          id,
          decision,
          correct,
          charges,
          itemNames,
          extraValues,
          correctionFlagged,
        }) => ({
          id,
          decision,
          correct,
          charges,
          itemNames,
          extraValues,
          correctionFlagged,
        }),
      ),
    );
  fs.writeFileSync(
    system + "-report.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
