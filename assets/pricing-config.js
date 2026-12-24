/* ============================================================
   PRICING CONFIG — prices approved by Josh on Dec 23, 2026.
   See PRICING-PROPOSAL.md for the math. Change values here only.
   ============================================================ */
window.PRICING = {
  status: "approved",            // approved Dec 23, 2026
  statusLabel: "",
  currency: "USD",
  products: {
    engraved: { name: "Personalized Engraved Necklace", price: 99 }
  },
  /* Styles sold at the engraved price. Approved by Josh on Dec 24, 2026:
     Jeweliful charges the same for these as for the horizontal bar. */
  /* CHECKOUT — Stripe Payment Links. Paste each link Josh creates in Stripe
     (they start with https://buy.stripe.com/). While a link is empty, its
     button stays off and the site says ordering is not open yet.
     orderEmail is where gift card redemptions are sent. */
  checkout: {
    necklaceLink: "",
    giftCardLink: "",
    orderEmail: ""
  },
  pricedStyles: ["horizontal-bar", "vertical-bar", "disc", "square", "heart"],
  styleNames: {
    "horizontal-bar": "Horizontal bar necklace",
    "vertical-bar": "Vertical bar necklace",
    "disc": "Disc necklace",
    "square": "Square necklace",
    "heart": "Heart necklace"
  }
};
