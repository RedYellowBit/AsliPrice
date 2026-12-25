// A single rate/cap cannot represent a schedule. Never pick its first row.
function spendRule(offer, text) {
  const amount = String.raw`(?:rs\.?|₹|inr)?\s*(\d[\d,]*(?:\.\d+)?)`;
  const thresholds = new Set();
  const collect = (pattern, strict) => {
    for (const match of text.matchAll(new RegExp(pattern, "gi"))) {
      const n = Number(match[1].replaceAll(",", ""));
      thresholds.add((strict ? ">" : ">=") + n);
    }
  };
  collect(
    String.raw`\b(?:over|above|more than|greater than|exceeding)\s*` + amount,
    true,
  );
  collect(
    String.raw`\b(?:at least|min(?:imum)?\.?(?:\s+(?:cart|transaction|order|purchase|spend|amount|value|of)){0,4})\s*:?\s*` +
      amount,
    false,
  );
  collect(
    amount + String.raw`\s*(?:and|or|&)\s*(?:above|more|higher)\b`,
    false,
  );
  const range = /\d[\d,.]*\s*(?:[-–—]|to)\s*(?:₹|rs\.?|inr)?\s*\d[\d,.]*/gi;
  const ranges = text.match(range) || [];
  const multipleRates = new Set(text.match(/\d+(?:\.\d+)?(?=\s*%)/g));
  if (
    /\b(slabs?|tiered|tiers)\b/i.test(text) ||
    ranges.length > 1 ||
    (ranges.length && /(?:&|and|or)\s*above|\bflat\b/i.test(text)) ||
    multipleRates.size > 1
  ) {
    return "Multiple rates or spending tiers detected. Check the applicable tier and upload that offer alone.";
  }
  if (thresholds.size > 1)
    return "The spending limits conflict. Verify the threshold and whether the exact amount qualifies before comparing.";
  if (thresholds.size === 1) {
    const [rule] = thresholds;
    const value = Number(rule.replace(/^>=?/, ""));
    offer.exclusive = !rule.startsWith(">=");
    if (offer.minimum !== null && offer.minimum !== value)
      return "The extracted minimum disagrees with the source. Check the spending limit.";
    offer.minimum = value;
  }
}

// Match fragments across OCR wrapping, but show only verbatim source clauses.
// Keeping the whole clause protects exclusions such as "not valid on ...".
function evidence(text, summary = "") {
  if (!summary.trim()) return "";
  const compact = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const clauses = text
    .split(
      /(?<=[!?])\s+|(?<=\.)\s+(?=[A-Z])|[·•;]|\s+(?=Code\s*:|Minimum (?:order|transaction)|Maximum discount)/u,
    )
    .map((s) => s.trim())
    .filter(Boolean);
  const normalized = compact(summary);
  const hints = normalized.split(/,\s+|;\s*/).filter((s) => s.length >= 3);
  return [
    ...new Set(
      clauses.filter((clause) => {
        const line = compact(clause);
        return (
          hints.some(
            (h) => line.includes(h) || (line.length >= 8 && h.includes(line)),
          ) ||
          line
            .split(" ")
            .some(
              (word, i, words) =>
                i > 0 &&
                word.length > 1 &&
                (words[i - 1] + word).length >= 7 &&
                normalized.includes(words[i - 1] + " " + word),
            )
        );
      }),
    ),
  ].join(" … ");
}

function rewardOnly(question) {
  // Unknown words keep the review gate closed. In particular a fee, minimum
  // spend, eligibility or combined offer must not be treated as a reward.
  const words = question
    .toLowerCase()
    .replace(/cash[\s-]*back/g, "cashback")
    .replace(/\bminimum assured cashback\b/g, "cashback")
    .replace(
      /\b(?:what|how|much|is|the|a|an|exact|actual|assured|guaranteed|maximum|cashback|amount|cap|rate|percentage|of|in|to|for|and|or|inclusive|included|addition|additional|does|include|vary|varies|variable|fixed|range|up|between|rs|inr)\b/g,
      "",
    );
  return (
    /cash[\s-]*back/i.test(question) &&
    /amount|cap\b|percentage|how much|rate\b/i.test(question) &&
    /^[\s₹0-9.,?%:/-]*$/.test(words)
  );
}

export function normalize(offer, source) {
  const printed = source
    .split("\n")
    .filter(
      (line) =>
        !/^(?:the|this) image (?:shows|features|contains|depicts|is)\b/i.test(
          line.trim(),
        ),
    )
    .join("\n")
    .trim();
  if (!printed) throw Error("No printed terms found");
  source = printed;
  const cashback = /cash[\s-]*back|कैशबैक|క్యాష్‌?బ్యాక్/i.test(source);
  offer.eligibility = evidence(source, offer.eligibility);
  const conflict = spendRule(offer, source);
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
  if (conflict) offer.question = conflict;
  // Only a question confined to the reward size can be set aside.
  if (
    cashback &&
    !conflict &&
    offer.question &&
    rewardOnly(offer.question) &&
    !/discount|\boff\b|tier|slab/i.test(source)
  ) {
    offer.value = null;
    offer.rewardQuestion = offer.question;
    offer.question = "";
  }
  return { ...offer, source, cashback };
}
