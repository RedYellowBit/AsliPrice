// Use explicit wording to resolve common extraction errors. Keep uncertain rewards separate.
export function normalize(offer, source) {
  const cashback = /cash[\s-]*back|कैशबैक|క్యాష్‌?బ్యాక్/i.test(source);
  if (!source.includes(offer.eligibility)) offer.eligibility = "";
  if (/\d\s*(?:and|or)\s+(?:above|more|higher)\b/i.test(source))
    offer.exclusive = false;
  else if (
    /\b(over|above|more than|greater than)\s*(?:rs\.?|₹|inr)?\s*\d/i.test(
      source,
    )
  )
    offer.exclusive = true;
  const flat = source.match(
    /\bflat\s*(?:rs\.?|₹|inr)?\s*([\d,]+(?:\.\d+)?)(?:\/-)?\s+(?:instant\s+)?(?:cash\s*back|discount|off)\b/i,
  );
  if (flat && !/up\s*to/i.test(source)) {
    offer.kind = "flat";
    offer.value = Number(flat[1].replaceAll(",", ""));
  }
  if (cashback && /up\s*to/i.test(source) && offer.kind === "flat") {
    offer.cap ??= offer.value;
    offer.value = null;
  }
  if (offer.kind === "flat" && offer.cap === offer.value) offer.cap = null;
  if (!/\b(fees?|charges?|surcharge|cost)\b/i.test(source) && !offer.fee)
    offer.fee = null;
  return { ...offer, source, cashback };
}
