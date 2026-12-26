/* DRAFT ONLY. A server-side policy primitive; not imported into the deployed
 * Worker until a real identity and atomic paid-order ledger are configured.
 * Inputs are authoritative server quotes, NEVER browser-supplied prices/costs. */
export const DISABLED_WELCOME_POLICY = Object.freeze({
  enabled: false, version: "welcome-v1-draft", thresholdCents: 7500,
  extraPercent: 10, minContributionCents: null, requiredAdReserveCents: null
});
const cents = n => Number.isSafeInteger(n) && n >= 0;

export function welcomeCandidate(quote, policy = DISABLED_WELCOME_POLICY) {
  if (!cents(quote?.merchandiseAfterSaleCents)) throw Error("invalid_quote");
  const base = quote.merchandiseAfterSaleCents;
  const no = reason => ({ eligible: false, reason, discountCents: 0, merchandiseCents: base });
  if (!policy.enabled) return no("offer_paused");
  if (policy.thresholdCents !== 7500 || policy.extraPercent !== 10) throw Error("invalid_policy");
  if (base <= policy.thresholdCents) return no("minimum_not_met");
  if (quote.baseCode && quote.baseCode !== "GIFT25") return no("other_offer_applied");
  /* All figures originate from server cost/fee configuration. Missing or stale
     item-specific cost coverage fails closed. Landed costs include shipping. */
  if (!quote.costsVerified || !cents(quote.landedCostCents) || !cents(quote.feeReserveCents) ||
      !cents(policy.minContributionCents) || !cents(policy.requiredAdReserveCents)) return no("margin_unverified");
  const discount = Math.round(base * policy.extraPercent / 100);
  const remainingContribution = base - discount - quote.landedCostCents - quote.feeReserveCents - policy.requiredAdReserveCents;
  if (remainingContribution < policy.minContributionCents) return no("margin_floor");
  return { eligible: true, reason: "pending_identity", discountCents: discount, merchandiseCents: base - discount };
}

/* The authenticated identity service must verify email ownership/account session
 * and return only an opaque stable member key. The ledger must atomically check
 * historical PAID orders and existing reservation for that member, be idempotent
 * for the same quote, and reject concurrent or repeat claim attempts. The
 * caller must verify a signed, unexpired reservation bound to the final quote
 * before pricing and payment session creation. No raw email is returned here. */
export async function reserveWelcome({ quote, policy = DISABLED_WELCOME_POLICY, sessionToken, identity, ledger, nowMs = Date.now() }) {
  const candidate = welcomeCandidate(quote, policy);
  const no = reason => ({ eligible: false, reason, discountCents: 0, merchandiseCents: quote.merchandiseAfterSaleCents });
  if (!candidate.eligible) return candidate;
  if (!sessionToken || !identity?.verify || !ledger?.reserveFirstOrder ||
      typeof quote.quoteId !== "string" || !quote.quoteId || !Number.isSafeInteger(quote.expiresAtMs)) return no("verification_required");
  if (!Number.isSafeInteger(nowMs) || nowMs >= quote.expiresAtMs) return no("quote_expired");
  try {
    const member = await identity.verify(sessionToken);
    if (!member?.verified || typeof member.key !== "string" || !member.key) return no("verification_required");
    const reservation = await ledger.reserveFirstOrder({
      memberKey: member.key, quoteId: quote.quoteId,
      merchandiseAfterSaleCents: quote.merchandiseAfterSaleCents,
      discountCents: candidate.discountCents, expiresAtMs: quote.expiresAtMs
    });
    if (!reservation?.granted || typeof reservation.token !== "string" || !reservation.token) return no("first_order_unavailable");
    return { ...candidate, reason: "verified_and_reserved", reservationToken: reservation.token };
  } catch (_) { return no("verification_unavailable"); }
}
