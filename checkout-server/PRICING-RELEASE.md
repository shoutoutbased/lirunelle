# Coordinated flash renewal, one fixed 24-hour window

- Maintain current regular prices and product availability; 50% off eligible necklaces/pendants, 35% on eligible sterling Figaro or paperclip chains, 40% off eligible keychains. The separate manually entered coupon is eligible-only, never advertised or auto-applied, and never stacks. Initials launch-price and paused MYNSU pieces remain excluded.
- Fixed window: 2026-12-27T17:05:00.000Z to 2026-12-28T17:05:00.000Z. Confirm both surfaces well before start or revise the single window before any activation. No rolling resets.
- Run `node checkout-server/pricing.test.cjs`; mock Stripe only. Review exact current main; preserve unrelated edits.
- Deploy Worker first, preserving its configured bindings. Verify explicit v6 health with exact schedule, manual_promo true, initials live true, MYNSU false, regular-price phase. v5 health and ordinary quotes remain compatible only during the expired-sale gap. Old v5 declines after the new start and must refresh. Do not use a frontend-only timer.
- After Worker is confirmed, deploy matching Pages. Verify fresh asset refs on all affected pages, including cart. Check regular price, manually entered coupon, then automatic flash winning and exact countdown from the shared time. No payment. Test wrong expected cents returns 400 before Stripe.
- At cutoff verify the banner and discounted labels disappear, no automatic flash remains, regular and multi-buy remain available, and the manual coupon works only if explicitly entered. No extension without a new user-approved genuine window.
