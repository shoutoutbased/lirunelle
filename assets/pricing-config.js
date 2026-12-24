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
  /* Styles sold at the engraved price. Josh approved $99 for the bars, disc,
     square and heart on Dec 24 and asked me to price the rest; these others
     are my proposal at the same $99 while he reviews them. */
  pricedStyles: ["horizontal-bar", "vertical-bar", "disc", "square", "heart",
    "birthstone-bar", "hebrew-name", "name-necklace", "name-birthstone",
    "heart-pendant", "coin-pendant", "rectangle-pendant", "vertical-bar-pendant",
    "heart-keychain", "coin-keychain", "rectangle-keychain", "vertical-bar-keychain"],
  styleNames: {
    "horizontal-bar": "Horizontal bar necklace",
    "vertical-bar": "Vertical bar necklace",
    "disc": "Disc necklace",
    "square": "Square necklace",
    "heart": "Heart necklace",
    "birthstone-bar": "Horizontal bar with birthstone",
    "hebrew-name": "Hebrew name necklace",
    "name-necklace": "Name necklace",
    "name-birthstone": "Name necklace with birthstone",
    "heart-pendant": "Heart pendant",
    "coin-pendant": "Coin pendant",
    "rectangle-pendant": "Rectangle pendant",
    "vertical-bar-pendant": "Vertical bar pendant",
    "heart-keychain": "Heart keychain",
    "coin-keychain": "Coin keychain",
    "rectangle-keychain": "Rectangle keychain",
    "vertical-bar-keychain": "Vertical bar keychain"
  }
};
