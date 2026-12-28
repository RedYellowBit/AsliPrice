// Opt-in test. Uses two live Sarvam parses on a cold cache.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const base = process.env.APP_URL || "http://127.0.0.1:5173";
  const offers = [];
  page.on("response", async (r) => {
    if (r.url().endsWith("/api/offer") && r.ok()) offers.push(await r.json());
  });
  await page.goto(base + "/?offers");
  const checkWidth = async () => {
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  await checkWidth();
  await page.getByText("Try two example offers", { exact: false }).click();
  await page.locator(".drop img").nth(1).waitFor();
  assert.equal(await page.locator("#amount").inputValue(), "1000");
  await page.route("**/api/offer", async (route) => {
    await new Promise((r) => setTimeout(r, 400));
    await route.abort();
  });
  await page.getByText("Read offers").click();
  assert(await page.getByText("Reading both offers…").isDisabled());
  await page.getByRole("alert").waitFor();
  assert.equal(await page.locator(".drop img").count(), 2);
  await page.unrouteAll({ behavior: "wait" });
  if (process.env.OFFLINE_ONLY) {
    console.log("Layouts, loading state and offline recovery passed");
    process.exitCode = 0;
  } else {
    await page.getByText("Read offers").click();
    await page.locator(".terms,.warn").first().waitFor({ timeout: 95000 });
    console.log(offers);
    await checkWidth();
    for (const select of await page
      .locator(".terms > label:not(.benefit) select")
      .all())
      await select.selectOption("yes");
    await page.locator("fieldset > .check input").check();
    const fee = page.getByLabel("Extra fee ₹").first();
    await fee.fill("");
    await page.locator("fieldset > .check input").check();
    await page.getByText("Compare offers").click();
    assert((await page.getByRole("alert").innerText()).includes("fee"));
    await fee.fill("10");
    await page.locator("fieldset > .check input").check();
    await page.getByText("Compare offers").click();
    console.log(await page.locator("article").innerText());
    await checkWidth();
    assert.match(
      await page.locator("article").innerText(),
      /Offer B wins[\s\S]*You save ₹150[\s\S]*₹60 better/,
    );
    assert.equal(offers.length, 2);
    assert(offers.some((o) => o.value === 20 && o.fee === 10 && o.cap === 100));
    assert(offers.some((o) => o.value === 15 && o.fee === 0 && o.cap === 200));
    assert(offers.every((o) => o.source.includes(o.eligibility)));
  }
} finally {
  await browser.close();
}
