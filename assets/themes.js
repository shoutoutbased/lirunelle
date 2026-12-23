/* Seasonal theme configuration.
   To re-theme the store for another holiday, change ACTIVE_THEME below
   (or preview any theme with ?theme=<key> in the URL).
   Each theme sets colors, hero copy, announcement text, the occasion date
   for the countdown, and a decorative motif drawn with CSS/SVG. */
window.STORE_THEMES = {
  valentines: {
    label: "Valentine's Day",
    occasion: "Valentine's Day",
    occasionDate: "2027-02-14",          // Sunday
    occasionDateLabel: "Sunday, February 14, 2027",
    deliverByLabel: "Saturday, February 13, 2027",
    announce: "Valentine's Day collection · Sunday, February 14, 2027",
    heroEyebrow: "The Valentine's Edit",
    heroTitle: "Say it with something that lasts.",
    heroText: "Lab-grown diamond pendants and personalized engraved jewelry, chosen for Valentine's Day and made to be kept.",
    heroCta: "Shop the Valentine's Edit",
    countdownLabel: "Valentine's Day is",
    motif: "heart",
    colors: {
      bg: "#fbf6f2", surface: "#ffffff", ink: "#2b1d22", muted: "#6f5a60",
      accent: "#8e2f45", accentDark: "#6c2134", accentSoft: "#f4dde1",
      gold: "#b08d57", line: "#eadcd8", heroFrom: "#f8e6e6", heroTo: "#fbf6f2"
    }
  },
  mothersday: {
    label: "Mother's Day",
    occasion: "Mother's Day",
    occasionDate: "2027-05-09",          // second Sunday in May
    occasionDateLabel: "Sunday, May 9, 2027",
    deliverByLabel: "[Delivery-by date TBD]",
    announce: "Mother's Day collection · Sunday, May 9, 2027",
    heroEyebrow: "The Mother's Day Edit",
    heroTitle: "For the one who gave you everything.",
    heroText: "Pendants and personalized engraved jewelry for Mother's Day.",
    heroCta: "Shop the Mother's Day Edit",
    countdownLabel: "Mother's Day is",
    motif: "bloom",
    colors: {
      bg: "#faf7f4", surface: "#ffffff", ink: "#2a2622", muted: "#6b625b",
      accent: "#9a6a7a", accentDark: "#7a5060", accentSoft: "#f1e3e6",
      gold: "#b59a6a", line: "#e8e0d8", heroFrom: "#f3e8ea", heroTo: "#faf7f4"
    }
  },
  anniversary: {
    label: "Anniversaries",
    occasion: "your anniversary",
    occasionDate: null,                  // personal date; countdown hidden unless set
    occasionDateLabel: "",
    deliverByLabel: "[Delivery-by date TBD]",
    announce: "Anniversary gifts, any time of year",
    heroEyebrow: "The Anniversary Edit",
    heroTitle: "Mark the years, beautifully.",
    heroText: "Pendants and personalized engraved jewelry for anniversaries.",
    heroCta: "Shop the Anniversary Edit",
    countdownLabel: "",
    motif: "rings",
    colors: {
      bg: "#f8f6f2", surface: "#ffffff", ink: "#1f2230", muted: "#5f6270",
      accent: "#2f3a5f", accentDark: "#222b48", accentSoft: "#e3e6ef",
      gold: "#b08d57", line: "#e2dfd8", heroFrom: "#e9e6df", heroTo: "#f8f6f2"
    }
  },
  christmas: {
    label: "Christmas",
    occasion: "Christmas",
    occasionDate: "2027-12-25",
    occasionDateLabel: "Saturday, December 25, 2027",
    deliverByLabel: "[Delivery-by date TBD]",
    announce: "Christmas collection · Saturday, December 25, 2027",
    heroEyebrow: "The Christmas Edit",
    heroTitle: "Gifts worth unwrapping slowly.",
    heroText: "Pendants and personalized engraved jewelry for Christmas.",
    heroCta: "Shop the Christmas Edit",
    countdownLabel: "Christmas is",
    motif: "star",
    colors: {
      bg: "#f7f6f2", surface: "#ffffff", ink: "#1d2420", muted: "#5b655e",
      accent: "#1f4d3a", accentDark: "#153728", accentSoft: "#dde8e1",
      gold: "#b8935a", line: "#dfe2db", heroFrom: "#e3ebe5", heroTo: "#f7f6f2"
    }
  },
  everyday: {
    label: "Everyday",
    occasion: "",
    occasionDate: null,
    occasionDateLabel: "",
    deliverByLabel: "",
    announce: "Fine jewelry for every occasion",
    heroEyebrow: "The Collection",
    heroTitle: "Jewelry for the moments that matter.",
    heroText: "Lab-grown diamond pendants and personalized engraved jewelry.",
    heroCta: "Shop the collection",
    countdownLabel: "",
    motif: "rings",
    colors: {
      bg: "#faf9f7", surface: "#ffffff", ink: "#22201e", muted: "#66615c",
      accent: "#3a3430", accentDark: "#26221f", accentSoft: "#ece8e3",
      gold: "#b08d57", line: "#e4e0da", heroFrom: "#efebe6", heroTo: "#faf9f7"
    }
  }
};
window.ACTIVE_THEME = "valentines";
