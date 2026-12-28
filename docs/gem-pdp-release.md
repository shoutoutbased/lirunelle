# Gem landing pages (draft, do not merge independently)
Three current fixed MYNSU styles, exact existing SKU/price and supplier photo, existing cart contract. No pricing, stock, promotion, Worker or checkout changes. Supplier photo authorization from the Dec 25 founder email covers owned storefront; verify free Google Shopping display rights separately. Supplier stock was last verified Dec 27; a fresh partner portal check of 10464/10461/10463 is required before release. No stock or availability structured-data claim is made here.
 
Release gates:
- Confirm exact product photos and current stock, no invented GTIN/MPN, reviews, guaranteed shipping, diamond claims. Confirm fixed-item change-of-mind returns policy before configuring Merchant Center; existing 30-day defective/wrong remedy persists and optional 3-day photo report does not shorten it.
- Remove temporary noindex from the three pages only after stock/photo/returns verification. Sitemap links are staged here for that approval; do not deploy sitemap and noindex pages together. Confirm live self-canonical HTTP 200, actual item names/images/prices/checkout/US shipping and inspect Google URL and rich results. Merchant availability is not asserted until stock verified; if no stock, hold/omit from feed.
- Fixed prices unaffected by Jan 2 offer. Any future price change must update existing pricing config+Worker in lockstep and these static PDP/schema prices and feed; browser test asserts config equality.
- After deploy and live verification, update the private Google starter TSV links to the three canonical URLs. Do not submit an expired file. Freeze or remove stale rows if stock/price cannot be maintained.
- Use Merchant Center free listings only. No account creation, submission, publicity, ad spend or deploy is in this PR.
 
Fixture tests use matching health before/after sale expiry, 320/390 viewport, exact existing offers.js cart line, disabled button for mismatched health, no Stripe calls. Run via Playwright and optional CHROMIUM_PATH. 
