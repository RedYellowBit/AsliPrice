import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
process.env.VERCEL = "1";
const { default: app } = await import("../server.mjs");
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--use-file-for-fake-audio-capture=" +
      resolve(".local/en-IN.wav") +
      "%noloop",
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => console.log(e.message));
  page.on("response", (r) => {
    if (r.url().includes("/api/")) console.log(r.status(), r.url());
  });
  await page.goto(
    (process.env.APP_URL || "http://127.0.0.1:" + server.address().port) + "/?audit",
  );
  const snap = async (name) =>
    page.screenshot({ path: ".local/" + name + ".png" });
  const widths = async () => {
    for (const width of [320, 1280, 390]) {
      await page.setViewportSize({ width, height: 844 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
  };
  const click = async (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await widths();
  await snap("start");
  assert.equal(
    await page.getByLabel("Camera photo").getAttribute("capture"),
    "environment",
  );
  await page.getByLabel("Bill photo").setInputFiles("public/kirana.png");
  await snap("reading");
  await page.locator(".confirm").waitFor({ timeout: 92000 });
  await widths();
  console.log(await page.locator("main").innerText());
  await page
    .locator("details")
    .first()
    .evaluate((d) => (d.open = true));
  await snap("photo");
  await page
    .locator("details")
    .first()
    .evaluate((d) => (d.open = false));
  await snap("review");
  await click("Check the maths");
  await page.getByRole("alert").waitFor();
  const soap = page.locator(".item").filter({ hasText: /Soap/i }).first();
  await soap.locator(".evidence").click();
  await page.locator("mark").waitFor();
  await soap.getByLabel("Rate").fill("25");
  for (const c of await page.locator(".item input[type=checkbox]").all())
    await c.check();
  await page.locator(".confirm input").check();
  await snap("confirm");
  await click("Check the maths");
  await page.locator(".voice").waitFor();
  await widths();
  await page.evaluate(() => window.scrollTo(0, 0));
  await snap("result");
  assert.match(await page.innerText("main"), /₹350.*₹360.*₹10/);
  await page.getByLabel("Explanation language").selectOption("hi-IN");
  await click("Listen");
  await page.waitForFunction(
    () => document.querySelector("audio")?.duration > 0,
  );
  await page.locator(".voice").scrollIntoViewIfNeeded();
  await snap("listen");
  await page.getByLabel("Explanation language").selectOption("en-IN");
  if (!process.env.APP_URL) {
    for (const action of ["Ask", "Dictate message"]) {
      if (action.startsWith("Dictate"))
        await page.locator(".voice summary").click();
      await click(action);
      await page.getByText("Stop recording").waitFor();
      await page.waitForTimeout(3800);
      await click("Stop recording");
      if (action === "Ask") {
        await page.getByText(/Heard/).waitFor();
        console.log(await page.innerText(".voice"));
        await snap("ask");
      } else {
        await page.waitForFunction(
          () => document.querySelector("textarea").value.length > 0,
        );
        console.log(await page.inputValue("textarea"));
        await page.locator("textarea").scrollIntoViewIfNeeded();
        await snap("draft");
      }
    }
  }
  await click("Edit charges");
  await page.getByLabel("Bill total").fill("350");
  await page.locator(".confirm input").check();
  await click("Check the maths");
  await page.getByRole("heading", { name: "The totals match" }).waitFor();
  await snap("match");
  console.log("passed");
} finally {
  await browser.close();
  server.close();
}
