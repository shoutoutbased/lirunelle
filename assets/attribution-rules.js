/* Only brand-owned campaign labels. Never send click IDs, arbitrary text,
   referrers, URLs, contact details or customer-provided information. Add new
   labels here before putting them in ad links. Shared by browser and Worker. */
const ALLOWED = {
  source: ["tiktok", "instagram", "facebook", "google", "x", "email"],
  medium: ["paid_social", "organic_social", "cpc", "email", "referral"],
  campaign: ["alice_signature", "florence_three_fits", "charlotte_bar", "christmas_heist", "evergreen", "valentines", "boxing_day", "builder_design", "daytime_grwm", "gift_vlog", "florence_christmas"],
  content: ["alice_v1", "florence_v1", "charlotte_v1", "anime_v1", "name_v1", "heart_v1", "bar_v1"]
};
export function sanitizeAttribution(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const safe = {};
  for (const key of Object.keys(ALLOWED)) {
    if (typeof value[key] === "string" && ALLOWED[key].includes(value[key])) safe[key] = value[key];
  }
  // Require an unambiguous source and medium before attributing any order.
  return safe.source && safe.medium ? safe : null;
}
