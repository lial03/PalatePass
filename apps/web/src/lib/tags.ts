/**
 * Curated starter vocabulary for rating tags. Users can add their own, and
 * community-popular tags from the API are merged in at runtime.
 */
export const SUGGESTED_TAGS = [
  "cozy",
  "date night",
  "affordable",
  "spicy",
  "fast service",
  "great service",
  "hidden gem",
  "worth the hype",
  "group friendly",
  "vegetarian friendly",
  "great drinks",
  "outdoor seating",
  "late night",
  "family friendly",
  "romantic",
  "lively",
] as const;

export const MAX_TAGS_PER_RATING = 10;

export function normalizeTag(raw: string) {
  return raw.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 40);
}
