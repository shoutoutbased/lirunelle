# Intro pricing rollout (draft, do not deploy frontend alone)

- Draft price table and automatic GIFT25 offer with a proposed synchronized January 3, 2027 11:59 PM ET cutoff. Reapprove the actual price table and cutoff before release; do not deploy after the cutoff without a revised date agreed by owner. The top deadline label and cart countdown render only after /health confirms the exact matching deployed deadline/version and uses a single UTC timestamp (Jan 4 at 05:00 UTC, the midnight following Jan 3 ET), with no per-customer reset. Existing valid Stripe checkout sessions started before cutoff honor their quoted amounts.
- GIFT25 applies automatically to approved personalized jewelry while active. Gift cards excluded; existing redemptions honored. One offer per order. MYNSU is fully paused, including public preview and direct Worker checkout. Source and assets are preserved.
- Frontend and checkout Worker share pricing_version 2027-intro-v3-countdown. Both reject mismatched quotes. No old payment links are used. Old browsers fail closed once the Worker is updated; a new frontend against old Worker also refuses the redirect.
- New gift card sales closed in live storefront; the specific $74 Stripe payment link was deactivated. Existing gift card redemption and original rights remain available; never re-enable new card sales as part of pricing release.

## Verification before release

1. Run `node checkout-server/pricing.test.cjs` (no network/credentials).
2. Confirm the real Cloudflare Worker deployment access and deployment mechanism separately from GitHub Pages. The repo has `checkout-server/wrangler.toml`, but no tracked Worker deploy workflow. Do not assume merging deploys the Worker.
3. Use a staging/preview Worker with Stripe **test-mode** restricted key, never live payments. Verify every product, mixed carts, GIFT25, invalid code, before/after expiry and that Stripe Checkout matches website on mobile. Confirm test sessions only; do not submit live payments. Check product selection, fonts, 3D builder review and cart behavior. No secret is committed.
4. Coordinate paid traffic and short maintenance window while deploying both; deploy Worker then publish frontend immediately, because old clients will fail closed during version mismatch. Wait for Pages cache and check live `/health` reports `pricing_version: "2027-intro-v3-countdown"`. Check public storefront version and sample real quote (no live purchase). Keep GIFT25 ads paused if the release cannot maintain offer/checkout consistency. Roll back both versions together if necessary.
5. At cutoff check the banner and sale prices disappeared, stale code rejected and standard-price checkout accepted. Keep code known to the site for user-facing expired-code explanation; do not extend deadline automatically. The non-stacking personalized multi-buy offer remains.

No pricing changes to external channels, and no new Stripe promotions, payments or expenditures created by this PR.

Winter editorial cover and explicit builder Next controls are reconciled from production; expiry restores the original idle preview and hides the sale-specific cover. No claim of an end time appears unless live Worker confirms exact deadline/version.
