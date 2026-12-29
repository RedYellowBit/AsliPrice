import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { resolve } from "node:path";
process.env.VERCEL = "1";
const { default: app } = await import("../../server.mjs");
const s = app.listen(0, "127.0.0.1");
await new Promise((r) => s.once("listening", r));
const voice = process.argv.includes("--voice");
const hindi = process.argv.includes("--hindi");
const browser = await chromium.launch({
  channel: "chrome",
  args: voice
    ? [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        "--use-file-for-fake-audio-capture=" +
          resolve(
            hindi
              ? "bill-eval/workflow/question-hi.wav"
              : "bill-eval/shop/question-te.wav",
          ) +
          "%noloop",
      ]
    : [],
});
try {
  const p = await browser.newPage({
    viewport: { width: 320, height: 780 },
    isMobile: true,
    hasTouch: true,
  });
  p.setDefaultTimeout(9500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  const root = process.env.APP_URL || "http://127.0.0.1:" + s.address().port;
  let calls = 0;
  if (!process.argv.includes("--live"))
    await p.route("**/api/bill", (route) => {
      const record = JSON.parse(
        fs.readFileSync("bill-eval/shop/" + (calls++ % 2) + ".json"),
      );
      return route.fulfill({ json: record.bill });
    });
  else
    p.on("response", (r) => {
      if (r.url().includes("/api/bill")) {
        calls++;
        console.log(r.status());
      }
    });
  const fits = async () =>
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      await p.locator("body").innerText(),
    );
  const btn = (name) => p.getByRole("button", { name, exact: true });
  await p.goto(root);
  for (const width of [320, 390, 1280]) {
    await p.setViewportSize({ width, height: 760 });
    for (const lang of ["hi-IN", "te-IN", "en-IN"]) {
      await p.locator(".top select").selectOption(lang);
      await fits();
    }
  }
  await p.setViewportSize({ width: 320, height: 760 });
  await btn("Scan bills").tap();
  await fits();
  await p
    .locator("input[capture]")
    .setInputFiles("bill-eval/shop/controlled.mp4");
  await p.locator(".clips").waitFor();
  await fits();
  assert.equal(await p.locator(".clips button").count(), 2);
  await p.locator(".clips button").last().tap();
  await p.getByText(/All frames/).tap();
  assert.equal(await p.locator(".clips button").count(), 16);
  assert.equal(await p.getByText(/Blur/).count(), 2);
  assert.equal(calls, 0);
  await p.locator(".clips button").nth(6).tap();
  await btn("Read bills (2)").tap();
  const save = btn("Confirm and save");
  await save.waitFor({ timeout: 80000 });
  await fits();
  const count = () =>
    p.evaluate(
      () =>
        new Promise((ok) => {
          const db = indexedDB.open("asliprice-shop");
          db.onsuccess = () => {
            const q = db.result
              .transaction("purchases")
              .objectStore("purchases")
              .count();
            q.onsuccess = () => {
              ok(q.result);
              db.result.close();
            };
          };
        }),
    );
  assert.equal(await count(), 0);
  await save.tap();
  await p.locator("div.exception").first().waitFor({ timeout: 80000 });
  assert.equal(await count(), 1);
  assert.ok(await save.isDisabled());
  await fits();
  const oil = p.locator("div.exception").first();
  await oil.getByLabel("Item").fill("Oil");
  await oil.getByLabel("Rate").fill("130");
  await oil.getByText("Verified").tap();
  assert.ok(await save.isDisabled());
  await oil.getByLabel("Rate").fill("120");
  await oil.getByText("Verified").tap();
  await save.tap();
  await p.locator(".tabs").waitFor();
  assert.equal(await count(), 2);
  assert.equal(calls, 2);
  await fits();
  assert.equal(await p.locator(".balance strong").last().innerText(), "₹490");
  await p.reload();
  await btn("View khata").tap();
  await p.locator(".entry").first().waitFor();
  await btn("Inventory").tap();
  await fits();
  assert.match(
    await p.locator(".entry").filter({ hasText: "Rice" }).innerText(),
    /7 kg/,
  );
  const download = p.waitForEvent("download");
  await p.getByText(/Export khata/).tap();
  const data = fs.readFileSync(await (await download).path(), "utf8");
  assert.equal(data.split("\r\n").length, 5);
  if (voice) {
    await btn("Home").tap();
    await p.locator(".top select").selectOption(hindi ? "hi-IN" : "te-IN");
    await p.locator("button.big").last().tap();
    await p.locator("button.primary").tap();
    await p.waitForTimeout(4200);
    await p.locator("button.primary").tap();
    await p.locator("audio").waitFor({ timeout: 45000 });
    await p.waitForFunction(
      () => document.querySelector("audio")?.duration > 0,
    );
    assert.match(await p.locator("h2").innerText(), /490|౪౯౦|४९०/);
    console.log(
      hindi ? "Hindi voice" : "Telugu voice",
      await p.locator("h2").innerText(),
    );
    await fits();
    await p.locator(".top select").selectOption("en-IN");
    await btn("Home").tap();
    await btn("View khata").tap();
  }
  await btn("Khata").tap();
  await p.locator(".entry summary").filter({ hasText: "Sai" }).first().tap();
  await btn("Mark paid").tap();
  await p.waitForFunction(
    () =>
      document.querySelector(".balance strong:last-child") &&
      document.querySelectorAll(".balance strong")[1].textContent === "₹0",
  );
  await p.reload();
  await p.waitForFunction(
    () => document.querySelectorAll(".balance strong")[1]?.textContent === "₹0",
  );
  if (!process.argv.includes("--live")) {
    let failures = 0;
    await p.route(
      "**/api/bill",
      (route) => {
        failures++;
        return failures === 1
          ? route.abort("connectionreset")
          : route.fulfill({ status: 502, body: "Unavailable" });
      },
      { times: 2 },
    );
    await btn("Scan bills").tap();
    await p
      .locator('input[accept="image/*"]')
      .setInputFiles("bill-eval/shop/0.jpg");
    for (const label of ["Rotate 90° and retry", "Retry"]) {
      await btn(label).waitFor();
      assert.equal(await save.count(), 0);
      assert.equal(await count(), 2);
      await btn(label).tap();
    }
    assert.equal(failures, 2);
    await p.getByText(/Already saved/).waitFor();
    assert.ok(await save.isDisabled());
    assert.equal(await count(), 2);
  }
  assert.deepEqual(errors, []);
  console.log(
    "Passed layout, frame override, review, mismatch block, confirm, persistence, purchases, export, settlement",
    calls,
  );
} finally {
  await browser.close();
  s.close();
}
