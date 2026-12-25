export type Offer = {
  kind: "percent" | "flat";
  value: number | null;
  minimum: number | null;
  exclusive: boolean;
  cap: number | null;
  fee: number | null;
  eligibility: string;
  question: string;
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
export function calculate(amount: number, o: Offer, eligible: boolean) {
  if (
    !valid(amount) ||
    !amount ||
    !o.value ||
    !valid(o.value) ||
    (o.kind === "percent" && o.value > 100) ||
    [o.minimum, o.fee, o.cap].some((x) => x !== null && !valid(x))
  )
    throw Error(
      "Check amounts and discount values. Use at most two decimal places.",
    );
  const base = paise(amount),
    min = paise(o.minimum);
  if (!eligible || base < min || (base === min && o.exclusive)) return null;
  const raw =
    o.kind === "flat"
      ? paise(o.value)
      : Math.round((base * paise(o.value)) / 10000);
  const discount = Math.min(base, raw, o.cap === null ? base : paise(o.cap));
  const fee = paise(o.fee);
  return { discount, fee, saved: discount - fee, total: base - discount + fee };
}
