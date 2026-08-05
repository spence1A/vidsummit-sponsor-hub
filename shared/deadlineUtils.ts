/**
 * Deadline resolution utility.
 * All deadlines are stored as offsets (days) from a named anchor date.
 * This module resolves those offsets to calendar dates given a map of anchor → date.
 */

export interface AnchorMap {
  [anchorName: string]: string; // anchorName → ISO date string "YYYY-MM-DD"
}

/**
 * Resolve a deadline offset to a calendar date.
 * @param anchorName  Named anchor, e.g. "Load-In Day 1"
 * @param offsetDays  Negative = before anchor, 0 = anchor day, positive = after
 * @param anchors     Map of anchor name → ISO date
 * @returns ISO date string or null if anchor not found
 */
export function resolveDeadline(
  anchorName: string,
  offsetDays: number,
  anchors: AnchorMap
): string | null {
  const anchorDate = anchors[anchorName];
  if (!anchorDate) return null;

  const date = new Date(anchorDate + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().split("T")[0];
}

/**
 * Format a resolved ISO date for display (e.g. "Mon, Aug 24, 2026").
 */
export function formatDeadlineDate(isoDate: string): string {
  const date = new Date(isoDate + "T00:00:00Z");
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Returns the number of days until a deadline from today (negative = overdue).
 */
export function daysUntilDeadline(isoDate: string): number {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const deadline = new Date(isoDate + "T00:00:00Z");
  return Math.round((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Build a human-readable label for a deadline offset.
 * e.g. offsetDays=-35, anchorName="Load-In Day 1" → "35 days before Load-In Day 1"
 */
export function offsetLabel(offsetDays: number, anchorName: string): string {
  if (offsetDays === 0) return `On ${anchorName}`;
  if (offsetDays < 0) return `${Math.abs(offsetDays)} days before ${anchorName}`;
  return `${offsetDays} days after ${anchorName}`;
}
