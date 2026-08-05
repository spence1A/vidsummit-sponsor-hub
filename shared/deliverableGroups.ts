/**
 * Groups deliverables under their parent agreement items.
 *
 * Rules (in order):
 * 1. If `d.contractLineItemId` matches an active contract item → use that item.
 * 2. If the link is stale/missing → find the best-matching active item by label
 *    (longest label that is a substring of the deliverable name, case-insensitive).
 * 3. If no match → fall back to an "Other" bucket.
 *
 * One agreement item always renders as exactly one section, even when it
 * contains multiple deliverable cards.
 *
 * No sponsor-specific logic, no hardcoded IDs or category names.
 */

export interface ContractItemRef {
  id: number;
  label: string;
  sortOrder?: number;
}

export interface DeliverableRef {
  id: number;
  name: string;
  contractLineItemId?: number | null;
  [key: string]: unknown;
}

export interface DeliverableGroup {
  /** The contract item id, or 0 for the "Other" fallback bucket */
  contractItemId: number;
  /** Display label for the section header */
  label: string;
  /** Deliverables belonging to this group */
  deliverables: DeliverableRef[];
}

/**
 * Build a label-match score: how many characters of `itemLabel` appear
 * (as a contiguous substring) inside `deliverableName`.
 * Returns 0 if no match.
 */
function labelMatchScore(itemLabel: string, deliverableName: string): number {
  const haystack = deliverableName.toLowerCase();
  const needle = itemLabel.toLowerCase().trim();
  if (!needle) return 0;
  return haystack.includes(needle) ? needle.length : 0;
}

export function groupDeliverables(
  deliverables: DeliverableRef[],
  contractItems: ContractItemRef[]
): DeliverableGroup[] {
  // Build a quick lookup map by id
  const itemById = new Map<number, ContractItemRef>(
    contractItems.map(ci => [ci.id, ci])
  );

  // Sort contract items by sortOrder then id so sections appear in agreement order
  const sortedItems = [...contractItems].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id
  );

  // Accumulate groups in a Map keyed by contractItemId
  const groups = new Map<number, DeliverableGroup>();

  for (const d of deliverables) {
    let resolvedId: number | null = null;

    // Rule 1: valid direct link
    if (d.contractLineItemId && itemById.has(d.contractLineItemId)) {
      resolvedId = d.contractLineItemId;
    } else {
      // Rule 2: best label match among active items
      let bestScore = 0;
      let bestId: number | null = null;
      for (const ci of sortedItems) {
        const score = labelMatchScore(ci.label, d.name);
        if (score > bestScore) {
          bestScore = score;
          bestId = ci.id;
        }
      }
      if (bestId !== null) resolvedId = bestId;
    }

    // Rule 3: fallback bucket (id=0)
    const key = resolvedId ?? 0;
    if (!groups.has(key)) {
      const ci = resolvedId ? itemById.get(resolvedId) : undefined;
      groups.set(key, {
        contractItemId: key,
        label: ci?.label ?? "Other",
        deliverables: [],
      });
    }
    groups.get(key)!.deliverables.push(d);
  }

  // Return groups in agreement-item order, with "Other" at the end
  const ordered: DeliverableGroup[] = [];
  for (const ci of sortedItems) {
    if (groups.has(ci.id)) ordered.push(groups.get(ci.id)!);
  }
  if (groups.has(0)) ordered.push(groups.get(0)!);

  return ordered;
}
