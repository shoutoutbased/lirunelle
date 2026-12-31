# Ivrit organic landing page — private draft

This is a single product-specific entrance to the existing designer, not another checkout, pricing table or variant canonical. The two existing reel links and all builder URLs stay valid. There are no image additions, route redirects, external tracking IDs, stock claims, or fixed price/discount values.

## Before publishing

- Check current Search Console URL Inspection for both Hebrew query routes, the generic editor and any existing product URL. The Dec 30 alternate-canonical email does not identify affected pages; absence of a public search result is not proof of non-indexing.
- Confirm the existing Hebrew image is approved for this use, current style/finish and shipping copy, and the exact spelling/help path. Inspect current main and reconcile other storefront changes.
- Verify the candidate at 320px and 390px, on desktop, and use its CTA to dry-run the existing Ivrit review (no payment, no hosted Checkout Session). Confirm the price comes from the existing builder and changes correctly at the existing flash cutoff. Inspect the page's tracking against current privacy/consent behavior.
- Remove the draft noindex tag only when the page is ready to be indexed. Add its own URL to the existing sitemap (merge, do not overwrite other sitemap additions), and link to it from a relevant site navigation/editorial entry. Do not add internal UTMs or turn all query variants into distinct canonicals. Coordinate with current storefront owner; do not change price, promo, Worker or checkout.
- Verify the live URL returns HTTP 200, contains substantial product-specific static HTML, and its canonical and Open Graph URLs match. Verify the original Hebrew routes still work, the sitemap contains the URL once, and search inspection can be requested. No guarantee of indexation or sales.

## Draft verification, Dec 31

Static integrity and route-attribute checks passed using copies of current live assets/templates. The proposed URL returned 404 before this draft; current Search Console-selected canonical was not accessible. Real-browser QA could not run in the local executor because Chromium's wrapper exists but its binary is missing. Do not treat mobile layout or checkout as verified; complete the preview and coordinated release checks above before publishing.
