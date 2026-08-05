import { describe, expect, it } from "vitest";
import { resolveDeadline, daysUntilDeadline } from "../shared/deadlineUtils";

// Helper used in tests
function resolveAllDeadlines(
  deliverables: Array<{ id: number; deadlineAnchorName: string | null; deadlineOffsetDays: number | null }>,
  anchors: Record<string, string>
): (string | null)[] {
  return deliverables.map((d) =>
    d.deadlineAnchorName && d.deadlineOffsetDays != null
      ? resolveDeadline(d.deadlineAnchorName, d.deadlineOffsetDays, anchors)
      : null
  );
}

describe("resolveDeadline", () => {
  const anchors = {
    "Load-In Day 1": "2026-09-28",
    "Event Day 1": "2026-09-30",
  };

  it("returns the anchor date when offset is 0", () => {
    expect(resolveDeadline("Load-In Day 1", 0, anchors)).toBe("2026-09-28");
  });

  it("returns a date before the anchor for negative offsets", () => {
    expect(resolveDeadline("Load-In Day 1", -7, anchors)).toBe("2026-09-21");
  });

  it("returns a date after the anchor for positive offsets", () => {
    expect(resolveDeadline("Event Day 1", 1, anchors)).toBe("2026-10-01");
  });

  it("returns null when anchor is not found", () => {
    expect(resolveDeadline("Unknown Anchor", -7, anchors)).toBeNull();
  });

  it("handles large negative offsets (30 days before)", () => {
    expect(resolveDeadline("Load-In Day 1", -30, anchors)).toBe("2026-08-29");
  });

  it("handles month boundary crossing", () => {
    // Sept 28 - 28 days = Aug 31
    expect(resolveDeadline("Load-In Day 1", -28, anchors)).toBe("2026-08-31");
  });
});

describe("resolveAllDeadlines", () => {
  it("resolves multiple deliverables at once", () => {
    const anchors = { "Load-In Day 1": "2026-09-28" };
    const deliverables = [
      { id: 1, deadlineAnchorName: "Load-In Day 1", deadlineOffsetDays: -14 },
      { id: 2, deadlineAnchorName: "Load-In Day 1", deadlineOffsetDays: -7 },
      { id: 3, deadlineAnchorName: "Load-In Day 1", deadlineOffsetDays: 0 },
    ];
    const results = resolveAllDeadlines(deliverables, anchors);
    expect(results[0]).toBe("2026-09-14");
    expect(results[1]).toBe("2026-09-21");
    expect(results[2]).toBe("2026-09-28");
  });

  it("returns null for deliverables without anchor info", () => {
    const anchors = { "Load-In Day 1": "2026-09-28" };
    const deliverables = [
      { id: 1, deadlineAnchorName: null, deadlineOffsetDays: -7 },
      { id: 2, deadlineAnchorName: "Load-In Day 1", deadlineOffsetDays: null },
    ];
    const results = resolveAllDeadlines(deliverables, anchors);
    expect(results[0]).toBeNull();
    expect(results[1]).toBeNull();
  });
});

describe("daysUntilDeadline", () => {
  it("returns a number for a valid future date", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 10);
    const isoDate = futureDate.toISOString().split("T")[0];
    const days = daysUntilDeadline(isoDate!);
    expect(days).toBeGreaterThanOrEqual(9);
    expect(days).toBeLessThanOrEqual(11);
  });

  it("returns a negative number for past dates", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 5);
    const isoDate = pastDate.toISOString().split("T")[0];
    const days = daysUntilDeadline(isoDate!);
    expect(days).toBeLessThan(0);
  });

  it("returns 0 for today's date", () => {
    const today = new Date().toISOString().split("T")[0]!;
    const days = daysUntilDeadline(today);
    expect(Math.abs(days)).toBeLessThanOrEqual(1);
  });
});
