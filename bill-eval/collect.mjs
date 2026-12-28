import fs from "node:fs";
process.env.VERCEL = "1";
const { default: app } = await import("../server.mjs");
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
async function call(path, body, type) {
  const start = Date.now();
  const r = await fetch(
    "http://127.0.0.1:" + server.address().port + "/api/" + path,
    {
      method: "POST",
      body,
      headers: { "x-asliprice": "1", "content-type": type },
    },
  );
  if (!r.ok) throw Error(path + " " + r.status);
  const data = await r.json();
  return { ...data, ms: Date.now() - start };
}
const fresh = process.argv.includes("--fresh");
try {
  for (const id of Object.keys(
    JSON.parse(
      fs.readFileSync(fresh ? "bill-eval/v2/gold.json" : "bill-eval/gold.json"),
    ),
  )) {
    try {
      const key = fresh && !id.startsWith("c") ? "c" + id : id;
      if (fresh && key !== id)
        fs.copyFileSync(
          (id === "kirana" ? "public/" : "bill-eval/v2/") + id + ".png",
          ".local/" + key + ".png",
        );
      const data = await call(
        "bill",
        fs.readFileSync(
          fresh
            ? ".local/" + key + ".png"
            : (id.startsWith("c")
                ? ".local/"
                : id === "sample"
                  ? "public/"
                  : "bill-eval/") +
                id +
                ".png",
        ),
        "image/png",
      );
      fs.writeFileSync(
        ".local/" + key + ".json",
        JSON.stringify(data, null, 2),
      );
      console.log(
        id,
        data.ms,
        data.rows.map((r) => [r.qty, r.rate, r.amount, r.status]),
        data.total,
        data.discount,
        data.percent,
        data.route,
        data.second,
      );
    } catch (e) {
      console.log(e.message);
      process.exitCode = 1;
    }
  }
} finally {
  server.close();
}
