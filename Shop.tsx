import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Video,
  Mic,
  ShoppingBag,
  Camera,
  Upload,
  ChevronRight,
  ArrowLeft,
  Check,
  Store,
} from "lucide-react";
import { post, prepare } from "./Auditor";
import { audit, rowHint, type Bill, type Row } from "./audit";
import {
  draft,
  approve,
  sameBill,
  matchesInvoice,
  ledger,
  unpaid,
  supplierDues,
  matchingFigures,
  answer,
  totals,
  inventory,
  rupees,
  csv,
  today,
  type Entry,
  type Draft,
} from "./ledger";
import { sample, capture, type Frame } from "./scan";
import "./shop.css";

type Page = "home" | "scan" | "frames" | "review" | "book" | "items" | "ask";
type Job = { blob: Blob; url: string; data?: Draft };
export function Shop() {
  const [lang, L] = useState(() => {
    try {
      return localStorage.shopLang || "en-IN";
    } catch {
      return "en-IN";
    }
  });
  const tr = (en: string, te: string, hi: string) =>
    lang === "te-IN" ? te : lang === "hi-IN" ? hi : en;
  const [page, P] = useState<Page>("home"),
    [records, R] = useState<Entry[]>([]),
    [error, E] = useState(""),
    [busy, B] = useState(""),
    [frames, F] = useState<Frame[]>([]),
    [jobs, J] = useState<Job[]>([]),
    [all, A] = useState(false),
    [spoken, S] = useState<{
      q: string;
      text: string;
      translation?: string;
      audio?: string;
    }>(),
    [recording, M] = useState(false),
    [ready, readySet] = useState(false);
  const [day, D] = useState(today);
  const video = useRef<HTMLVideoElement>(null),
    mic = useRef<MediaRecorder | null>(null),
    url = useRef("");
  const scan = tr("Scan bills", "బిల్లులు స్కాన్", "बिल स्कैन करें"),
    book = tr("Khata", "ఖాతా", "खाता"),
    items = tr("Inventory", "కొనుగోళ్లు", "खरीद सूची"),
    ask = tr("Ask by voice", "మాట్లాడి అడగండి", "बोलकर पूछें"),
    due = tr("Outstanding", "ఇవ్వాల్సినవి", "बकाया"),
    paid = tr("Paid", "చెల్లించాం", "चुकाया"),
    purchases = tr("Today's purchases", "నేటి కొనుగోళ్లు", "आज की खरीद"),
    home = tr("Home", "హోమ్", "होम");
  const storage = tr(
    "Can't access this device's khata. Check storage.",
    "ఈ పరికరంలో ఖాతా తెరవలేము.",
    "खाता नहीं खुला। स्टोरेज जाँचें।",
  );
  const failure = tr(
    "Could not read this bill. Retry or skip it.",
    "బిల్లు చదవలేదు. మళ్ళీ ప్రయత్నించండి.",
    "बिल नहीं पढ़ा गया। फिर कोशिश करें।",
  );
  const skip = tr("Skip bill", "వదిలేయండి", "बिल छोड़ें");
  const locked = !!busy || recording;
  const job = jobs[0],
    data = job?.data;
  const selected = frames.filter((f) => f.selected);
  useEffect(() => {
    const reload = () => {
      D(today());
      ledger()
        .then((rows) => {
          R(rows);
          readySet(true);
        })
        .catch(() => E(storage));
    };
    reload();
    window.addEventListener("focus", reload);
    const timer = setInterval(() => D(today()), 30000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", reload);
      URL.revokeObjectURL(url.current);
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang.slice(0, 2);
    try {
      localStorage.shopLang = lang;
    } catch {}
  }, [lang]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    if (jobs.length || busy) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [jobs, busy]);
  function go(next: Page) {
    P(next);
    E("");
    S(undefined);
    window.scrollTo(0, 0);
  }
  function leave() {
    if (
      jobs.length &&
      !confirm(
        tr(
          "Discard unsaved bills?",
          "సేవ్ చేయని బిల్లులు వదిలేయాలా?",
          "बिना सहेजे बिल हटाएं?",
        ),
      )
    )
      return;
    jobs.forEach((j) => URL.revokeObjectURL(j.url));
    J([]);
    F([]);
    URL.revokeObjectURL(url.current);
    go("home");
  }
  async function read(queue: Job[]) {
    J(queue);
    go("review");
    if (!queue.length) {
      go("book");
      return;
    }
    B(tr("Reading bill…", "బిల్లు చదువుతున్నాం…", "बिल पढ़ रहे हैं…"));
    try {
      const bill: Bill = await post("bill", queue[0].blob);
      J([{ ...queue[0], data: draft(bill) }, ...queue.slice(1)]);
    } catch {
      E(failure);
    } finally {
      B("");
    }
  }
  function next() {
    URL.revokeObjectURL(job.url);
    return read(jobs.slice(1));
  }
  async function turn() {
    if (
      job.data &&
      !confirm(
        tr(
          "Rotate and read again? Unsaved edits will be lost.",
          "మళ్లీ చదవాలా? మార్పులు పోతాయి.",
          "फिर पढ़ें? बदलाव हट जाएँगे।",
        ),
      )
    )
      return;
    B("…");
    try {
      const bitmap = await createImageBitmap(job.blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.height;
      canvas.height = bitmap.width;
      const ctx = canvas.getContext("2d")!;
      ctx.translate(canvas.width, 0);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      const blob = await new Promise<Blob | null>((ok) =>
        canvas.toBlob(ok, "image/jpeg", 0.92),
      );
      if (!blob || blob.size > 4194304) throw Error();
      const rotated = { blob, url: URL.createObjectURL(blob) };
      URL.revokeObjectURL(job.url);
      await read([rotated, ...jobs.slice(1)]);
    } catch {
      E(failure);
    } finally {
      B("");
    }
  }
  async function file(files: File[]) {
    const f = files[0];
    E("");
    B(tr("Finding bills…", "బిల్లులు వెతుకుతున్నాం…", "बिल खोज रहे हैं…"));
    try {
      if (f.type.startsWith("image/")) {
        if (files.length > 10) {
          E(
            tr(
              "Choose up to 10 photos.",
              "10 ఫోటోల వరకు ఎంచుకోండి.",
              "10 तक फ़ोटो चुनें।",
            ),
          );
          return;
        }
        const blobs: Blob[] = [];
        for (const image of files) blobs.push(await prepare(image));
        await read(
          blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) })),
        );
        return;
      }
      if (f.size > 200 * 1024 * 1024) throw Error();
      URL.revokeObjectURL(url.current);
      url.current = URL.createObjectURL(f);
      const found = await sample(video.current!, url.current);
      F(found);
      A(!found.some((f) => f.selected));
      go("frames");
    } catch {
      E(
        tr(
          "Use a playable video up to 60 seconds, 200 MB or a clear bill photo.",
          "60 సెకన్ల లోపు వీడియో లేదా స్పష్టమైన ఫోటో ఎంచుకోండి.",
          "60 सेकंड तक का वीडियो या साफ़ फ़ोटो चुनें।",
        ),
      );
    } finally {
      B("");
    }
  }
  async function extract() {
    E("");
    B(tr("Preparing…", "సిద్ధం చేస్తున్నాం…", "तैयारी…"));
    try {
      const blobs: Blob[] = [];
      for (const frame of selected)
        blobs.push(await capture(video.current!, frame.time));
      F([]);
      URL.revokeObjectURL(url.current);
      video.current!.removeAttribute("src");
      video.current!.load();
      await read(
        blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) })),
      );
    } catch {
      E(failure);
    } finally {
      B("");
    }
  }
  async function save() {
    if (!data || locked) return;
    E("");
    B(tr("Saving…", "సేవ్ చేస్తున్నాం…", "सहेज रहे हैं…"));
    try {
      R(await ledger("add", approve(data)));
      await next();
    } catch (e) {
      E(
        e instanceof DOMException && e.name === "ConstraintError"
          ? tr(
              "Already saved. Skip this bill.",
              "ఇది ఇప్పటికే ఖాతాలో ఉంది.",
              "बिल पहले से दर्ज है।",
            )
          : storage,
      );
    } finally {
      B("");
    }
  }
  async function change(entry: Entry, action: "settle" | "remove") {
    if (
      !confirm(
        (action === "settle"
          ? tr("Mark fully paid?", "పూర్తిగా చెల్లించారా?", "पूरा भुगतान हुआ?")
          : tr(
              "Remove bill and purchases?",
              "బిల్లును తొలగించాలా?",
              "बिल और खरीद हटाएँ?",
            )) +
          " " +
          entry.supplier +
          " " +
          rupees(action === "settle" ? unpaid(entry) : entry.paise),
      )
    )
      return;
    try {
      R(await ledger(action, entry));
    } catch {
      E(storage);
    }
  }
  async function speak() {
    E("");
    S(undefined);
    B("…");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream),
        clips: Blob[] = [];
      mic.current = recorder;
      recorder.ondataavailable = (e) => clips.push(e.data);
      await new Promise<void>((ok, fail) => {
        recorder.onstop = () => ok();
        recorder.onerror = fail;
        recorder.start();
        M(true);
        B("");
        setTimeout(() => {
          if (recorder.state === "recording") recorder.stop();
        }, 12000);
      });
      M(false);
      stream.getTracks().forEach((t) => t.stop());
      B(tr("Listening…", "వింటున్నాం…", "सुन रहे हैं…"));
      const query = await post(
        "khata?lang=" + lang,
        new Blob(clips, { type: recorder.mimeType }),
      );
      const text = answer(await ledger(), query.intent, query.product),
        q = query.transcript;
      S({ q, text });
      const res = await post(
        "listen?lang=" + lang,
        new Blob([text], { type: "text/plain" }),
      );
      if (!matchingFigures(text, res.text)) {
        E(
          tr(
            "Check the figures in the original answer.",
            "అసలు సమాధానంలో సంఖ్యలు చూడండి.",
            "मूल जवाब के अंक जाँचें।",
          ),
        );
        return;
      }
      S({
        q,
        text,
        translation: res.text,
        audio: "data:audio/wav;base64," + res.audio,
      });
    } catch {
      E(
        tr(
          "Check microphone access and connection. Try again.",
          "మైక్, ఇంటర్నెట్ తనిఖీ చేయండి.",
          "माइक और इंटरनेट जाँचें।",
        ),
      );
    } finally {
      stream?.getTracks().forEach((t) => t.stop());
      M(false);
      B("");
    }
  }
  function picker(label: string, kind: string, record = false) {
    return (
      <label className={record ? "pick primary" : "pick"}>
        {record ? (
          <Video />
        ) : kind.startsWith("image") ? (
          <Camera />
        ) : (
          <Upload />
        )}
        {label}
        <input
          disabled={locked}
          type="file"
          accept={kind}
          multiple={kind === "image/*"}
          capture={record ? "environment" : undefined}
          onChange={(e) => {
            const f = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (f.length) file(f);
          }}
        />
      </label>
    );
  }
  const summary = totals(records, day);
  const balance = (
    <div className="balance">
      {[
        [purchases, rupees(summary.today)],
        [due, rupees(summary.due)],
      ].map(([k, v]) => (
        <div key={k}>
          {k}
          <strong>{ready ? v : "—"}</strong>
        </div>
      ))}
    </div>
  );
  const empty = tr(
    "No saved bills yet.",
    "ఇంకా బిల్లులు లేవు.",
    "अभी कोई बिल नहीं।",
  );
  const products = inventory(records);
  return (
    <div className="shop">
      <div className="shell">
        <div className="top">
          <button disabled={locked} onClick={leave} aria-label={home}>
            {page === "home" ? <Store /> : <ArrowLeft />} AsliPrice
          </button>
          <select
            aria-label="Language"
            value={lang}
            disabled={locked}
            onChange={(e) => L(e.target.value)}
          >
            <option value="en-IN">English</option>
            <option value="te-IN">తెలుగు</option>
            <option value="hi-IN">हिन्दी</option>
          </select>
        </div>
        <video ref={video} hidden muted playsInline preload="auto" />
        {page === "home" && (
          <>
            {balance}
            <button className="primary big" onClick={() => go("scan")}>
              <Video />
              {scan}
              <ChevronRight />
            </button>
            <button className="big" onClick={() => go("book")}>
              <BookOpen />
              {tr("View khata", "ఖాతా చూడండి", "खाता देखें")}
              <ChevronRight />
            </button>
            <button className="big" onClick={() => go("ask")}>
              <Mic />
              {ask}
              <ChevronRight />
            </button>
            <p>
              {tr(
                "Saved in this browser only. Export regularly.",
                "ఈ బ్రౌజర్‌లో మాత్రమే. క్రమం తప్పకుండా ఎగుమతి చేయండి.",
                "सिर्फ इस ब्राउज़र में सहेजा जाता है। नियमित निर्यात करें।",
              )}
            </p>
            <details>
              <summary>{tr("Other tools", "ఇతర సేవలు", "अन्य साधन")}</summary>
              <a href="?audit">{tr("Check a bill", "బిల్లు తనిఖీ", "बिल जाँचें")}</a>
              <a href="?offers">
                {tr("Compare offers", "ఆఫర్లు పోల్చండి", "ऑफ़र मिलाएँ")}
              </a>
            </details>
          </>
        )}
        {page === "scan" && (
          <>
            <h1>{scan}</h1>
            <p>
              {tr(
                "Fill the screen with one bill at a time. Hold still for two seconds each. Up to 1 minute.",
                "ఒక్కో బిల్లును రెండు సెకన్లు స్థిరంగా చూపండి. గరిష్ఠంగా ఒక నిమిషం.",
                "हर बिल को दो सेकंड स्थिर रखें। अधिकतम एक मिनट।",
              )}
            </p>
            {picker(
              tr("Record bills", "వీడియో తీయండి", "वीडियो बनाएँ"),
              "video/*",
              true,
            )}
            {picker(tr("Choose video", "వీడియో ఎంచుకోండి", "वीडियो चुनें"), "video/*")}
            {picker(
              tr(
                "Bill photos · up to 10",
                "బిల్లు ఫోటోలు · 10 వరకు",
                "बिल की फ़ोटो · 10 तक",
              ),
              "image/*",
            )}
            <p>
              {tr(
                "Only selected images are sent for reading. Cover personal details first.",
                "ఎంచుకున్న చిత్రాలే పంపబడతాయి. వ్యక్తిగత వివరాలు దాచండి.",
                "सिर्फ चुनी फ़ोटो भेजी जाती हैं। निजी विवरण ढकें।",
              )}
            </p>
          </>
        )}
        {page === "frames" && (
          <>
            <h1>{tr("Check the bills", "బిల్లులు చూడండి", "बिल देखें")}</h1>
            <p>
              {tr(
                "Select one clear view per bill, up to six.",
                "ఒక్కో బిల్లుకు ఒక చిత్రం. గరిష్ఠంగా ఆరు.",
                "हर बिल की एक साफ़ तस्वीर चुनें। अधिकतम छह।",
              )}
            </p>
            <div className="clips">
              {frames.map(
                (f, i) =>
                  (all || f.selected) && (
                    <button
                      disabled={locked}
                      key={i}
                      data-time={f.time}
                      aria-pressed={f.selected}
                      onClick={() =>
                        F(
                          frames.map((x) =>
                            x === f ? { ...x, selected: !x.selected } : x,
                          ),
                        )
                      }
                    >
                      <img src={f.thumb} alt={f.time.toFixed(1) + "s"} />
                      <span>
                        {f.selected ? "✓ " : ""}
                        {f.time.toFixed(1)}s{" "}
                        {f.quality < 6
                          ? tr("Blur", "మసక", "धुंधला")
                          : f.duplicate
                            ? tr("Similar", "ఒకేలా", "समान")
                            : ""}
                      </span>
                    </button>
                  ),
              )}
            </div>
            <button className="plain" onClick={() => A(!all)}>
              {all
                ? tr("Selected only", "ఎంచుకున్నవి", "चुने हुए")
                : tr("All frames", "అన్ని చిత్రాలు", "सभी तस्वीरें")}{" "}
              ({frames.length})
            </button>
            <button
              className="primary"
              disabled={locked || !selected.length || selected.length > 6}
              onClick={extract}
            >
              {tr("Read bills", "బిల్లులు చదవండి", "बिल पढ़ें")} ({selected.length})
            </button>
          </>
        )}
        {page === "review" && job && (
          <>
            <h1>
              {tr("Review bill", "బిల్లు చూడండి", "बिल जाँचें")}{" "}
              <small>
                {jobs.length} {tr("left", "మిగిలినవి", "बाकी")}
              </small>
            </h1>
            {data ? (
              <Review
                key={job.url}
                {...{ data, tr, job, paid, due, save, locked, records, turn }}
                update={(data) => {
                  E("");
                  J([{ ...job, data }, ...jobs.slice(1)]);
                }}
              />
            ) : (
              <img className="pending" src={job.url} alt="" />
            )}
            {!locked && !data && (
              <button onClick={() => read(jobs)}>
                {tr("Retry", "మళ్ళీ", "फिर कोशिश")}
              </button>
            )}
            {!locked && !data && (
              <button onClick={turn}>
                {tr("Rotate 90° and retry", "90° తిప్పి చదవండి", "90° घुमाकर पढ़ें")}
              </button>
            )}
            {!locked && (
              <button className="plain" onClick={next}>
                {skip}
              </button>
            )}
          </>
        )}

        {(page === "book" || page === "items") && (
          <>
            <div className="tabs">
              <button aria-pressed={page === "book"} onClick={() => go("book")}>
                <BookOpen />
                {book}
              </button>
              <button
                aria-pressed={page === "items"}
                onClick={() => go("items")}
              >
                <ShoppingBag />
                {items}
              </button>
            </div>
            {!records.length && <p>{empty}</p>}
            {page === "book" ? (
              <>
                {balance}
                {supplierDues(records).length > 0 && (
                  <details className="dues">
                    <summary>
                      {tr(
                        "Due by supplier",
                        "సరఫరాదారు బకాయిలు",
                        "सप्लायर का बकाया",
                      )}
                    </summary>
                    {supplierDues(records).map((g) => (
                      <p key={g.supplier}>
                        {g.supplier} · {rupees(g.paise)}
                      </p>
                    ))}
                  </details>
                )}
                {records.map((e) => (
                  <details key={e.id} className="entry">
                    <summary>
                      <b>
                        {e.supplier} <span>{rupees(e.paise)}</span>
                      </b>
                      <small>
                        {e.date} {e.invoice && "· " + e.invoice} ·{" "}
                        {e.paid ? paid : due + " " + rupees(unpaid(e))}
                      </small>
                    </summary>
                    {e.rows.map((r, i) => (
                      <p key={i}>
                        {r.label} · {r.qty ?? "—"} {r.unit} × {r.rate ?? "—"} →
                        ₹{r.amount}
                      </p>
                    ))}
                    {!!e.discount && <p>− {rupees(e.discount)}</p>}
                    {!e.paid && !!e.partPaise && (
                      <p>
                        {paid} {rupees(e.partPaise)}
                      </p>
                    )}
                    <details>
                      <summary>
                        {tr("Original text", "అసలు వివరాలు", "मूल पाठ")}
                      </summary>
                      <pre>{e.source}</pre>
                    </details>
                    {!e.paid && (
                      <button onClick={() => change(e, "settle")}>
                        {tr("Mark paid", "చెల్లించాం", "भुगतान दर्ज करें")}
                      </button>
                    )}
                    <button
                      className="plain"
                      onClick={() => change(e, "remove")}
                    >
                      {tr("Remove bill", "బిల్లు తొలగించండి", "बिल हटाएं")}
                    </button>
                  </details>
                ))}
              </>
            ) : (
              <>
                <p>
                  {tr(
                    "Purchased quantities only. Remaining stock is unknown. Missing quantities are skipped.",
                    "కొన్న పరిమాణాలు మాత్రమే. మిగిలిన నిల్వ కాదు. పరిమాణం లేనివి చూపబడవు.",
                    "सिर्फ खरीदी मात्रा। बचा स्टॉक अज्ञात है। बिना मात्रा वाली पंक्तियाँ शामिल नहीं हैं।",
                  )}
                </p>
                {products.map((item, i) => (
                  <details key={i} className="entry">
                    <summary>
                      <b>
                        {item.name}
                        <span>
                          {item.qty / 1000}{" "}
                          {item.unit || tr("unit ?", "యూనిట్ ?", "इकाई ?")}
                        </span>
                      </b>
                      <small>{item.history[0].entry.supplier}</small>
                    </summary>
                    {item.history.map(({ row, entry }, n) => (
                      <p key={n}>
                        {entry.date} · {entry.supplier} · {row.qty} {row.unit} ×{" "}
                        {row.rate === null ? "—" : "₹" + row.rate} → ₹
                        {row.amount}
                      </p>
                    ))}
                  </details>
                ))}
              </>
            )}
            <button className="primary" onClick={() => go("scan")}>
              <Video />
              {scan}
            </button>
            {!!records.length && (
              <button
                className="plain"
                onClick={() => {
                  const a = document.createElement("a");
                  a.download = "khata-" + day + ".csv";
                  a.href = URL.createObjectURL(
                    new Blob([csv(records)], {
                      type: "text/csv;charset=utf-8",
                    }),
                  );
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
                }}
              >
                {tr("Export khata", "ఖాతా ఎగుమతి", "खाता डाउनलोड")} · CSV
              </button>
            )}
          </>
        )}
        {page === "ask" && (
          <>
            <h1>{ask}</h1>
            <p>
              {tr(
                "How much did I buy today?",
                "ఈ రోజు ఎంత కొన్నాను?",
                "आज कितने की खरीद हुई?",
              )}
              <br />
              {tr("How much do I owe?", "ఇంకా ఎంత ఇవ్వాలి?", "कितना बकाया है?")}
              <br />
              {tr(
                "When did I last buy rice?",
                "చివరిసారి బియ్యం ఎప్పుడు కొన్నాను?",
                "आखिरी बार चावल कब खरीदा?",
              )}
            </p>
            <button
              className="primary"
              disabled={!!busy}
              onClick={() => (recording ? mic.current?.stop() : speak())}
            >
              <Mic />
              {recording ? tr("Stop", "ఆపండి", "रोकें") : ask}
            </button>
            {spoken && (
              <>
                <p>{spoken.q}</p>
                <h2>{spoken.translation || spoken.text}</h2>
                {spoken.translation && spoken.translation !== spoken.text && (
                  <p>{spoken.text}</p>
                )}
                {spoken.audio && <audio autoPlay controls src={spoken.audio} />}
              </>
            )}
            <p>
              {tr(
                "Your voice and answer are sent for speech processing.",
                "మీ ప్రశ్న, సమాధానం వాయిస్ సేవకు పంపుతాము.",
                "आवाज़ और जवाब वॉइस सेवा को भेजे जाते हैं।",
              )}
            </p>
          </>
        )}
        {busy && <p role="status">{busy}</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}

function Review({
  turn,
  data,
  update,
  tr,
  job,
  paid,
  due,
  save,
  locked,
  records,
}: {
  data: Draft;
  update: (d: Draft) => void;
  tr: (e: string, t: string, h: string) => string;
  job: Job;
  paid: string;
  due: string;
  save: () => void;
  locked: boolean;
  records: Entry[];
  turn: () => void;
}) {
  const b = data.bill;
  const patch = (d: Partial<Draft>) => update({ ...data, ...d });
  const edit = (p: Partial<Bill>) => patch({ bill: { ...b, ...p } });
  const row = (i: number, p: Partial<Row>) =>
    edit({
      rows: b.rows.map((r, n) =>
        n === i ? { ...r, checked: false, ...p } : r,
      ),
    });
  const num = (
    name: string,
    v: number | null,
    set: (v: number | null) => void,
  ) => (
    <label>
      {name}
      <input
        type="number"
        min="0"
        step="any"
        inputMode="decimal"
        value={v ?? ""}
        onChange={(e) =>
          set(e.target.value === "" ? null : Number(e.target.value))
        }
      />
    </label>
  );
  const field = (name: string, v: string, set: (s: string) => void) => (
    <label>
      {name}
      <input value={v} maxLength={100} onChange={(e) => set(e.target.value)} />
    </label>
  );
  const check = tr("Check", "తనిఖీ", "जाँचें");
  // Keep fields mounted while the user edits a mismatch digit by digit.
  const [initial] = useState(() =>
    b.rows.map((r) => r.status !== "clear" || !r.label.trim() || !!rowHint(r)),
  );
  const issues = b.rows.map((_, i) => initial[i] ?? true);
  function line(r: Row, i: number) {
    const hint = rowHint(r);
    return (
      <div className={hint ? "exception" : "product"} key={i} data-line={i}>
        <b>{r.evidence || r.label}</b>
        {hint && (
          <p>
            {check} · {tr(hint, "అసలు బిల్లుతో సరిపోల్చండి", "मूल बिल से मिलाएँ")}
          </p>
        )}
        {!r.exclude && (
          <>
            <div className="pair">
              {field(tr("Item", "వస్తువు", "वस्तु"), r.label, (label) =>
                row(i, { label }),
              )}
              {field(tr("Unit", "యూనిట్", "इकाई"), r.unit || "", (unit) =>
                row(i, { unit }),
              )}
            </div>
            <div className="three">
              {num(tr("Qty", "సంఖ్య", "मात्रा"), r.qty, (qty) => row(i, { qty }))}
              {num(tr("Rate", "ధర", "दर"), r.rate, (rate) => row(i, { rate }))}
              {num(tr("Amount", "మొత్తం", "रकम"), r.amount, (amount) =>
                row(i, { amount }),
              )}
            </div>
          </>
        )}
        <div className="pair">
          {!r.exclude && r.status !== "clear" && (
            <label className="tick">
              <input
                type="checkbox"
                checked={!!r.checked}
                onChange={(e) => row(i, { checked: e.target.checked })}
              />
              {tr("Verified", "సరిచూశాను", "जाँचा")}
            </label>
          )}
          <label className="tick">
            <input
              type="checkbox"
              checked={!!r.exclude}
              onChange={(e) => row(i, { exclude: e.target.checked })}
            />
            {tr("Exclude", "వదలండి", "हटाएँ")}
          </label>
        </div>
      </div>
    );
  }
  let result, entry: Entry | undefined;
  try {
    result = audit(b);
    entry = approve(data);
  } catch {}
  const duplicate = records.some(
    (r) => matchesInvoice(r, data) || (entry && sameBill(r, entry)),
  );
  const title = tr("Bill total", "బిల్లు మొత్తం", "बिल कुल");
  const fix = !!result?.flag || b.total === null;
  return (
    <>
      <div className="pair">
        {field(tr("Supplier", "సరఫరాదారు", "सप्लायर"), data.supplier, (supplier) =>
          patch({ supplier }),
        )}
        {field(
          tr("Invoice no. (if shown)", "బిల్లు నం.", "बिल नंबर"),
          data.invoice || "",
          (invoice) => patch({ invoice }),
        )}
      </div>
      <div className="pair">
        <label>
          {tr("Bill date", "తేదీ", "तारीख")}
          <input
            type="date"
            max={today()}
            value={data.date}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </label>
        <label>
          {tr("Payment", "చెల్లింపు", "भुगतान")}
          <select
            value={data.payment}
            onChange={(e) => patch({ payment: e.target.value })}
          >
            <option value="">{tr("Choose", "ఎంచుకోండి", "चुनें")}</option>
            <option value="paid">{paid}</option>
            <option value="due">{due}</option>
            <option value="partial">{tr("Part paid", "పాక్షికం", "आंशिक")}</option>
          </select>
        </label>
      </div>
      {data.payment === "partial" && (
        <>
          {num(
            tr("Amount paid ₹", "చెల్లించిన మొత్తం ₹", "चुकाई राशि ₹"),
            data.paidAmount ?? null,
            (paidAmount) => patch({ paidAmount }),
          )}
          {entry ? (
            <b>
              {due} {rupees(unpaid(entry))}
            </b>
          ) : (
            result &&
            !result.flag && (
              <p>
                {tr(
                  "Enter the part paid, below the bill total.",
                  "చెల్లించిన భాగం నమోదు చేయండి.",
                  "कुल से कम चुकाई राशि भरें।",
                )}
              </p>
            )
          )}
        </>
      )}
      <details className="proof">
        <summary>{tr("Original bill", "అసలు బిల్లు", "मूल बिल")}</summary>
        <img src={job.url} alt={title} />
        <button disabled={locked} onClick={turn}>
          {tr("Rotate 90° and retry", "90° తిప్పి చదవండి", "90° घुमाकर पढ़ें")}
        </button>
        <pre>{b.source}</pre>
        {b.warning && <p>{b.warning}</p>}
        {b.second && <p>{b.second}</p>}
      </details>
      {(b.warning || b.route.startsWith("Double-check")) && (
        <p className="exception">
          {tr(
            "Check the original for corrections or missing charges.",
            "బిల్లులో మార్పులు, తప్పిన వరుసలు చూడండి.",
            "बिल में बदलाव और छूटी मदें जाँचें।",
          )}
        </p>
      )}
      {b.rows.map((r, i) => issues[i] && line(r, i))}
      {b.rows.some(
        (r) => !r.exclude && (r.qty === null || !r.unit?.trim()),
      ) && (
        <p>
          {tr(
            "Add missing quantities and units below to include them in inventory.",
            "జాబితా కోసం పరిమాణం, యూనిట్ నమోదు చేయండి.",
            "खरीद सूची के लिए मात्रा और इकाई भरें।",
          )}
        </p>
      )}
      <details className="edit" open={fix || !b.rows.length || undefined}>
        <summary>
          {tr("Check all charges", "అన్ని వివరాలు", "सभी मदें देखें")} (
          {b.rows.filter((r) => !r.exclude).length})
        </summary>
        {b.rows.map((r, i) => !issues[i] && line(r, i))}
        <button
          onClick={() =>
            edit({
              rows: [
                ...b.rows,
                {
                  label: "",
                  qty: null,
                  rate: null,
                  amount: null,
                  status: "uncertain",
                  evidence: "",
                },
              ],
            })
          }
        >
          + {tr("Add charge", "కొత్త వరుస", "मद जोड़ें")}
        </button>
        <pre>{b.footer}</pre>
        <div className="three">
          {num(tr("Discount", "తగ్గింపు", "छूट"), b.discount, (discount) =>
            edit({ discount }),
          )}
          {num("%", b.percent, (percent) => edit({ percent }))}
          {num(title, b.total, (total) => edit({ total }))}
        </div>
        {result && (
          <p>
            {rupees(result.sum)} − {rupees(result.discount)} ={" "}
            {rupees(result.due)}
          </p>
        )}
      </details>
      <div className="total">
        {title}
        <strong>{b.total === null ? "—" : "₹" + b.total}</strong>
      </div>
      {data.date > today() ? (
        <p role="alert">
          {tr(
            "Check the date. It is in the future.",
            "తేదీని తనిఖీ చేయండి.",
            "आगे की तारीख जाँचें।",
          )}
        </p>
      ) : duplicate ? (
        <p role="alert">
          {tr(
            "Already saved. Check supplier and invoice number before skipping.",
            "ఇప్పటికే సేవ్ అయింది. సరఫరాదారు, బిల్లు నంబర్ చూడండి.",
            "पहले से दर्ज है। सप्लायर और बिल नंबर जाँचें।",
          )}
        </p>
      ) : !data.payment ? (
        <p role="alert">
          {tr(
            "Choose payment status. If unknown, skip this bill.",
            "చెల్లింపు తెలియకపోతే బిల్లు వదలండి.",
            "भुगतान की स्थिति चुनें। पता नहीं तो बिल छोड़ें।",
          )}
        </p>
      ) : !entry ? (
        <p role="alert">
          {fix
            ? tr("Check charges and total", "మొత్తం తనిఖీ చేయండి", "कुल और मदें जाँचें")
            : tr(
                "Check missing fields and flagged entries.",
                "ఖాళీలు, సూచించిన వరుసలు చూడండి.",
                "खाली जगह और चिन्हित मदें जाँचें।",
              )}{" "}
          {result?.flag && rupees(result.due)}
        </p>
      ) : (
        <p>
          {tr(
            "Confirm the details and payment against the bill.",
            "వివరాలు, చెల్లింపు సరిచూడండి.",
            "बिल से विवरण और भुगतान मिलाएँ।",
          )}
        </p>
      )}
      <button
        className="primary"
        disabled={!entry || locked || !!duplicate}
        onClick={save}
      >
        <Check />
        {tr("Confirm and save", "నిర్ధారించి సేవ్ చేయండి", "पुष्टि करके सहेजें")}
      </button>
    </>
  );
}
