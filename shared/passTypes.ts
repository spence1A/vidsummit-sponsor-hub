/**
 * Shared pass-type resolver.
 * Single source of truth for pass type labels, ordering, and display helpers.
 * Used by both admin SponsorDetail and sponsor Dashboard.
 */

export interface PassTypeDefinition {
  value: string;
  label: string;
  /** Lower = shown first in grouped lists when no agreement ordering is available */
  sortOrder: number;
}

/** Well-known pass types with stable labels and sort order */
export const KNOWN_PASS_TYPES: PassTypeDefinition[] = [
  { value: "vip_ticket",        label: "VIP Ticket",          sortOrder: 0 },
  { value: "general_admission", label: "General Admission",   sortOrder: 1 },
  { value: "virtual",           label: "Virtual Pass",        sortOrder: 2 },
  { value: "staff_badge",       label: "Staff Badge",         sortOrder: 3 },
];

/**
 * Maps itemCategory values (from contract_line_items) to passType values (in pass_list_entries).
 * Mirrors the server-side hardcodedTicketPassTypeMap so the frontend can compute allocations
 * without an extra round-trip.
 */
export const CATEGORY_TO_PASS_TYPE: Record<string, string> = {
  ga_tickets:     "general_admission",
  vip_tickets:    "vip_ticket",
  vip_upgrade:    "vip_ticket",
  virtual_passes: "virtual",
  staff_badge:    "staff_badge",
};

/** Categories that represent ticket/pass allocations */
export const TICKET_CATEGORIES = new Set([
  ...Object.keys(CATEGORY_TO_PASS_TYPE),
  "custom", // custom items can also be pass types
]);

/**
 * Resolve a pass type key to a human-readable label.
 * Falls back to a title-cased version of the key for custom/catalog-driven types.
 */
export function resolvePassTypeLabel(passType: string): string {
  const known = KNOWN_PASS_TYPES.find(p => p.value === passType);
  if (known) return known.label;
  return passType
    .replace(/_/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Sort order for a pass type — unknown types sort after all known types.
 */
export function passTypeSortOrder(passType: string): number {
  const known = KNOWN_PASS_TYPES.find(p => p.value === passType);
  return known?.sortOrder ?? 9999;
}

export interface PassAllocation {
  passType: string;
  label: string;
  /** Agreement item label (used as the group heading) */
  agreementLabel: string;
  /** Quantity from the contract line item */
  allocated: number;
  /** Sort position derived from the agreement item's position in the contract */
  agreementSortOrder: number;
}

/**
 * Derive per-passType allocations from the sponsor's contract line items.
 * Returns one entry per ticket-type contract item, in agreement order.
 * Items with itemCategory "custom" use their label as the passType key.
 */
export function derivePassAllocations(
  contractItems: Array<{
    id: number;
    itemCategory: string;
    label: string;
    quantity: number;
    sortOrder?: number | null;
  }>,
): PassAllocation[] {
  const result: PassAllocation[] = [];

  contractItems.forEach((item, idx) => {
    const cat = item.itemCategory;
    if (!TICKET_CATEGORIES.has(cat)) return;

    const passType = CATEGORY_TO_PASS_TYPE[cat]
      ?? item.label.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");

    result.push({
      passType,
      label: resolvePassTypeLabel(passType),
      agreementLabel: item.label,
      allocated: item.quantity ?? 0,
      agreementSortOrder: item.sortOrder ?? idx,
    });
  });

  result.sort((a, b) => a.agreementSortOrder - b.agreementSortOrder);
  return result;
}

/**
 * Group an array of pass rows by passType, optionally ordered by agreement items.
 * When allocations are provided, groups follow agreement order and include allocation data.
 * Unknown pass types (no matching allocation) are appended at the end.
 */
export function groupPassRowsByType<T extends { passType: string }>(
  rows: T[],
  allocations?: PassAllocation[],
): Array<{
  passType: string;
  label: string;
  agreementLabel: string;
  allocated: number;
  rows: T[];
}> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const key = row.passType || "general_admission";
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(row);
  }

  if (allocations && allocations.length > 0) {
    const seen = new Set<string>();
    const groups: Array<{ passType: string; label: string; agreementLabel: string; allocated: number; rows: T[] }> = [];

    for (const alloc of allocations) {
      if (seen.has(alloc.passType)) continue;
      seen.add(alloc.passType);
      groups.push({
        passType: alloc.passType,
        label: alloc.label,
        agreementLabel: alloc.agreementLabel,
        allocated: alloc.allocated,
        rows: map.get(alloc.passType) ?? [],
      });
    }

    // Append orphaned pass types (exist in rows but have no allocation)
    for (const [passType, typeRows] of Array.from(map.entries())) {
      if (!seen.has(passType)) {
        groups.push({
          passType,
          label: resolvePassTypeLabel(passType),
          agreementLabel: resolvePassTypeLabel(passType),
          allocated: 0,
          rows: typeRows,
        });
      }
    }

    return groups;
  }

  // Fallback: sort by known sort order
  return Array.from(map.entries())
    .sort(([a], [b]) => passTypeSortOrder(a) - passTypeSortOrder(b))
    .map(([passType, typeRows]) => ({
      passType,
      label: resolvePassTypeLabel(passType),
      agreementLabel: resolvePassTypeLabel(passType),
      allocated: 0,
      rows: typeRows,
    }));
}
