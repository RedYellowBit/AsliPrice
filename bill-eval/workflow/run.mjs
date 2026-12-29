import { chromium } from "@playwright/test";
import fs from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { createHash } from "node:crypto";
process.env.VERCEL = "1";
const live = process.argv.includes("--live");
const dir = "bill-eval/workflow/";
const manual = JSON.parse(fs.readFileSync(dir + "manual.json"));
const invoices = [
  ...manual.mb1.split("\n").slice(1),
  ...manual.mb2.split("\n").slice(1),
];
const byPhoto = [0, 1, 2, 3, 4, 1, 5, 6, 7, 3, 8, 9, 10, 5, 11];
const out = resolve(process.env.RUN_DIR || ".local/run-" + Date.now());
fs.mkdirSync(out, { recursive: true });
const path = (n) => out + "/" + n + ".json";
const write = (n, v) =>
  fs.writeFileSync(path(n), JSON.stringify(v, null, 2) + "\n", { flag: "wx" });
const key = JSON.parse(fs.readFileSync(dir + "freeze.json"));
for (const [n, hash] of Object.entries(key))
  assert.equal(
    createHash("sha256")
      .update(
        fs.readFileSync(dir + (n == "expected.json" ? "" : "inputs/") + n),
      )
      .digest("hex"),
    hash,
  );
