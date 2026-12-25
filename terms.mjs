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
  if (/up\s*to/i.test(source) && offer.kind === "flat") {
    offer.cap ??= offer.value;
    offer.value = null;
  }
  if (/up\s*to\s*[\d.]+\s*%/i.test(source)) offer.value = null;
  if (cashback && /\b(?:discount|off)\b/i.test(source))
    offer.question =
      "This image mentions cashback and a discount. Crop it to one benefit.";
  if (
    /\d+(?:\.\d+)?\s*%\s*(?:processing |convenience |service )?(?:fee|charge)/i.test(
      source,
    )
  )
    offer.question = "This fee varies. Only fixed fees are supported.";
  if (offer.kind === "flat" && offer.cap === offer.value) offer.cap = null;
  if (!/\b(fees?|charges?|surcharge|cost)\b/i.test(source) && !offer.fee)
    offer.fee = null;
  const fee = source.match(
    /\bextra fee\s*:?\s*(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d+)?)/i,
  );
  if (fee) offer.fee = Number(fee[1].replaceAll(",", ""));
  return { ...offer, source, cashback };
}
