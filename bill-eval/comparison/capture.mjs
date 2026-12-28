import fs from "node:fs";
import { audit } from "../../audit.ts";
process.env.VERCEL = "1";
const { default: app } = await import("../../server.mjs");
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
try {
  for (let n = 1; n <= 10; n++) {
    const id = String(n).padStart(2, "0");
    const file = new URL("./blind/" + id + ".png", import.meta.url);
    const body = fs.readFileSync(file);
    const start = performance.now();
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/bill",
      {
        method: "POST",
        body,
        headers: { "Content-Type": "image/png", "x-asliprice": "1" },
      },
    );
    const b = r.ok ? await r.json() : { rows: [], error: r.status };
    try {
      const a = audit(b);
      b.decision = a.flag ? "mismatch" : "match";
      b.delta = a.difference / 100;
      b.lineDifferences = a.lines.map((x) =>
        x.difference === null ? null : x.difference / 100,
      );
    } catch {
      b.decision = "review";
      b.delta = null;
    }
    b.ms = Math.round(performance.now() - start);
    fs.writeFileSync(
      new URL("./asliprice/" + id + ".json", import.meta.url),
      JSON.stringify(b, null, 2) + "\n",
      { flag: "wx" },
    );
    console.log(id, r.status, b.decision, b.ms);
  }
} finally {
  server.close();
}
