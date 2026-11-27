/** "350 m", "2.4 km", "18 km": the same everywhere a distance is shown. */
export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

/** Scores are always shown with one decimal (8.0, 9.5). */
export function formatScore(score: number): string {
  return score.toFixed(1);
}
