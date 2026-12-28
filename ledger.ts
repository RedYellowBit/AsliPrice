import { audit, type Bill, type Row } from "./audit.ts";

export type Draft = {
  bill: Bill;
  supplier: string;
  date: string;
  payment: string;
};
export type Entry = {
  id: string;
  supplier: string;
  date: string;
  paid: boolean;
  paise: number;
  discount: number;
  rows: Row[];
  source: string;
};
export function today() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
}
export function invoiceDate(value: string) {
  const m = value.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  const s = m
    ? [m[3], m[2].padStart(2, "0"), m[1].padStart(2, "0")].join("-")
    : value;
  return /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
    ? s
    : "";
}
export function draft(bill: Bill): Draft {
  const statuses = bill.source
    .split("\n")
    .map((s) => s.trim().replace(/^payment(?: status)?\s*:?\s*/i, ""))
    .filter((s) =>
      /^(paid|unpaid|credit|చెల్లించారు|भुगतान किया|బాకీ|उधार)$/i.test(s),
    );
  const status = statuses[0] || "";
  const literal =
    statuses.length === 1 &&
    !/partial|advance|balance|credit note/i.test(bill.source);
  return {
    bill,
    supplier: bill.supplier?.trim() || "",
    date: invoiceDate(bill.date || ""),
    payment:
      literal && /^(paid|చెల్లించారు|भुगतान किया)$/i.test(status)
        ? "paid"
        : literal && /^(unpaid|credit|బాకీ|उधार)$/i.test(status)
          ? "due"
          : "",
  };
}
const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
export function approve({ supplier, date, payment, bill }: Draft): Entry {
  const result = audit(bill);
  if (
    !supplier.trim() ||
    !date ||
    invoiceDate(date) !== date ||
    date > today() ||
    !["paid", "due"].includes(payment) ||
    result.flag ||
    result.lines.some((r) => !r.label.trim())
  )
    throw Error("review");
  const rows = bill.rows.filter((r) => !r.exclude);
  const id = JSON.stringify([
    norm(supplier),
    date,
    result.due,
    rows.map((r) => [norm(r.label), r.amount]).sort(),
  ]);
  return {
    supplier: supplier.trim(),
    date,
    paid: payment === "paid",
    paise: result.due,
    discount: result.discount,
    rows,
    id,
    source: bill.source,
  };
}
export function rupees(p: number) {
  return "₹" + (p / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}
export function totals(records: Entry[], day = today()) {
  return records.reduce(
    (s, r) => ({
      today: s.today + (r.date === day ? r.paise : 0),
      due: s.due + (r.paid ? 0 : r.paise),
    }),
    { today: 0, due: 0 },
  );
}
export function inventory(records: Entry[]) {
  const items = new Map<
    string,
    {
      name: string;
      unit: string;
      qty: number;
      history: { entry: Entry; row: Row }[];
    }
  >();
  for (const entry of [...records].sort((a, b) => b.date.localeCompare(a.date)))
    for (const row of entry.rows) {
      if (
        !row.qty ||
        /^(gst|cgst|sgst|tax|delivery|service charge|fee)\b/i.test(row.label)
      )
        continue;
      const unit = row.unit?.trim() || "";
      const key = JSON.stringify([norm(row.label), norm(unit)]);
      const item = items.get(key) ?? {
        name: row.label,
        unit,
        qty: 0,
        history: [] as { entry: Entry; row: Row }[],
      };
      item.qty += Math.round(row.qty * 1000);
      item.history.push({ entry, row });
      items.set(key, item);
    }
  return [...items.values()];
}
export function answer(records: Entry[], intent: string, product = "") {
  const s = totals(records);
  if (!records.length) return "There are no saved bills.";
  if (intent === "today" || intent === "due")
    return (
      (intent === "today"
        ? "Today's purchases total "
        : "Outstanding supplier payments total ") +
      s[intent] / 100 +
      " rupees."
    );
  if (intent === "last" && product) {
    const alias = (s: string) =>
      ["rice", "బియ్యం", "चावल"].includes(norm(s)) ? "rice" : norm(s);
    const last = records
      .filter((e) => e.rows.some((r) => alias(r.label) === alias(product)))
      .map((e) => e.date)
      .sort()
      .pop();
    return last
      ? "Last purchase date for " + product + " was " + last + "."
      : "No exact item match in saved bills.";
  }
  return "Ask about today's purchases, total dues or the last purchase of an item.";
}
export function csv(records: Entry[]) {
  const quote = (v: unknown) => {
    const s = String(v ?? "");
    return (
      '"' +
      (/^[\s\x00-\x1f]*[=+@-]/.test(s) ? "'" : "") +
      s.replaceAll('"', '""') +
      '"'
    );
  };
  return (
    "\ufeff" +
    [
      [
        "Date",
        "Supplier",
        "Payment",
        "Item",
        "Quantity",
        "Unit",
        "Rate",
        "Amount",
        "Discount (first line)",
        "Total (first line)",
      ],
      ...records.flatMap((e) =>
        e.rows.map((r, i) => [
          e.date,
          e.supplier,
          e.paid ? "Paid" : "Due",
          r.label,
          r.qty,
          r.unit,
          r.rate,
          r.amount,
          i ? "" : e.discount / 100,
          i ? "" : e.paise / 100,
        ]),
      ),
    ]
      .map((row) => row.map(quote).join(","))
      .join("\r\n")
  );
}
// Skip speech if translation drops, changes or adds a figure.
export function matchingFigures(source: string, translated: string) {
  const numbers = (s: string) =>
    s
      .replace(/[०-९౦-౯]/g, (c) =>
        String(c.charCodeAt(0) - (c < "౦" ? 0x966 : 0xc66)),
      )
      .replace(/(\d),(?=\d)/g, "$1")
      .match(/\d+(?:\.\d+)?/g)
      ?.join("|") || "";
  return numbers(source) === numbers(translated);
}
// One transaction prevents concurrent tabs from inserting the same confirmed invoice twice.
export function ledger(
  action: "list" | "add" | "settle" | "remove" = "list",
  entry?: Entry,
) {
  return new Promise<Entry[]>((resolve, reject) => {
    const open = indexedDB.open("asliprice-shop", 1);
    open.onupgradeneeded = () =>
      open.result.createObjectStore("purchases", { keyPath: "id" });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(
        "purchases",
        action === "list" ? "readonly" : "readwrite",
      );
      const store = tx.objectStore("purchases");
      let q: IDBRequest<Entry[]>;
      if (entry) {
        if (action === "add") store.add(entry);
        if (action === "remove") store.delete(entry.id);
        if (action === "settle") {
          const find = store.get(entry.id);
          find.onsuccess = () => {
            if (find.result) store.put({ ...find.result, paid: true });
            // Queue the snapshot after the asynchronous lookup's write.
            q = store.getAll();
          };
        }
      }
      if (!entry || action !== "settle") q = store.getAll();
      tx.oncomplete = () =>
        resolve(q.result.sort((a, b) => b.date.localeCompare(a.date)));
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}
