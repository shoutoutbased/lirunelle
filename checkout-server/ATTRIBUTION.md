# First-party campaign attribution — deployment checklist

This draft does not turn on TikTok or Meta pixels, create dashboards or accounts,
change checkout prices, edit ad spend, or send extra customer information to an ad
platform. It adds no marketing cookies. Existing order details still go to Stripe
as before, and only brand-owned allowlisted campaign labels are added to Stripe's
existing Session and PaymentIntent metadata. Campaign attribution is a same-tab
last explicit tagged visit within 24 hours, not proof an ad caused an order.

## Tag the ad links (after deploying)

Use precise, brand-controlled values from `assets/attribution-rules.js`. For example:

- Alice ad: `https://lirunelle.com/?utm_source=tiktok&utm_medium=paid_social&utm_campaign=alice_signature&utm_content=alice_v1`
- Florence ad: `https://lirunelle.com/?utm_source=tiktok&utm_medium=paid_social&utm_campaign=florence_three_fits&utm_content=florence_v1`

Recent brand campaign labels also supported for `utm_campaign`: `builder_design`,
`daytime_grwm`, `gift_vlog`, and `florence_christmas`. Use each exact name in the
ad link and match spend to the same name when reporting paid orders. Only known
content labels are recorded; arbitrary content or click IDs are discarded.

Do not include names, emails, click IDs, arbitrary audience text or full referrer
URLs in campaign tags. Unknown source/medium is unattributed and unknown campaign/
content labels are discarded. The tagged visit is stored in sessionStorage only,
so multi-tab/cross-device purchases may be unattributed; an untagged direct page
view doesn't overwrite a prior valid tagged visit.

## Owner-side revenue reporting

Stripe's PaymentIntent metadata `marketing_source`, `marketing_medium`,
`marketing_campaign`, and `marketing_content` are populated at checkout creation
on the server from the allowlist. Count **successful paid payment records** only,
never all initiated checkout sessions. For accurate net reporting account for
refunds, partial refunds, disputes, and fees separately. Compare this labeled
revenue with the actual spend for the matching campaign. Untagged visits, another
device, the separate Stripe gift-card Payment Link, and sessions from before
deploy are unattributed. Do not tell a customer an ad made them purchase.

The return page no longer treats a client-stored total or a `cs_`-looking query as
a purchase. An unpredictable receipt proof is issued by the Worker; only its
hash is in Stripe metadata. The return page's proof stays in this browser tab.
The Worker verifies the exact Session in Stripe, requires `mode=payment`,
`status=complete`, `payment_status=paid`, positive USD total, and matching proof,
then returns **only** confirmed amount/currency/status. It never returns the Stripe
session object or customer data. The return page strips the session query before
pixel initialization, clears the cart only when paid, and emits an event once per
same-tab return if pixels are separately configured in the future. Unverified
returns retain the cart and encourage checking the actual Stripe receipt before
paying again.

The legacy browser-pixel implementation is **not** server-side attribution and
doesn't fire for buyers who close the payment page. Actual TikTok/Meta conversion
optimization is still not set up. Don't activate pixels, send customer identifiers,
or call this full ads attribution until separately approved and configured. A future
server-side conversion system needs a signed Stripe webhook (validate signature
using the raw body + Stripe endpoint secret), a persistent idempotency store and
verified success/refund handling, consent review, and target-specific event
configuration. Keep all customer PII out of advertising payloads.

## Tests and release order

Run `node --test checkout-server/tests/attribution.test.mjs` (Node 24). All Stripe API
calls are mocked in this test; it verifies genuine math, tag allowlisting,
proof checks, pending vs paid, repeat protection, URL removal and no unauthorized
data.

1. Review privacy compliance for this narrow first-party storage/metadata usage;
   no new third-party trackers are activated. Keep the existing privacy claims
   unchanged unless the owner approves a necessary update.
2. Deploy the updated Worker **before** merging the GitHub Pages frontend.
   The existing Worker URL is healthy but its deployment credential is unavailable
   here, and the Stripe read connector currently requires owner reauthentication.
   The restricted Stripe key needs Checkout Sessions read/write and Promotion
   Codes read; verify access rather than exposing the key. `wrangler.toml` must
   continue keeping existing settings. Keep GIFT25/current prices unchanged.
3. Smoke-test a no-payment checkout from a tagged visit in a test/sandbox setup.
   Confirm the Stripe Session and PaymentIntent contain the correct campaign tags,
   price and code. Use a test-mode payment to prove the signed/verified return
   status, refresh dedupe, missing/invalid proof handling, and pending/unpaid status.
   Never create a real charge just to test.
4. If exposing the new status endpoint, add suitable Worker-level rate limiting
   and monitor Stripe API errors; the endpoint performs a safe Session lookup and
   requires the high-entropy receipt proof, but the public API can be abused by
   repeat invalid requests.
5. Merge the frontend only when the Worker has verified read access. Verify the
   live domain, test current checkout before sending traffic, then update the ad
   destination links with tagged URLs. Do not change old ads' budget automatically.

The existing live Stripe payment integration has passed an earlier no-payment
test of creating an Alice checkout with GIFT25; this draft's Stripe read path and
live confirmed-payment path have **not** been deployed or verified.
