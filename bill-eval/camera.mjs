// Offline transport test. No third-party APIs receive the generated image.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import sharp from "sharp";
process.env.VERCEL = "1";
const { default: app } = await import("../server.mjs");
const s = app.listen(0, "127.0.0.1");
await new Promise((r) => s.once("listening", r));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 360, height: 760 },
  });
  let calls = 0;
  const sent = [];
  await page.route("**/api/bill", async (route) => {
    calls++;
    sent.push(route.request().postDataBuffer());
    await route.fulfill({ status: 502, body: "offline" });
  });
  await page.goto("http://127.0.0.1:" + s.address().port + "/?audit");
  const chooser = page.waitForEvent("filechooser");
  await page.getByText("Photograph bill").click();
  const c = await chooser;
  assert.equal(await c.element().getAttribute("capture"), "environment");
  const buffer = await sharp({
    create: { width: 3600, height: 1800, channels: 3, background: "#eeeeee" },
  })
    .png({ compressionLevel: 0 })
    .toBuffer();
  assert(buffer.length > 4194304);
  await c.setFiles({ name: "large.png", mimeType: "image/png", buffer });
  await page.getByRole("alert").waitFor();
  assert.equal(calls, 1);
  assert(sent[0].length < 4194304);
  const meta = await sharp(sent[0]).metadata();
  assert.equal(meta.width, 3000);
  assert.equal(meta.format, "jpeg");
  await page.getByText("Retry this photo").click();
  await page.getByRole("alert").waitFor();
  assert.equal(calls, 2);
  assert(sent[0].equals(sent[1]));
  console.log("Camera input, local resize and offline retry passed");
} finally {
  await browser.close();
  s.close();
}
