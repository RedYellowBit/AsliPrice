// Opt-in live run. Local Express server with real Sarvam APIs. Two rate windows.
import { root, fresh } from "./lock.mjs";
import fs from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
const file = root + (process.argv[2] || "rerun.jsonl");
const fd = fs.openSync(file, "wx");
const native = globalThis.fetch;
let trace = [];
globalThis.fetch = async function (url, opts) {
  const r = await native(url, opts);
  const endpoint = new URL(url).pathname.split("/").at(-1);
  if (r.ok && ["results", "completions"].includes(endpoint)) {
    const d = await r.clone().json();
    const event = { endpoint, usage: d.usage };
    if (endpoint === "completions") {
      event.input = JSON.parse(opts.body).messages.at(-1).content;
      event.output = d.choices[0].message.content;
    }
    trace.push(event);
  }
  return r;
};
process.chdir(root + "..");
process.env.PORT = "5189";
process.env.HOST = "127.0.0.1";
delete process.env.VERCEL;
await import("../server.mjs");
const start = performance.now();
for (let i = 0; i < fresh.length; i += 2) {
  if (i === 10) await wait(Math.max(0, 61500 - performance.now() + start));
  trace = [];
  const utc = new Date().toISOString(),
    begin = performance.now();
  const offers = await Promise.all(
    fresh.slice(i, i + 2).map(async (g) => {
      const r = await native("http://127.0.0.1:5189/api/offer", {
        method: "POST",
        body: fs.readFileSync(root + "inputs/" + g.id + ".png"),
        headers: { "Content-Type": "image/png", "x-asliprice": "1" },
      });
      const body = r.ok ? await r.json() : await r.text();
      return {
        id: +g.id,
        status: r.status,
        elapsed: Math.round(performance.now() - begin),
        body,
      };
    }),
  );
  const ms = Math.round(performance.now() - begin);
  fs.writeSync(fd, JSON.stringify({ utc, ms, offers, trace }) + "\n");
  console.log(
    offers.map((o) => [o.id, o.status]),
    ms,
  );
}
fs.closeSync(fd);
process.exit();
