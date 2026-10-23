/**
 * Kitchen routing + scheduling logic.
 *
 * Two chefs work in parallel, each owning a station. Every menu category is
 * routed to one of them so the workload splits evenly across an order.
 *
 *   Station A — "Grill & Cold": burgers, sandwiches, garlic bread, eggs,
 *               desserts, and every drink (hot, cold coffee, shakes, coolers).
 *   Station B — "Wok & Fryer": Chinese (noodles/rice/starters), pasta,
 *               fries & munchies, maggi bowls, momos, soups.
 */

export type Station = "A" | "B";

export const STATION_LABEL: Record<Station, string> = {
  A: "Grill & Cold",
  B: "Wok & Fryer",
};

// Category id (or a substring of it) → station. Matched case-insensitively by
// "does the category id/name include this key", so it tolerates DB naming drift.
const STATION_RULES: { key: string; station: Station }[] = [
  // ── Station A ──────────────────────────────────────────────
  { key: "burger", station: "A" },
  { key: "grill", station: "A" },
  { key: "sandwich", station: "A" },
  { key: "garlic", station: "A" },
  { key: "egg", station: "A" },
  { key: "breakfast", station: "A" },
  { key: "hot", station: "A" }, // hot drinks / beverages
  { key: "beverage", station: "A" },
  { key: "coffee", station: "A" },
  { key: "shake", station: "A" },
  { key: "cold-drink", station: "A" },
  { key: "cold_drinks", station: "A" },
  { key: "drinks", station: "A" },
  { key: "mocktail", station: "A" },
  { key: "cooler", station: "A" },
  { key: "mojito", station: "A" },
  { key: "iced", station: "A" },
  { key: "dessert", station: "A" },
  // ── Station B ──────────────────────────────────────────────
  { key: "pasta", station: "B" },
  { key: "chinese", station: "B" },
  { key: "chowmein", station: "B" },
  { key: "noodle", station: "B" },
  { key: "fried-rice", station: "B" },
  { key: "rice", station: "B" },
  { key: "fries", station: "B" },
  { key: "munch", station: "B" },
  { key: "quick", station: "B" }, // quick bites = maggi/fries/munchies
  { key: "maggi", station: "B" },
  { key: "momo", station: "B" },
  { key: "soup", station: "B" },
  { key: "main", station: "B" },
];

/** Route a category to a station. Defaults to the wok (B) for unknowns. */
export const stationForCategory = (category?: string | null): Station => {
  const c = (category ?? "").toLowerCase();
  const hit = STATION_RULES.find((r) => c.includes(r.key));
  return hit ? hit.station : "B";
};

// Rough prep minutes per station for a single item. Cold/assembled items on A
// are quicker than wok/fryer items on B.
const PREP_MINUTES: Record<Station, number> = { A: 5, B: 8 };

export interface KitchenItem {
  category?: string | null;
  /** The station set on the item's category; wins over guessing from the category id. */
  station?: Station;
  quantity: number;
}

export interface KitchenEstimate {
  loadA: number; // minutes queued at station A
  loadB: number; // minutes queued at station B
  /** Order is ready when the busier station finishes (they cook in parallel). */
  etaMinutes: number;
}

/**
 * Estimate how long an order takes. Because the two chefs work simultaneously,
 * the order is ready when the *busier* station clears — not the sum of both.
 * A small base accounts for plating/handover.
 */
export const estimateOrder = (items: KitchenItem[]): KitchenEstimate => {
  let loadA = 0;
  let loadB = 0;
  for (const it of items) {
    const station = it.station ?? stationForCategory(it.category);
    const mins = PREP_MINUTES[station] * Math.max(1, it.quantity);
    if (station === "A") loadA += mins;
    else loadB += mins;
  }
  // Parallel kitchens: take the heavier queue, add a 4-min plating buffer.
  const etaMinutes = Math.max(loadA, loadB) > 0 ? Math.max(loadA, loadB) + 4 : 0;
  return { loadA, loadB, etaMinutes };
};

/**
 * Whether a (possibly scheduled) order should be visible to the kitchen now.
 * Scheduled orders are released exactly one hour before their slot.
 */
export const RELEASE_LEAD_MS = 60 * 60 * 1000;

export const isReleasedToKitchen = (
  scheduledFor: string | null | undefined,
  now: number = Date.now(),
): boolean => {
  if (!scheduledFor) return true; // ASAP orders are always live
  return new Date(scheduledFor).getTime() - RELEASE_LEAD_MS <= now;
};
