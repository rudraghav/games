/** Highest total first. Equal totals share a rank and keep the order they came in. */
export function rankByTotal<T extends { total: number }>(
  rows: readonly T[],
): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.total - a.total);
  return sorted.map((row) => ({
    ...row,
    rank: sorted.findIndex((other) => other.total === row.total) + 1,
  }));
}
