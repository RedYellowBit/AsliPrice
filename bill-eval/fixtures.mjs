import { chromium } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({
  viewport: { width: 680, height: 800 },
  deviceScaleFactor: 1.5,
});
for (const [name, title, rows, foot] of [
  [
    "sample",
    "Kirana Store",
    [
      ["Rice", "2", "60", "120"],
      ["Oil", "1", "85", "85"],
      ["Soap", "2", "20", "40"],
    ],
    "Discount &nbsp; 10<br>Total Rs. &nbsp; 245",
  ],
  [
    "garage",
    "Bike service",
    [
      ["Oil", "2", "300", "600"],
      ["Labour", "1", "250", "250"],
    ],
    "Discount 10% &nbsp; 85<br>Total Rs. &nbsp; 765",
  ],
  [
    "mixed",
    "राशन / Grocery",
    [
      ["दाल", "1", "<s>80</s> 90", "90"],
      ["Milk", "2", "30", "60"],
    ],
    "कुल Total Rs. &nbsp; 160",
  ],
]) {
  await p.setContent(
    `<meta charset="UTF-8"><style>body{margin:0;width:680px;background:#fffbee;color:#1d3976;font: bold 38px "Ink Free";padding:30px 40px;box-sizing:border-box}small{font:18px Arial;color:#6e685a}h2{text-align:center;margin:17px}table{width:100%;font:inherit;border-collapse:collapse}td{border-bottom:2px solid #c3c9d2;padding:9px;text-align:right}td:first-child{text-align:left}tr:nth-child(2) td{transform:rotate(-3deg)}tr:nth-child(3) td{transform:translateY(4px) rotate(2deg)}p{text-align:right;margin:25px 0;transform:rotate(-2deg)}s{text-decoration-thickness:4px}</style><small>SYNTHETIC PRACTICE BILL</small><h2>${title}</h2><table>${[["Item", "Qty", "Rate", "Amt"], ...rows].map((r) => "<tr>" + r.map((x) => "<td>" + x + "</td>").join("") + "</tr>").join("")}</table><p>${foot}</p>`,
  );
  await p
    .locator("body")
    .screenshot({
      path: (name === "sample" ? "public/" : "bill-eval/") + name + ".png",
    });
}
await browser.close();
