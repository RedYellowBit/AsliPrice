import { useState, useEffect, useRef } from "react";
import {
  ReceiptText,
  ImagePlus,
  Mic,
  Volume2,
  ArrowRight,
  LoaderCircle,
} from "lucide-react";
import { audit, type Bill, type Row } from "./audit";
import "./auditor.css";

async function post(path: string, body: Blob) {
  const r = await fetch("/api/" + path, {
    method: "POST",
    headers: { "x-asliprice": "1" },
    body,
    signal: AbortSignal.timeout(89000),
  });
  if (!r.ok)
    throw Error(
      r.status === 429
        ? "Request limit reached. Try later."
        : path === "bill"
          ? "Could not read this bill. Try a clearer crop or retry."
          : "Voice service unavailable. Please retry.",
    );
  return r.json();
}
function Voice({
  summary,
  discount,
  total,
}: {
  summary: string;
  discount: string;
  total: string;
}) {
  const [lang, language] = useState("en-IN"),
    [busy, set] = useState(""),
    [draft, write] = useState(""),
    [heard, hear] = useState(""),
    [answer, reply] = useState(summary),
    [translation, show] = useState(""),
    [audio, play] = useState(""),
    [error, fail] = useState("");
  const mic = useRef<MediaRecorder | null>(null);
  useEffect(
    () => () => {
      if (audio) URL.revokeObjectURL(audio);
    },
    [audio],
  );
  async function run(task: string) {
    set("Working…");
    fail("");
    try {
      if (task === "listen" || task === "translate") {
        const data = await post(
          task + "?lang=" + lang,
          new Blob([answer], { type: "text/plain" }),
        );
        show(data.text);
        if (data.audio)
          play(
            URL.createObjectURL(
              new Blob(
                [Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0))],
                { type: "audio/wav" },
              ),
            ),
          );
      } else {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        const clips: Blob[] = [];
        try {
          const recorder = new MediaRecorder(stream);
          recorder.ondataavailable = (e) => clips.push(e.data);
          await new Promise<void>((resolve, reject) => {
            recorder.onstop = () => resolve();
            recorder.onerror = () => reject(Error("Recording failed."));
            recorder.start();
            mic.current = recorder;
            set("Stop recording");
            setTimeout(() => {
              if (recorder.state === "recording") recorder.stop();
            }, 15000);
          });
        } finally {
          stream.getTracks().forEach((t) => t.stop());
        }
        const rec = mic.current!;
        mic.current = null;
        set("Listening…");
        const data = await post(
          task + "?lang=" + lang,
          new Blob(clips, { type: rec.mimeType }),
        );
        if (task === "draft") write(data.text);
        else {
          const q = data.transcript;
          hear(q);
          show("");
          play("");
          reply(
            /discount|saving|deduct/i.test(q)
              ? discount
              : /difference|mismatch|wrong|check|error/i.test(q)
                ? summary
                : /total|pay|due|amount/i.test(q)
                  ? total
                  : "Ask about the total, discount or difference.",
          );
        }
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      mic.current = null;
      set("");
    }
  }
  return (
    <section className="voice">
      <h3>Ask about this bill</h3>
      <fieldset disabled={!!busy}>
        <select
          aria-label="Explanation language"
          value={lang}
          onChange={(e) => {
            language(e.target.value);
            show("");
            play("");
          }}
        >
          <option value="en-IN">English</option>
          <option value="hi-IN">हिन्दी</option>
          <option value="te-IN">తెలుగు</option>
        </select>
        <div className="tools">
          <button onClick={() => run("ask")}>
            <Mic size={17} />
            Ask
          </button>
          {lang !== "en-IN" && (
            <button onClick={() => run("translate")}>Translate</button>
          )}
          <button onClick={() => run("listen")}>
            <Volume2 size={17} />
            Listen
          </button>
        </div>
        {heard && (
          <>
            <p>Heard “{heard}”</p>
            <p>{answer}</p>
            <button
              onClick={() => {
                hear("");
                show("");
                play("");
                reply(summary);
              }}
            >
              Back to summary
            </button>
          </>
        )}
        {translation && lang !== "en-IN" && <p lang={lang}>{translation}</p>}
        {audio && <audio src={audio} autoPlay controls />}
        <details>
          <summary>Message for the shopkeeper</summary>
          <p>
            Speak your concern, then edit the draft. Nothing is sent to the
            shopkeeper.
          </p>
          <button onClick={() => run("draft")}>
            <Mic size={17} />
            {draft ? "Replace draft by voice" : "Dictate message"}
          </button>
          <textarea
            aria-label="Shopkeeper message"
            value={draft}
            onChange={(e) => write(e.target.value)}
          />
        </details>
      </fieldset>
      {busy &&
        (mic.current ? (
          <button className="primary" onClick={() => mic.current?.stop()}>
            {busy}
          </button>
        ) : (
          <p role="status">{busy}</p>
        ))}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
function numberField(
  label: string,
  value: number | null,
  update: (n: number | null) => void,
) {
  return (
    <label>
      {label}
      <input
        type="number"
        min="0"
        step="any"
        inputMode="decimal"
        placeholder="—"
        value={value ?? ""}
        onChange={(e) =>
          update(e.target.value === "" ? null : Number(e.target.value))
        }
      />
    </label>
  );
}
export function Auditor() {
  const [bill, change] = useState<Bill>(),
    [photo, preview] = useState(""),
    [busy, set] = useState(false),
    [error, fail] = useState(""),
    [confirmed, confirm] = useState(false),
    [result, finish] = useState<ReturnType<typeof audit>>(),
    [currency, choose] = useState("₹");
  const file = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );
  function edit(p: Partial<Bill>) {
    change({ ...bill!, ...p });
    confirm(false);
    fail("");
  }
  function row(i: number, p: Partial<Row>) {
    edit({ rows: bill!.rows.map((r, j) => (i === j ? { ...r, ...p } : r)) });
  }
  async function upload(f?: Blob) {
    set(true);
    fail("");
    try {
      if (!f) {
        const r = await fetch("/sample.png");
        if (!r.ok) throw Error("Example unavailable.");
        f = await r.blob();
      }
      if (f.size > 4194304 || !["image/jpeg", "image/png"].includes(f.type))
        throw Error("Choose a JPG or PNG up to 4 MB.");
      preview(URL.createObjectURL(f));
      const data: Bill = await post("bill", f);
      choose(data.source.includes("$") ? "$" : "₹");
      change(data);
      window.scrollTo(0, 0);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      set(false);
    }
  }
  function check() {
    try {
      if (!confirmed) throw Error("Confirm the charges first.");
      finish(audit(bill!));
      fail("");
      window.scrollTo(0, 0);
    } catch (e) {
      fail((e as Error).message);
    }
  }
  const money = (n: number) =>
    currency + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const total = result
    ? "Listed charges less discount come to " +
      money(result.due) +
      ". The bill shows " +
      money(result.due + result.difference) +
      "."
    : "";
  const summary = result
    ? total +
      (result.difference
        ? " Check the " + money(Math.abs(result.difference)) + " difference."
        : result.flag
          ? " Check the highlighted calculations."
          : " The totals match.")
    : "";
  return (
    <div className="auditor">
      <header>
        <div>
          <ReceiptText size={27} />
          Asli<span>Price</span>
        </div>
        <a href="?offers">Compare offers</a>
      </header>
      <main>
        {!bill ? (
          <section className="intro">
            <h1>
              Does your bill
              <br />
              add up?
            </h1>
            <p>
              Check quantities, prices and discounts on a shop receipt or
              handwritten bill.
            </p>
            <input
              ref={file}
              hidden
              type="file"
              accept="image/jpeg,image/png"
              aria-label="Bill photo"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
                e.target.value = "";
              }}
            />
            <button
              disabled={busy}
              className="primary"
              onClick={() => file.current?.click()}
            >
              {busy ? (
                <>
                  <LoaderCircle className="spin" />
                  Reading your bill…
                </>
              ) : (
                <>
                  <ImagePlus />
                  Upload a bill
                </>
              )}
            </button>
            <small>One JPG or PNG · Up to 4 MB</small>
            <button disabled={busy} className="sample" onClick={() => upload()}>
              Try a synthetic grocery bill <ArrowRight size={16} />
            </button>
            <p className="privacy">
              Cover personal details first. Sarvam processes your photo and any
              voice clips. Review the figures before relying on the result.
            </p>
          </section>
        ) : (
          <>
            <h1>
              {!result
                ? "Verify charges"
                : result.flag
                  ? "Check the difference"
                  : "The totals match"}
            </h1>
            {result && (
              <>
                <p className={result.flag ? "attention" : "summary"}>
                  {summary}
                </p>
                {result.lines.map((r, i) => (
                  <div
                    key={i}
                    className={r.difference ? "attention item" : "item"}
                  >
                    <strong>
                      {r.label} · {money(Math.round(r.amount! * 100))}
                    </strong>
                    <p>
                      {r.expected === null
                        ? "Quantity × rate unchecked"
                        : r.qty +
                          " × " +
                          currency +
                          r.rate +
                          " = " +
                          money(r.expected)}
                    </p>
                    {r.evidence && <small>Read from bill · {r.evidence}</small>}
                  </div>
                ))}
                <p>
                  Charges {money(result.sum)} − discount{" "}
                  {money(result.discount)} ={" "}
                  <strong>{money(result.due)}</strong>
                </p>
                {result.expectedDiscount !== null && (
                  <p
                    className={
                      result.expectedDiscount !== result.discount
                        ? "attention"
                        : ""
                    }
                  >
                    {bill.percent}% of charges ={" "}
                    {money(result.expectedDiscount)}
                  </p>
                )}
                <small>{bill.footer}</small>
                <p>
                  Check for rounding, missed items or included tax before asking
                  the shop.
                </p>
                <button
                  className="sample"
                  onClick={() => {
                    finish(undefined);
                    confirm(false);
                  }}
                >
                  Edit charges
                </button>
                <Voice
                  summary={summary}
                  discount={
                    "The discount used is " + money(result.discount) + "."
                  }
                  total={total}
                />
              </>
            )}
            <details open={!result && bill.route !== "Check each charge"}>
              <summary>Original photo &amp; extracted text</summary>
              <a href={photo} target="_blank" rel="noreferrer">
                <img src={photo} alt="Original bill. Tap to enlarge." />
              </a>
              <pre>{bill.source}</pre>
            </details>
            {!result && (
              <>
                <h3>{bill.route}</h3>
                <p>
                  Match every row to the photo. Leave absent quantities and
                  rates blank. Exclude crossed-out charges.
                </p>
                {bill.warning && <p className="attention">{bill.warning}</p>}
                {bill.second && <p>Second reading · {bill.second}</p>}
                {bill.rows.map((r, i) => (
                  <section
                    key={i}
                    className={
                      "item " +
                      (r.status !== "clear" && !r.exclude && !r.checked
                        ? "attention"
                        : "")
                    }
                  >
                    <input
                      aria-label={"Item " + (i + 1)}
                      className="name"
                      value={r.label}
                      onChange={(e) => row(i, { label: e.target.value })}
                    />
                    <small>{r.evidence || "Check against the photo"}</small>
                    {!r.exclude && (
                      <div className="nums">
                        {(["qty", "rate", "amount"] as const).map((k, j) => (
                          <div key={k}>
                            {numberField(
                              ["Qty", "Rate", "Charge"][j],
                              r[k],
                              (v) => row(i, { [k]: v, checked: false }),
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="tools">
                      {r.status !== "clear" && !r.exclude && (
                        <label>
                          <input
                            type="checkbox"
                            checked={!!r.checked}
                            onChange={(e) =>
                              row(i, { checked: e.target.checked })
                            }
                          />
                          {r.status === "crossed"
                            ? "Keep crossed row"
                            : "Verified row"}
                        </label>
                      )}
                      <button
                        onClick={() =>
                          row(i, { exclude: !r.exclude, checked: false })
                        }
                      >
                        {r.exclude ? "Restore" : "Exclude"}
                      </button>
                    </div>
                  </section>
                ))}
                <button
                  className="sample"
                  onClick={() =>
                    edit({
                      rows: [
                        ...bill.rows,
                        {
                          label: "New charge",
                          qty: null,
                          rate: null,
                          amount: null,
                          status: "clear",
                          evidence: "",
                        },
                      ],
                    })
                  }
                >
                  + Add charge or tax
                </button>
                <label>
                  Currency{" "}
                  <select
                    value={currency}
                    onChange={(e) => {
                      choose(e.target.value);
                      confirm(false);
                    }}
                  >
                    <option>₹</option>
                    <option>$</option>
                  </select>
                </label>
                <p>Use a bill-wide discount only. Leave both blank if none.</p>
                <small>{bill.footer}</small>
                <div className="nums">
                  {numberField("Discount " + currency, bill.discount, (v) =>
                    edit({ discount: v }),
                  )}
                  {numberField("Discount %", bill.percent, (v) =>
                    edit({ percent: v }),
                  )}
                  {numberField("Bill total", bill.total, (v) =>
                    edit({ total: v }),
                  )}
                </div>
                <label className="confirm">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => {
                      fail("");
                      confirm(e.target.checked);
                    }}
                  />{" "}
                  I checked all charges, exclusions, discounts and the total
                  against the photo.
                </label>
                <button className="primary" onClick={check}>
                  Check the maths <ArrowRight size={18} />
                </button>
              </>
            )}
          </>
        )}
        {error && (
          <p className="attention" role="alert">
            {error}
          </p>
        )}
        {bill && (
          <a className="restart" href="/">
            Check another bill
          </a>
        )}
      </main>
    </div>
  );
}
