export type RatingCounts = { high: number; medium: number; critical: number };

/** Count debtors per payment rating; rows without a rating are ignored. */
export function countRatings(ratings: Array<string | undefined>): RatingCounts {
  const counts: RatingCounts = { high: 0, medium: 0, critical: 0 };
  for (const r of ratings) {
    if (r === "high" || r === "medium" || r === "critical") counts[r]++;
  }
  return counts;
}
