export type Row = {
  unit?: string | null;
  label: string;
  qty: number | null;
  rate: number | null;
  amount: number | null;
  evidence: string;
  status: "clear" | "uncertain" | "crossed";
  exclude?: boolean;
  checked?: boolean;
};
export type Bill = {
  supplier?: string | null;
  date?: string | null;
  payment?: string | null;
  rows: Row[];
  total: number | null;
  discount: number | null;
  percent: number | null;
  footer: string;
  source: string;
  warning: string;
  route: string;
  second: string;
};
const units = (n: number, scale = 100) => {
  if (
    !Number.isFinite(n) ||
    n < 0 ||
    n > 1e7 ||
    Math.abs(n * scale - Math.round(n * scale)) > 1e-6
  )
    throw Error(
      "Check the numbers. Use up to two decimals for money and three for quantity.",
    );
  return Math.round(n * scale);
};
function multiply(n: number, m: number, scale: number) {
  const product = n * m;
  if (!Number.isSafeInteger(product + scale / 2))
    throw Error("Amount too large.");
  return Math.floor((product + scale / 2) / scale);
}
export function lineTotal(r: Row) {
  const qty = r.qty === null ? null : units(r.qty, 1000);
  const rate = r.rate === null ? null : units(r.rate);
  return qty === null || rate === null ? null : multiply(qty, rate, 1000);
}
export function rowHint(r: Row) {
  if (r.exclude) return "";
  if (r.amount === null) return "Unreadable charge · enter the written amount";
  try {
    const expected = lineTotal(r);
    if (expected !== null && expected !== units(r.amount))
      return (
        "Possible mismatch · " + r.qty + " × " + r.rate + " = " + expected / 100
      );
  } catch {
    return "Check the number format";
  }
  if (r.status === "crossed" && !r.checked)
    return "Possibly cancelled · exclude or confirm";
  if (r.status === "uncertain" && !r.checked)
    return "Unclear entry · compare with the photo";
  return "";
}
export function audit(b: Bill) {
  const rows = b.rows.filter((r) => !r.exclude);
  if (!rows.length || b.total === null)
    throw Error("Enter at least one charge and the printed total.");
  let sum = 0;
  const lines = rows.map((r) => {
    if (r.status !== "clear" && !r.checked)
      throw Error("Review the highlighted entries or exclude them.");
    if (r.amount === null)
      throw Error("Fill in each charge or exclude the row.");
    const amount = units(r.amount);
    sum += amount;
    const expected = lineTotal(r);
    return {
      ...r,
      expected,
      difference: expected === null ? null : amount - expected,
    };
  });
  const percent = b.percent === null ? null : units(b.percent);
  if (percent !== null && percent > 10000)
    throw Error("Discount cannot exceed 100%.");
  const expectedDiscount =
    percent === null ? null : multiply(sum, percent, 10000);
  const discount =
    b.discount === null ? (expectedDiscount ?? 0) : units(b.discount);
  if (discount > sum)
    throw Error("Check the discount. It exceeds the charges.");
  const due = sum - discount;
  const difference = units(b.total) - due;
  return {
    lines,
    sum,
    discount,
    expectedDiscount,
    due,
    difference,
    flag:
      !!difference ||
      lines.some((r) => !!r.difference) ||
      (expectedDiscount !== null && discount !== expectedDiscount),
  };
}
