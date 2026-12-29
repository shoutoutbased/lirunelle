// DRAFT, pure status rules, no DB/client access or network. Never infer status from elapsed time.
// The authenticated server must derive these counts from validated real evidence and allocations.
export function publicStage(payment, total, submitted, inProduction, shipped, delivered) {
  if (!["paid","hold","refunded","canceled"].includes(payment)) return "unconfirmed";
  if (payment !== "paid") return payment;
  const counts=[total,submitted,inProduction,shipped,delivered];
  if(counts.some(x=>!Number.isInteger(x)||x<0)||total===0||submitted>total||inProduction>submitted||shipped>submitted||delivered>shipped)throw new Error("invalid_coverage");
  if(delivered===total)return "delivered";
  if(shipped===total)return "shipped";
  if(shipped>0)return "partially_shipped";
  if(inProduction===total)return "in_production";
  if(inProduction>0)return "partially_in_production";
  if(submitted===total)return "sent_to_workshop";
  if(submitted>0)return "partially_sent_to_workshop";
  return "payment_confirmed";
}
export function verifiedPayment(session, expected) {
  // Signature and account/live-mode verification are separate mandatory webhook gates.
  return !!session && !!expected && session.id===expected.sessionId &&
    session.mode==="payment" && session.status==="complete" && session.payment_status==="paid" &&
    session.currency==="usd" && typeof expected.livemode==="boolean" && Number.isInteger(expected.amountCents) && expected.amountCents>=0 &&
    session.amount_total===expected.amountCents && session.livemode===expected.livemode;
}
export function trackingLink(carrier, number) {
  if(typeof number!=="string"||! /^[A-Za-z0-9]{8,40}$/.test(number))return null;
  const enc=encodeURIComponent(number);
  const prefixes={usps:"https://tools.usps.com/go/TrackConfirmAction?tLabels=",ups:"https://www.ups.com/track?tracknum=",fedex:"https://www.fedex.com/fedextrack/?trknbr=",dhl:"https://www.dhl.com/us-en/home/tracking.html?tracking-id="};
  return Object.prototype.hasOwnProperty.call(prefixes,carrier)?prefixes[carrier]+enc:null;
}
