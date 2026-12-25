import { json, read, root, fresh, labels } from "./lock.mjs";
import { normalize } from "../terms.mjs";
import { calculate } from "../money.ts";
import { stripTypeScriptTypes } from "node:module";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

// Load original code from git archive after checking its pre-benchmark SHA-256.
async function original(f) {
  const src = read("../node_modules/.qa/v1/" + f);
  assert.equal(
    createHash("sha256").update(src).digest("hex"),
    json("../evaluation/freeze.json").hashes["../" + f],
  );
  const js = f.endsWith(".ts") ? stripTypeScriptTypes(src) : src;
  return import(
    "data:text/javascript;base64," + Buffer.from(js).toString("base64")
  );
}
const versions = {
  before: { ...(await original("terms.mjs")), ...(await original("money.ts")) },
  after: { normalize, calculate },
};
const freshRuns = read(process.argv[2] || "observed.jsonl")
  .trim()
  .split("\n")
  .map((v) => JSON.parse(v));
assert.equal(freshRuns.length, 8);
assert(Date.parse(freshRuns[0].utc) > Date.parse(json("freeze.json").utc));
const oldRuns = ["base", "final"].flatMap((s) =>
  json("../evaluation/recorded/" + s + ".json"),
);
const csv = [
  "set,id,version,missedFields,marker,expectedPay,actualPay,expectedReward,actualReward,expectedPair,actualPair,question",
];
const quantile = (a, p) =>
  [...a].sort((x, y) => x - y)[Math.ceil(p * a.length) - 1];
