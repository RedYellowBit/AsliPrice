export type Offer = {
  cashback: boolean;
  kind: "percent" | "flat";
  value: number | null;
  minimum: number | null;
  exclusive: boolean;
  cap: number | null;
  uncapped?: boolean;
  fee: number | null;
  eligibility: string;
  question: string;
  rewardQuestion?: string;
  source: string;
};
export const rupees = (p: number) =>
  "₹" + (p / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const valid = (n: number) =>
  Number.isFinite(n) &&
  n >= 0 &&
  n <= 1e8 &&
  Math.abs(n * 100 - Math.round(n * 100)) < 0.00001;
const paise = (n: number | null) => Math.round((n ?? 0) * 100);
export function calculate(amount: number, o: Offer, eligible: boolean | null) {
  if (eligible === false) return null;
  if (eligible !== true)
    throw Error("Confirm eligibility for both offers before comparing.");
  if (o.question?.trim())
    throw Error(
      "Unresolved terms. Use a clearer screenshot of a single offer.",
    );
  if (o.minimum == null || o.fee == null)
    throw Error(
      "Verify the minimum spend and fee. Enter 0 only if none applies.",
    );
  if (
    o.kind === "percent" &&
    o.cap == null &&
    !o.uncapped &&
    !(o.cashback && o.value === null)
  )
    throw Error("Enter the maximum benefit or confirm there is no cap.");
  if (
    !valid(amount) ||
    !amount ||
    (!o.cashback && !o.value) ||
    (o.value !== null &&
      (!valid(o.value) || (o.kind === "percent" && o.value > 100))) ||
    [o.minimum, o.fee, o.cap].some((x) => x !== null && !valid(x))
  )
    throw Error(
      "Check amounts and discount values. Use at most two decimal places.",
    );
  const base = paise(amount),
    min = paise(o.minimum);
  if (base < min || (base === min && o.exclusive)) return null;
  const raw =
    o.kind === "flat"
      ? paise(o.value)
      : Number((BigInt(base) * BigInt(paise(o.value)) + 5000n) / 10000n);
  const benefit = Math.min(base, raw, o.cap === null ? base : paise(o.cap));
  const discount = o.cashback ? 0 : benefit;
  const fee = paise(o.fee);
  return {
    discount,
    fee,
    saved: discount - fee,
    total: base - discount + fee,
    cashback: o.cashback && o.value !== null ? benefit : null,
  };
}