const native = global.fetch;
let events = [];
global.fetch = async (url, init) => {
  const response = await native(url, init);
  const model =
    typeof init?.body === "string" ? JSON.parse(init.body).model : undefined;
  if (model || String(url).endsWith("/parse"))
    events.push([model || "doc-ai/v1", response.status]);
  return response;
};
const { default: app } = await import("../../server.mjs");
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(5000);
  const btn = (name) => page.getByRole("button", { name, exact: true });
  let index = 0;
  const archived = process.env.ARCHIVE || dir + "live";
  // Reuse the first captured response if a test driver stops unexpectedly.
  await page.route("**/api/bill", async (r) => {
    const id = ++index;
    const file = live ? path(id) : archived + "/" + id + ".json";
    if (!live || fs.existsSync(file)) {
      const { bill, status } = JSON.parse(fs.readFileSync(file));
      return r.fulfill({ status, json: bill });
    }
    events = [];
    const t = performance.now();
    const res = await r.fetch({ timeout: 90000 });
    const bill = res.ok() ? await res.json() : null;
    write(id, {
      status: res.status(),
      ms: Math.round(performance.now() - t),
      events,
      bill,
    });
    await r.fulfill({ response: res });
  });
  const base = "http://127.0.0.1:" + server.address().port;
  await page.goto(base);
  for (const day of [1, 2]) {
    if (day === 2) {
      if (live) await wait(61000);
      await page.reload();
    }
    const photo = Array.from(
      { length: day === 1 ? 10 : 5 },
      (_, i) =>
        dir +
        "inputs/" +
        String(i + (day === 1 ? 1 : 11)).padStart(2, "0") +
        ".png",
    );
    const actions = [];
    const tap = async (el, name) => {
      await el.click();
      actions.push(name);
    };
    const start = performance.now();
    await tap(btn("Scan bills"), "scan");
    await page.locator('input[accept="image/*"]').setInputFiles(photo);
    actions.push("batch");
    for (let j = 0; j < photo.length; j++) {
      const id = (day === 1 ? 1 : 11) + j;
      const before = actions.length;
      const save = btn("Confirm and save");
      // Wait for the previous IndexedDB transaction and queue advance.
      await page
        .getByText(String(photo.length - j) + " left", { exact: true })
        .waitFor();
      await page
        .locator('.proof,button:text-is("Retry")')
        .first()
        .waitFor({ timeout: 95000 });
      if (await btn("Retry").count()) {
        await tap(btn("Skip bill"), "failed-read");
        continue;
      }
      const record = invoices[byPhoto[id - 1]].split(",");
      const [supplier, invoice] = record;
      const [discount, total, paid] = record.slice(-3).map(Number);
      const date = byPhoto[id - 1] < 8 ? "2026-12-28" : "2026-12-29";
      const fill = async (el, v, k) => {
        const current = await el.inputValue();
        if (current === String(v)) return;
        if (!(await el.isVisible()))
          await tap(page.locator(".edit summary"), "expand");
        if (await el.evaluate((e) => e.tagName === "SELECT"))
          await el.selectOption(v);
        else await el.fill(String(v));
        actions.push("field:" + k);
      };
      await tap(page.locator(".proof summary"), "evidence");
      await page.locator(".proof img").evaluate((img) => img.decode());
      await tap(page.locator(".proof summary"), "close");
      await fill(
        page.getByLabel("Supplier", { exact: true }),
        supplier,
        "supplier",
      );
      await fill(page.getByLabel(/Invoice no/), invoice, "invoice");
      await fill(page.locator("input[type=date]"), date, "date");
      await fill(
        page.locator("select:not([aria-label])"),
        paid === total ? "paid" : paid ? "partial" : "due",
        "payment",
      );
      if (paid && paid !== total)
        await fill(page.getByLabel(/Amount paid/), paid, "paidAmount");
      if (!(await page.getByText(/Already saved/).count())) {
        for (let i = 0; i < 2; i++) {
          const row = page.locator('[data-line="' + i + '"]');
          if (!(await row.count())) {
            if (!(await page.locator(".edit button").last().isVisible()))
              await tap(page.locator(".edit summary"), "expand");
            await tap(page.getByText("+ Add charge"), "add");
          }
          const names = ["Item", "Qty", "Unit", "Rate", "Amount"];
          for (const [n, name] of names.entries())
            await fill(
              row.getByLabel(name, { exact: true }),
              record[2 + i * 5 + n],
              name,
            );
          if (await row.getByText("Verified").count())
            await tap(row.getByText("Verified"), "verify");
        }
        for (let i = 2; i < (await page.locator("[data-line]").count()); i++) {
          const box = page
            .locator('[data-line="' + i + '"]')
            .getByText("Exclude");
          if (!(await box.isVisible()))
            await tap(page.locator(".edit summary"), "expand");
          await tap(box, "exclude");
        }
        await fill(
          page.getByLabel("Discount", { exact: true }),
          discount || "",
          "discount",
        );
        await fill(page.getByLabel("%", { exact: true }), "", "percent");
        await fill(
          page.getByLabel("Bill total", { exact: true }),
          total,
          "total",
        );
      }
      if (await page.getByText(/Already saved/).count())
        await tap(btn("Skip bill"), "skip-duplicate");
      else await tap(save, "save");
      console.log(id, actions.slice(before));
    }
    await page.locator(".tabs").waitFor();
    assert.equal(index, day === 1 ? 10 : 15);
    await tap(page.locator(".dues summary"), "supplier-balances");
    const dues = await page.locator(".dues p").allTextContents();
    const posting = Math.round(performance.now() - start),
      mark = actions.length;
    const search = performance.now();
    await tap(btn("Inventory"), "inventory");
    const rice = page.locator(".entry").filter({ hasText: "Rice" });
    for (const item of await rice.all())
      await tap(item.locator("summary"), "open-history");
    const history = await rice.allInnerTexts();
    const lookup = Math.round(performance.now() - search);
    const saved = await page.evaluate(
      () =>
        new Promise((ok) => {
          const db = indexedDB.open("asliprice-shop");
          db.onsuccess = () => {
            const q = db.result
              .transaction("purchases")
              .objectStore("purchases")
              .getAll();
            q.onsuccess = () => {
              ok(q.result);
              db.result.close();
            };
          };
        }),
    );
    const result = {
      day,
      posting,
      lookup,
      actions,
      postingActions: mark,
      fields: actions.filter((x) => x.startsWith("field:")).length,
      dues,
      history,
      saved,
    };
    console.log(day, posting, lookup, actions.length, result.fields, dues);
    if (!fs.existsSync(path("day" + day))) write("day" + day, result);
  }
} finally {
  await browser.close();
  server.close();
}