const ratio = (a, predicate) => a.filter(predicate).length + "/" + a.length;
const details = {};
function evaluate(s, g, api) {
  const o = api.normalize({ ...s.raw }, s.input);
  const shopper = {
    ...o,
    minimum: o.minimum ?? (g.min ? null : 0),
    fee: o.fee ?? (g.fee ? null : 0),
    uncapped: !g.cap && g.type === "percent",
  };
  let paid = "review",
    reward = "";
  try {
    const r = api.calculate(
      +g.cart,
      shopper,
      g.eligible === "unknown" ? null : g.eligible === "yes",
    );
    paid = r ? String(r.total / 100) : "NA";
    if (r && o.cashback)
      reward = r.cashback === null ? "variable" : String(r.cashback / 100);
  } catch (e) {
    if (!(e instanceof Error) || e instanceof TypeError) throw e;
  }
  const fields = {
    cashback: g.type.startsWith("cash"),
    kind: g.type.endsWith("flat") ? "flat" : "percent",
    value: g.value ? +g.value : null,
    cap: g.cap ? +g.cap : null,
    minimum: g.min ? +g.min : null,
    fee: g.fee ? +g.fee : null,
  };
  if (g.rule) fields.exclusive = g.rule === "gt";
  const missed = Object.keys(fields).filter((k) => o[k] !== fields[k]);
  return { o, paid, reward, missed };
}
function decision(rows, cart) {
  if (rows.length === 1) return "solo";
  if (rows.some((r) => r.paid === "review")) return "review";
  const [a, b] = rows.map((r) => (r.paid === "NA" ? Infinity : +r.paid));
  return Math.min(a, b) >= cart ? "none" : a === b ? "tie" : a < b ? "A" : "B";
}
for (const [set, runs, refs] of [
  ["original", oldRuns, labels("../evaluation/gold.csv")],
  ["fresh", freshRuns, fresh],
]) {
  const trace = runs.flatMap((r) => r.trace);
  const cases = runs.flatMap((t) =>
    t.offers.map((r) => {
      assert.equal(r.status, 200);
      const event = t.trace.find(
        (e) =>
          e.input?.startsWith(r.body.source) ||
          e.input?.includes(r.body.source.split("\n")[0]),
      );
      assert(event);
      const raw = JSON.parse(
        event.output
          .trim()
          .replace(/^```(?:json)?|```$/gi, "")
          .trim(),
      );
      return { ...r, input: event.input, raw };
    }),
  );
  assert.deepEqual(
    cases.map((c) => c.id),
    refs.map((g) => +g.id),
  );
  const sum = (fn) => trace.reduce((v, e) => v + (fn(e.usage || {}) || 0), 0);
  const pages = sum((u) => u.pages_processed),
    cached = sum((u) => u.prompt_tokens_details?.cached_tokens);
  const input = sum((u) => u.prompt_tokens),
    output = sum((u) => u.completion_tokens);
  const lat = cases.map((c) => c.elapsed);
  const stats = (details[set] = {
    pages,
    input,
    cached,
    output,
    inr:
      pages * 0.5 + (10 * (input - cached) + 0.25 * cached + 25 * output) / 1e6,
    imageMedianMs: quantile(lat, 0.5),
    imageP95Ms: quantile(lat, 0.95),
    pairMedianMs: quantile(
      runs.filter((t) => t.offers.length === 2).map((t) => t.ms),
      0.5,
    ),
  });
  for (const [version, api] of Object.entries(versions)) {
    const rows = cases.map((s, i) => {
      const g = refs[i],
        r = evaluate(s, g, api);
      if ((set === "original") === (version === "before"))
        assert.deepEqual(r.o, s.body);
      return {
        ...r,
        g,
        marker: r.o.eligibility.toLowerCase().includes(g.marker),
      };
    });
    const pairs = [];
    for (let i = 0; i < rows.length; i += 2) {
      const group = rows.slice(i, i + 2),
        expected = group[0].g.winner;
      const actual = decision(group, +group[0].g.cart);
      if (set === "original" && version === "before")
        assert.equal(actual, runs[i / 2].winner);
      if (actual !== "solo") pairs.push({ actual, expected });
      for (const { g, paid, reward, missed, marker, o } of group)
        csv.push(
          [
            set,
            g.id,
            version,
            g.pay === "review" ? "unsupported" : missed.join(" "),
            marker,
            g.pay,
            paid,
            g.reward,
            reward,
            expected,
            actual,
            !!o.question,
          ].join(","),
        );
    }
    // Baseline #29 has known printed terms but unknown shopper status.
    // Keep the original extraction denominator independent of eligibility.
    const structured = (r) =>
      !["tier", "variable"].includes(r.g.type) && r.g.rule !== "conflict";
    const single = rows.filter(
      (r) => r.g.pay !== "review" && r.g.eligible !== "unknown",
    );
    const local = [];
    for (let round = 0; round < 110; round++) {
      const t = performance.now();
      for (let i = 0; i < cases.length; i++) evaluate(cases[i], refs[i], api);
      if (round >= 10) local.push((performance.now() - t) / cases.length);
    }
    stats[version] = {
      exact: ratio(rows.filter(structured), (r) => !r.missed.length),
      marker: ratio(rows, (r) => r.marker),
      nonempty: ratio(rows, (r) => !!r.o.eligibility),
      checkout: ratio(single, (r) => r.g.pay === r.paid),
      reward: ratio(
        rows.filter((r) => r.g.reward),
        (r) => r.g.reward === r.reward,
      ),
      review: ratio(
        pairs.filter((p) => p.expected === "review"),
        (p) => p.actual === "review",
      ),
      reviewByOffer: ratio(
        rows.filter((r) => r.g.pay === "review" || r.g.eligible === "unknown"),
        (r) => r.paid === "review",
      ),
      decision: ratio(
        pairs.filter((p) => p.expected !== "review"),
        (p) => p.expected === p.actual,
      ),
      overall: ratio(pairs, (p) => p.expected === p.actual),
      localMedianMicroseconds:
        Math.round(1000 * quantile(local, 0.5) * 10) / 10,
    };
  }
}
console.log(JSON.stringify(details, null, 2));
const prefix = process.argv[3] || "replay";
fs.writeFileSync(
  root + prefix + ".json",
  JSON.stringify(details, null, 2) + "\n",
);
fs.writeFileSync(root + prefix + ".csv", csv.join("\n") + "\n");
