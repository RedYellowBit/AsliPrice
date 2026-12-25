// Opt-in test. Uses two live Sarvam parses on a cold cache.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const base = "http://127.0.0.1:5173";
  const offers = [];
  page.on("response", async (r) => {
    if (r.url().endsWith("/api/offer") && r.ok()) offers.push(await r.json());
  });
  const images = [];
  for (const text of [
    "10% off up to Rs 50 on orders over Rs 500",
    "Flat Rs 80 off on orders of Rs 500 or more. Extra fee Rs 10.",
  ]) {
    await page.setViewportSize({ width: 990, height: 160 });
    await page.setContent(
      '<body style="font:30px Arial;padding:25px">' + text + "</body>",
    );
    images.push(await page.screenshot());
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  const checkWidth = async () =>
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await checkWidth();
  await page.locator("#amount").fill("1000");
  for (const [i, buffer] of images.entries()) {
    await page
      .locator("input[type=file]")
      .nth(i)
      .setInputFiles({ name: "offer.png", mimeType: "image/png", buffer });
  }
  await page.getByText("Read offers").click();
  await page.locator(".check,.warn").first().waitFor({ timeout: 65000 });
  console.log(offers);
  await checkWidth();
  for (const select of await page
    .locator(".terms > label:not(.benefit) select")
    .all())
    await select.selectOption("yes");
  await page.getByRole("checkbox").check();
  await page.getByText("Compare offers").click();
  console.log(await page.locator("article").innerText());
  await checkWidth();
  assert.match(
    await page.locator("article").innerText(),
    /Offer B wins[\s\S]*You save ₹70[\s\S]*₹20 better/,
  );
  assert(offers.find((o) => o.kind === "percent").exclusive);
  assert(offers.every((o) => o.source.includes(o.eligibility)));
} finally {
  await browser.close();
}
