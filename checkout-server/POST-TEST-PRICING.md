# Draft: post-ad-test price release (not live)

Do not merge or deploy this draft while an active advertisement promises GIFT25
or the prior price. That offer and the current live site's prices stay untouched.

This is stacked on the verified-attribution draft; first complete and release
that draft with its own Worker/Stripe testing. This pricing branch additionally
proposes a new price version and a smaller genuine automatic quantity discount.
All single-piece prices are the actual list price; no invented prior price,
single-item markdown or sale countdown is displayed. The discount is 10% when
two pieces are purchased, 15% when three or more are purchased; one discount
applies and the cart shows the exact amount.

## Before proceeding

1. Confirm the current promotion is over and approve the new prices for the
   next campaign. Allow a fair transition for shoppers who already saw or
   were promised GIFT25, including already-open Stripe sessions.
2. Verify actual landed cost per SKU against a specific fulfilled supplier-order
   benchmark privately. Model item, shipping, branding, payment fees, returns,
   and acquisition cost without assuming welcome or packaging subsidies repeat.
   Validate the break-even CAC on each advertised item before committing spend;
   do not extrapolate one supplier order to different styles. Review the proposed
   table in assets/pricing-config.js and checkout-server/worker.js. All 17
   styles are synchronized; cable/box remain included, figaro/paperclip still
   cost $10 more, keychains stay plated only, and supplier-confirmed fonts and
   picture-only restrictions are unchanged.
3. In Stripe, create/verify a genuine 10%-off coupon and active MULTI10 promo
   tied to that coupon; verify the existing MULTI15 references an active true
   15% coupon. Both coupons must be applicable to the store's dynamic price
   line items (not restricted to unrelated products). Do not deactivate the
   current GIFT25 or MULTI20 offers while campaigns remain live. No Stripe
   discounts, prices, gift cards or payment links have been created/changed
   in this draft.
4. Give the restricted checkout key read access to Checkout Sessions,
   Promotion Codes and Coupons and write access to Checkout Sessions, as
   narrowly scoped as possible. Keep the key out of Git. Confirm the actual
   Stripe coupon percent, validity, currency and checkout total using a
   test-mode checkout flow. Use the owner's separate Stripe test account/key
   in a non-live Worker environment; don't switch a live key or charge a
   real card to test.
5. Existing gift cards remain valid for the originally promised eligible
   pieces and finishes, regardless of the new prices. This branch pauses
   **new** gift-card purchases on the homepage; keep old redemptions open.
   Before cutover, deactivate the old $74 Stripe purchase link for new sales
   after honoring existing customer purchases/in-flight sessions. If the owner
   wants to resume gift-card sales covering every new style with a cable/box
   chain, create and verify a new $89 Stripe Payment Link, update the gift
   price/link and language together, and verify the emailed receipt and
   redemption. Never merely relabel the old $74 Stripe link as $89.

## Coordinated deployment

The Pages and Worker releases cannot be applied atomically. Do not deploy either
one alone without coordinating the other. Use a planned quiet period:

- Establish the previous verified Worker deployment as a rollback target and
  ensure new Stripe coupon configuration and the gift-card transition are ready.
- Deploy this Worker (pricing_version: post-holiday-v1). Verify /health version
  and test checkout without charging any real card. A stale storefront request
  is rejected rather than charged a price different from its displayed total.
- Merge/deploy the matching Pages branch immediately. The browser includes the
  price version, checks the Stripe amount/version response, and will not send a
  shopper to a mismatched checkout even if Pages and the Worker are out of sync.
  If either deployment or verification fails, roll back the Worker and Pages
  together to the prior matching release.
- Smoke-test the live site from a fresh mobile page: Alice $59 plated / $79
  sterling; two mixed items $59+$32 = $91 before 10% discount = $81.90;
  three $59 items = $177 before 15% discount = $150.45. Verify receipt tags.
  Test the checkout link/total without a live charge. Confirm cart/preview and
  the actual Stripe amounts match. Only then send paid traffic.

Worker safeguards: missing/mismatched coupon or amount fails closed before a
customer can be sent to an unexpected price, and old/manual codes are not
silently accepted. Stripe API errors have a customer-friendly retry or refresh
message. The future pricing table maintains the existing SKU/metal/chain/font
structure; it does not change supplier variants.

Tests: `node --test checkout-server/tests/*.test.mjs`. The tests are offline
Stripe mocked tests, not proof of a live deployment. They exercise all 17 styles,
both metals where available, premium chain pricing, multi-buy coupon validity,
missing/wrong coupon, actual amount mismatch, stale versions, and attribution
receipt behavior. No live payment, Stripe settings, coupon creation or Pages
deployment has been performed for this branch.
