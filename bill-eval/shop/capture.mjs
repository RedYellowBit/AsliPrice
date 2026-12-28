import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
process.env.VERCEL = "1";
const { default: app } = await import("../../server.mjs");
const s = app.listen(0, "127.0.0.1");
await new Promise((r) => s.once("listening", r));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 360, height: 760 },
    isMobile: true,
    hasTouch: true,
  });
  p.on("pageerror", (e) => console.log(e.message));
  const base = "http://127.0.0.1:" + s.address().port;
  await p.goto(base);
  await p.getByText("Scan bills").click();
  const start = Date.now();
  await p
    .locator("input[capture]")
    .setInputFiles("bill-eval/shop/controlled.mp4");
  await p.locator(".clips").waitFor({ timeout: 10000 });
  const ms = Date.now() - start;
  await p.getByText(/All frames/).click();
  const frames = await p
    .locator(".clips button")
    .evaluateAll((btns) => btns.map((b) => b.innerText));
  console.log(ms, frames);
  const dir = ".local/shop-run/";
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    dir + "frames.json",
    JSON.stringify({ ms, frames }, null, 2),
  );
  assert.equal(frames.filter((x) => x.includes("✓")).length, 2);
  const selected = await p
    .locator(".clips [aria-pressed=true]")
    .evaluateAll((bs) => bs.map((b) => +b.dataset.time));
  for (const [i, t] of selected.entries()) {
    const img = await p.evaluate(async (time) => {
      const v = document.querySelector("video");
      if (v.currentTime !== time)
        await new Promise((ok) => {
          v.onseeked = ok;
          v.currentTime = time;
        });
      const c = document.createElement("canvas");
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext("2d").drawImage(v, 0, 0);
      return c.toDataURL("image/jpeg", 0.94).split(",")[1];
    }, t);
    const buf = Buffer.from(img, "base64");
    fs.writeFileSync(dir + i + ".jpg", buf);
    if (!process.argv.includes("--live")) continue;
    const begin = Date.now();
    const res = await fetch(base + "/api/bill", {
      method: "POST",
      headers: { "content-type": "image/jpeg", "x-asliprice": "1" },
      body: buf,
    });
    assert.ok(res.ok);
    const record = { ms: Date.now() - begin, bill: await res.json() };
    fs.writeFileSync(dir + i + ".json", JSON.stringify(record, null, 2));
    console.log(record.ms, JSON.stringify(record.bill));
  }
} finally {
  await browser.close();
  s.close();
}
