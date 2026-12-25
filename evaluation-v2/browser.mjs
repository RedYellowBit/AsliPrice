// Replay actual recorded responses in the built React app without external requests.
import { root, json, read, fresh, labels } from "./lock.mjs";
import { normalize } from "../terms.mjs";
import assert from "node:assert/strict";
import express from "express";
import { chromium } from "@playwright/test";
import { once } from "node:events";
const app = express();
app.use(express.static(root + "../dist"));
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 820 } });
  const results = read("results.csv")
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((row) => row.split(","));
  const sets = [
    [
      "original",
      labels("../evaluation/gold.csv"),
      ["base", "final"].flatMap((k) =>
        json("../evaluation/recorded/" + k + ".json"),
      ),
      "../evaluation/inputs/",
    ],
    [
      "fresh",
      fresh,
      read("observed.jsonl")
        .trim()
        .split("\n")
        .map((x) => JSON.parse(x)),
      "inputs/",
    ],
  ];
  for (const [name, refs, trials, dir] of sets) {
    let count = 0;
    for (const t of trials) {
      if (t.offers.length !== 2) continue;
      const g = t.offers.map((r) => refs[r.id - 1]);
      const records = {};
      for (const r of t.offers) {
        const e = t.trace.find(
          (x) =>
            x.input?.startsWith(r.body.source) ||
            x.input?.includes(r.body.source.split("\n")[0]),
        );
        records[r.id] = normalize(
          JSON.parse(e.output.trim().replace(/^```(?:json)?|```$/gi, "")),
          e.input,
        );
      }
      await page.goto("http://127.0.0.1:" + server.address().port);
      await page.evaluate((saved) => {
        window.fetch = async (url, { body }) => {
          if (url !== "/api/offer") throw Error("Unexpected request");
          return Response.json(saved[parseInt(body.name)]);
        };
      }, records);
      await page.locator("#amount").fill(g[0].cart);
      for (let j = 0; j < 2; j++)
        await page
          .locator("input[type=file]")
          .nth(j)
          .setInputFiles(root + dir + g[j].id + ".png");
      await page.getByText("Read offers").click();
      await page.locator(".terms").nth(1).waitFor();
      for (let j = 0; j < 2; j++) {
        const area = page.locator(".terms").nth(j),
          fields = area.locator(".fields input"),
          ref = g[j];
        if (!ref.fee && !(await fields.nth(2).inputValue()))
          await fields.nth(2).fill("0");
        if (!ref.min && !(await fields.nth(3).inputValue()))
          await fields.nth(3).fill("0");
        if (
          !ref.cap &&
          ref.type === "percent" &&
          (await area.locator(".check input").count())
        )
          await area.locator(".check input").check();
        await area
          .locator("label:not(.benefit) > select")
          .last()
          .selectOption(ref.eligible);
      }
      await page.locator("fieldset > .check input").check();
      await page.getByText("Compare offers").click();
      await page.locator(".winner,[role=alert]").waitFor();
      const text = await page.locator("article").innerText();
      const got = (await page.locator(".winner").count())
        ? text.match(/Offer ([AB]) wins/)?.[1] ||
          (/same/.test(text) ? "tie" : "none")
        : "review";
      const ref = results.find(
        ([set, id, v]) => name === set && id === g[0].id && v === "after",
      );
      if (got !== ref[10])
        console.log(
          text.slice(-400),
          await page
            .locator("input")
            .evaluateAll((els) => els.map((x) => [x.value, x.checked])),
        );
      assert.equal(got, ref[10], name + " " + g[0].id);
      if (name === "original") assert.equal(got, g[0].winner);
      if (got !== "review") assert.equal(got, g[0].winner);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      count++;
    }
    console.log(name, count, "browser decisions matched replay at 360 px");
  }
} finally {
  await browser.close();
  server.close();
}
