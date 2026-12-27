/* Disabled independent policy draft. Not imported by production.
 * Only authoritative server lines, quotes, cost data and verified identity.
 * No public code issuance or email processing until release gates pass. */
export const DISABLED = Object.freeze({enabled:false, percent:15, contributionFloorCents:null, adReserveCents:null});
const cents=n=>Number.isSafeInteger(n)&&n>=0;
export function candidate({lines,existingQuote,costs},policy=DISABLED){
  if(!Array.isArray(lines)||!lines.length||!cents(existingQuote?.amountCents)) throw Error("invalid_quote");
  let regular=0,welcome=0,eligible=0;
  for(const l of lines){
    if(!cents(l.regularUnitCents)||!Number.isSafeInteger(l.qty)||l.qty<1||l.qty>20||typeof l.style!=="string")throw Error("invalid_line");
    const allowed=l.welcomeEligible===true&&l.style!=="two-initial-disc"&&!l.mynsu;
    regular+=l.qty*l.regularUnitCents;
    welcome+=l.qty*(allowed?Math.round(l.regularUnitCents*85/100):l.regularUnitCents);
    if(allowed)eligible+=l.qty;
  }
  if(!cents(regular)||!cents(welcome)||existingQuote.amountCents>regular)throw Error("invalid_quote");
  const no=reason=>({offer:existingQuote.code||"",amountCents:existingQuote.amountCents,eligible:false,reason});
  if(!policy.enabled)return no("paused");
  if(policy.percent!==15)throw Error("invalid_policy");
  if(!eligible)return no("excluded");
  // Compare complete nonstacked amounts. No reservation wasted on equal or better current sales.
  if(welcome>=existingQuote.amountCents)return no("existing_offer_better_or_equal");
  if(!costs?.verified||!cents(costs.landedCents)||!cents(costs.feeReserveCents)||!cents(policy.contributionFloorCents)||!cents(policy.adReserveCents))return no("margin_unverified");
  if(welcome-costs.landedCents-costs.feeReserveCents-policy.adReserveCents<policy.contributionFloorCents)return no("margin_floor");
  return {offer:"WELCOME15",amountCents:welcome,eligible:true,discountCents:regular-welcome,reason:"verification_required"};
}
export async function reserveWelcome({quote,policy=DISABLED,verifiedCode,identity,ledger,now=Date.now()}){
  const c=candidate(quote,policy);
  if(!c.eligible)return c;
  const no=reason=>({offer:quote.existingQuote.code||"",amountCents:quote.existingQuote.amountCents,eligible:false,reason});
  if(!verifiedCode||!identity?.verifyIssuedCode||!ledger?.reserveFirstOrder||typeof quote.quoteId!=="string"||!quote.quoteId||!Number.isSafeInteger(quote.expiresAtMs)||now>=quote.expiresAtMs)return no("verification_required");
  try{
    // The identity adapter validates the emailed cryptographic token, its scope,
    // expiry and verified normalized email; it returns an opaque immutable key.
    const member=await identity.verifyIssuedCode(verifiedCode,now);
    if(!member?.verified||typeof member.memberKey!=="string"||!member.memberKey)return no("verification_required");
    // Durable transaction checks paid history + one pending reservation. The final
    // checkout session MUST be bound to the same verified customer and exact quote.
    const reservation=await ledger.reserveFirstOrder({memberKey:member.memberKey,quoteId:quote.quoteId,amountCents:c.amountCents,expiresAtMs:quote.expiresAtMs});
    if(!reservation?.granted||typeof reservation.token!=="string"||!reservation.token)return no("not_first_or_reserved");
    return {...c,reason:"reserved",reservationToken:reservation.token};
  }catch{return no("verification_unavailable")}
}
