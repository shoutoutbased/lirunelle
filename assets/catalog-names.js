/* Display-only editorial catalog names. Canonical product IDs, PRICING
   styleNames, supplier names and SKUs stay untouched for fulfillment. */
(function () {
  var names = Object.freeze({
    "name-necklace": "Muse Name",
    "name-birthstone": "Celeste Name",
    "hebrew-name": "Ivrit Hebrew Name",
    "heart": "Amour Heart",
    "heart-pendant": "Amour Pendant",
    "heart-keychain": "Amour Keychain",
    "two-initial-disc": "Duo Initials",
    "disc": "Halo Disc",
    "coin-pendant": "Heirloom Coin",
    "coin-keychain": "Heirloom Keychain",
    "square": "Forma Square",
    "rectangle-pendant": "Slate Pendant",
    "rectangle-keychain": "Slate Keychain",
    "horizontal-bar": "Line Bar",
    "birthstone-bar": "Celeste Bar",
    "vertical-bar": "Verse Bar",
    "vertical-bar-pendant": "Verse Pendant",
    "vertical-bar-keychain": "Verse Keychain",
    "mynsu-truelove": "Devotion Heart",
    "mynsu-inseparabile": "Entwined Hearts",
    "mynsu-endear": "Amity Heart",
    "mynsu-heaven": "Cherub Heart",
    "mynsu-lullaby": "Luna Crescent",
    "mynsu-romantic-token": "Éclat Solitaire"
  });
  var featured = Object.freeze(["name-necklace","hebrew-name","two-initial-disc","mynsu-truelove","mynsu-romantic-token"]);
  window.LirunelleCatalog = {
    name: function (id, fallback) { return Object.prototype.hasOwnProperty.call(names, id) ? names[id] : (fallback || id); },
    featured: function (id) { return featured.indexOf(id) !== -1; }
  };
})();
