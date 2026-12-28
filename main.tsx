import { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BadgePercent,
  ImagePlus,
  Mic,
  Square,
  ArrowRight,
  LoaderCircle,
  X,
  ScanLine,
  RotateCcw,
} from "lucide-react";
import { calculate, rupees, valid, type Offer } from "./money";
import "./style.css";
import { Auditor } from "./Auditor";
import { Shop } from "./Shop";

async function request(route: string, body: Blob) {
  const r = await fetch("/api/" + route, {
    method: "POST",
    headers: { "x-asliprice": "1" },
    body,
    signal: AbortSignal.timeout(90000),
  }).catch(() => {
    throw Error(
      "Connection lost or request timed out. Check your connection and retry.",
    );
  });
  if (r.status === 429) throw Error("Request limit reached. Try again later.");
  if (!r.ok || !r.headers.get("content-type")?.includes("application/json"))
    throw Error(
      route.startsWith("voice")
        ? "Could not read the amount. Try again or type it."
        : "Could not read both offers. Check the images and retry.",
    );
  return r.json();
}
function Upload({
  file,
  set,
  i,
}: {
  file?: File;
  set: (f?: File) => void;
  i: number;
}) {
  const [url, preview] = useState("");
  useEffect(() => {
    if (!file) return;
    const src = URL.createObjectURL(file);
    preview(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return (
    <section className={"upload u" + i}>
      <h3>
        <b>{"AB"[i]}</b> Offer {"AB"[i]}{" "}
        {file && (
          <button aria-label="Remove" onClick={() => set()}>
            <X size={18} />
          </button>
        )}
      </h3>
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          set(e.dataTransfer.files[0]);
        }}
      >
        <input
          type="file"
          accept="image/jpeg,image/png"
          aria-label={"Offer " + "AB"[i]}
          onChange={(e) => {
            set(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {file ? (
          <>
            <img src={url} alt={file.name} />
            <small>Tap to replace</small>
          </>
        ) : (
          <>
            <span className="icon">
              <ImagePlus size={25} />
            </span>
            <strong>Upload screenshot</strong>
            <small>or drag and drop here</small>
          </>
        )}
      </label>
    </section>
  );
}
type Review = Offer & { eligible: string };
function evaluate(amount: number, o: Review) {
  return calculate(
    amount,
    o,
    o.eligible === "yes" ? true : o.eligible === "no" ? false : null,
  );
}
function Terms({
  o,
  edit,
  i,
}: {
  o: Review;
  edit: (p: Partial<Review>) => void;
  i: number;
}) {
  const field = (key: "value" | "fee" | "cap" | "minimum", label: string) => (
    <label>
      {label}
      <input
        type="number"
        min="0"
        step="0.01"
        value={o[key] ?? ""}
        placeholder={
          key === "cap" && o.uncapped
            ? "No cap"
            : key === "value" && o.cashback
              ? "Variable"
              : key === "cap" && o.kind === "flat"
                ? "Optional"
                : "Required"
        }
        onChange={(e) =>
          edit({
            [key]: e.target.value === "" ? null : Number(e.target.value),
            ...(key === "cap" && { uncapped: false }),
          })
        }
      />
    </label>
  );
  return (
    <section className={"terms u" + i}>
      <h3>
        <b>{"AB"[i]}</b> Offer {"AB"[i]}
      </h3>
      <details open>
        <summary>Original terms</summary>
        <p>{o.source}</p>
      </details>
      <label className="benefit">
        How do you get the benefit?
        <select
          value={o.cashback ? "later" : "now"}
          onChange={(e) =>
            edit({
              cashback: e.target.value === "later",
              value: null,
              uncapped: false,
            })
          }
        >
          <option value="now">Instant discount</option>
          <option value="later">Cashback</option>
        </select>
      </label>
      {o.cashback && (
        <p className="notice">
          {o.rewardQuestion && (
            <>Reward amount unverified. {o.rewardQuestion} </>
          )}
          Pay the full amount now. Leave the reward blank if it varies. Check
          claim steps and expiry.
        </p>
      )}
      <div className="fields">
        <label>
          Benefit type
          <select
            value={o.kind}
            onChange={(e) =>
              edit({
                kind: e.target.value as Offer["kind"],
                value: null,
                uncapped: false,
              })
            }
          >
            <option value="percent">Percent</option>
            <option value="flat">Flat</option>
          </select>
        </label>
        {field(
          "value",
          (o.cashback ? "Reward " : "Discount ") +
            (o.kind === "flat" ? "₹" : "%"),
        )}
        {field("cap", "Cap ₹")}
        {field("fee", "Extra fee ₹")}
        {field("minimum", "Min. spend ₹")}
        <label>
          Spend rule
          <select
            value={+o.exclusive}
            onChange={(e) => edit({ exclusive: e.target.value === "1" })}
          >
            <option value="0">At least</option>
            <option value="1">More than</option>
          </select>
        </label>
      </div>
      {o.kind === "percent" &&
        o.cap === null &&
        !(o.cashback && o.value === null) && (
          <label className="check">
            <input
              type="checkbox"
              checked={!!o.uncapped}
              onChange={(e) => edit({ uncapped: e.target.checked })}
            />
            I verified there is no cap
          </label>
        )}
      {(o.minimum === null || o.fee === null) && (
        <p className="notice">
          Check the missing fee or minimum. Enter 0 only if none applies.
        </p>
      )}
      {o.question && (
        <p className="warn">
          {o.question} Start over with a clearer image of one offer before using
          it.
        </p>
      )}
      {o.eligibility && o.eligibility !== o.source && (
        <p style={{ whiteSpace: "pre-line" }}>
          <strong>Check eligibility</strong>
          <br />
          {o.eligibility}
        </p>
      )}
      <label>
        Do you meet the other conditions?
        <select
          value={o.eligible}
          onChange={(e) => edit({ eligible: e.target.value })}
        >
          <option value="">Choose eligibility</option>
          <option value="yes">Yes / no restrictions</option>
          <option value="no">No</option>
          <option value="unknown">Unsure — check terms</option>
        </select>
      </label>
    </section>
  );
}
function Results({ offers, amount }: { offers: Review[]; amount: number }) {
  const rows = offers.map((o) => evaluate(amount, o));
  const [a, b] = rows.map((r) => r?.saved ?? -Infinity);
  const best = Math.max(a, b, 0);
  return (
    <>
      <div className="winner" role="status">
        <small>AT CHECKOUT · {rupees(Math.round(amount * 100))}</small>
        <h2>
          {!best
            ? rows.every((r) => !r)
              ? "Neither offer applies"
              : "No instant savings"
            : a === b
              ? "Both offers save the same"
              : "Offer " + (a > b ? "A" : "B") + " wins"}
        </h2>
        <strong>
          {best > 0
            ? "You save " + rupees(best)
            : "Pay " + rupees(Math.round(amount * 100)) + " without an offer"}
        </strong>
        {offers.some((o) => o.cashback) && (
          <p>Ranked by checkout cost. Cashback is shown separately.</p>
        )}
        {best > 0 && a !== b && rows.every(Boolean) && (
          <p>{rupees(Math.abs(a - b))} better than the other offer</p>
        )}
      </div>
      <div className="grid">
        {rows.map((r, i) => (
          <section key={i} className={"terms u" + i}>
            <h3>
              <b>{"AB"[i]}</b> Offer {"AB"[i]}
            </h3>
            {r ? (
              <>
                {[
                  ["Instant discount", r.discount],
                  ["Extra fee", r.fee],
                  ["Net savings", r.saved],
                  ["You pay today", r.total],
                ].map(([k, v]) => (
                  <div className="line" key={k}>
                    {k}
                    <strong>{rupees(Number(v))}</strong>
                  </div>
                ))}
                {offers[i].cashback && (
                  <p className="notice">
                    Potential cashback ·{" "}
                    {r.cashback === null ? "Amount varies" : rupees(r.cashback)}
                    <br />
                    Subject to reward conditions.
                  </p>
                )}
              </>
            ) : (
              <p>
                {offers[i].eligible === "no"
                  ? "Not eligible"
                  : "Below minimum spend"}
              </p>
            )}
            <details open>
              <summary>Original terms</summary>
              <p>{offers[i].source}</p>
            </details>
          </section>
        ))}
      </div>
    </>
  );
}
function App() {
  const [files, setFiles] = useState<(File | undefined)[]>([
    undefined,
    undefined,
  ]);
  const [amount, setAmount] = useState(""),
    [lang, setLang] = useState("en-IN"),
    [heard, setHeard] = useState("");
  const [offers, setOffers] = useState<Review[]>([]),
    [done, finish] = useState(false);
  const [busy, working] = useState(""),
    [error, fail] = useState(""),
    [confirmed, confirm] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  function changeAmount(value: string) {
    setAmount(value);
    confirm(false);
    setOffers((previous) => previous.map((o) => ({ ...o, eligible: "" })));
    fail("");
  }
  async function examples() {
    fail("");
    working("Loading examples…");
    try {
      const pair = await Promise.all(
        ["A", "B"].map(async (id) => {
          const r = await fetch("/example-" + id + ".png", {
            signal: AbortSignal.timeout(10000),
          });
          if (!r.ok) throw Error();
          return new File([await r.blob()], "Example offer " + id + ".png", {
            type: "image/png",
          });
        }),
      );
      setFiles(pair);
      setHeard("");
      changeAmount("1000");
    } catch {
      fail("Could not load examples. Retry or upload your own screenshots.");
    } finally {
      working("");
    }
  }
  const price = Number(amount.replaceAll(",", "").trim());
  async function speak() {
    if (recorder.current) {
      if (recorder.current.state === "recording") recorder.current.stop();
      return;
    }
    fail("");
    setHeard("");
    working("Opening microphone…");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      recorder.current = rec;
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        stream?.getTracks().forEach((t) => t.stop());
        recorder.current = null;
        working("Listening to your amount…");
        try {
          const data = await request(
            "voice?lang=" + lang,
            new Blob(chunks, { type: rec.mimeType }),
          );
          setHeard(data.transcript);
          changeAmount(data.amount ? String(data.amount) : "");
          if (!data.amount) fail("Please type a single purchase amount.");
        } catch (e) {
          fail((e as Error).message);
        } finally {
          working("");
        }
      };
      rec.start();
      changeAmount("");
      working("Tap to stop");
      setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 10000);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      recorder.current = null;
      working("");
      fail("Microphone unavailable. Allow access or type your amount.");
    }
  }
  async function submit() {
    fail("");
    if (
      !/^(?:\d+|\d{1,3}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)(\.\d{1,2})?$/.test(
        amount.trim(),
      ) ||
      !valid(price) ||
      price <= 0
    )
      return fail("Enter a positive purchase amount in rupees.");
    if (!offers.length) {
      if (!files.every(Boolean)) return fail("Add both offer screenshots.");
      working("Reading both offers…");
      try {
        const data = await Promise.all(files.map((f) => request("offer", f!)));
        setOffers(data.map((o) => ({ ...o, eligible: "" })));
      } catch (e) {
        fail((e as Error).message);
      } finally {
        working("");
      }
    } else {
      if (!confirmed || offers.some((o) => !["yes", "no"].includes(o.eligible)))
        return fail(
          "Choose eligibility for both offers and confirm the terms.",
        );
      try {
        offers.forEach((o) => evaluate(price, o));
        finish(true);
      } catch (e) {
        return fail((e as Error).message);
      }
    }
    window.scrollTo(0, 0);
  }
  return (
    <>
      <header>
        <a className="shop-link" aria-label="Shop home" href="/">
          <div>
            <BadgePercent size={30} />
            Asli<span>Price</span>
          </div>
        </a>
        <a href="?audit">Check a bill</a>
      </header>
      <main>
        <h1>
          {done ? (
            "Your comparison"
          ) : offers.length ? (
            "Check the terms"
          ) : (
            <>
              Which offer <em>saves more?</em>
            </>
          )}
        </h1>
        {!done && (
          <p className="sub">
            {offers.length
              ? "Check the extracted details against each screenshot."
              : "Compare two screenshots to see what you’ll actually pay."}
          </p>
        )}
        <article>
          {done ? (
            <>
              <Results offers={offers} amount={price} />
              <button className="primary" onClick={() => finish(false)}>
                Edit comparison
              </button>
            </>
          ) : (
            <>
              {recorder.current && (
                <button className="examples" onClick={speak}>
                  <Square size={15} /> Stop recording
                </button>
              )}
              <fieldset disabled={!!busy}>
                <label htmlFor="amount">Purchase amount</label>
                <div className="amount">
                  <span>₹</span>
                  <input
                    id="amount"
                    inputMode="decimal"
                    placeholder="Enter amount"
                    value={amount}
                    onChange={(e) => {
                      setHeard("");
                      changeAmount(e.target.value);
                    }}
                  />
                  <select
                    aria-label="Voice language"
                    value={lang}
                    onChange={(e) => setLang(e.target.value)}
                  >
                    <option value="en-IN">English</option>
                    <option value="hi-IN">हिन्दी</option>
                    <option value="te-IN">తెలుగు</option>
                  </select>
                  <button aria-label="Speak amount" onClick={speak}>
                    <Mic size={19} />
                  </button>
                </div>
                {heard && (
                  <small>Heard “{heard}” · Check the amount above.</small>
                )}
                <div className="grid">
                  {files.map((file, i) =>
                    offers.length ? (
                      <Terms
                        key={i}
                        o={offers[i]}
                        i={i}
                        edit={(patch) => {
                          fail("");
                          confirm(false);
                          setOffers(
                            offers.map((o, j) =>
                              j === i ? { ...o, ...patch } : o,
                            ),
                          );
                        }}
                      />
                    ) : (
                      <Upload
                        key={i}
                        file={file}
                        i={i}
                        set={(f) => {
                          if (busy) return;
                          fail("");
                          if (
                            f &&
                            (!["image/png", "image/jpeg"].includes(f.type) ||
                              f.size > 4194304)
                          )
                            return fail("Choose a PNG or JPG under 4 MB.");
                          setFiles(files.map((x, j) => (j === i ? f : x)));
                        }}
                      />
                    ),
                  )}
                </div>
                {offers.length ? (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => confirm(e.target.checked)}
                    />
                    I verified the amounts, dates and conditions for each
                    eligible offer.
                  </label>
                ) : (
                  <>
                    <small className="hint">JPG or PNG · Up to 4 MB each</small>
                    {!files.some(Boolean) && (
                      <button className="examples" onClick={examples}>
                        Try two example offers · ₹1,000
                      </button>
                    )}
                  </>
                )}
              </fieldset>
              {error && (
                <p className="warn" role="alert">
                  {error}
                </p>
              )}
              <button
                className="primary"
                aria-live="polite"
                disabled={!!busy && !recorder.current}
                onClick={recorder.current ? speak : submit}
              >
                {busy ? (
                  <>
                    {recorder.current ? (
                      <Square size={17} />
                    ) : (
                      <LoaderCircle className="spin" />
                    )}
                    {busy}
                  </>
                ) : (
                  <>
                    {!offers.length && <ScanLine size={21} />}
                    {offers.length ? "Compare offers" : "Read offers"}
                    <ArrowRight size={19} />
                  </>
                )}
              </button>
            </>
          )}
        </article>
        {offers.length ? (
          <button className="reset" onClick={() => location.reload()}>
            <RotateCcw size={15} /> Start over
          </button>
        ) : (
          <footer>
            Screenshots and voice clips are processed by Sarvam AI. Crop out
            personal details.
          </footer>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  location.search === "?offers" ? (
    <App />
  ) : location.search === "?audit" ? (
    <Auditor />
  ) : (
    <Shop />
  ),
);
