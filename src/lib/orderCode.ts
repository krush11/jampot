export type OrderKind = "food" | "merch";

const prefix: Record<OrderKind, string> = { food: "F", merch: "M" };

/** The short code customers see: F-AB12CD34 for food, M-AB12CD34 for merch. */
export const formatOrderCode = (kind: OrderKind, id: string) => `${prefix[kind]}-${id.slice(0, 8).toUpperCase()}`;

export const foodCode = (id: string) => formatOrderCode("food", id);
export const merchCode = (id: string) => formatOrderCode("merch", id);

/**
 * Reads what a customer typed ("f-ab12cd34", "#M AB12CD34", ...). The prefix says
 * which kind of order it is; without a valid one there is nothing to look up.
 */
export const parseOrderCode = (input: string): { kind: OrderKind; code: string } | null => {
  const clean = input.replace(/[^a-z0-9]/gi, "").toUpperCase();
  const match = /^([FM])([0-9A-F]{8})$/.exec(clean);
  if (!match) return null;
  return { kind: match[1] === "F" ? "food" : "merch", code: `${match[1]}-${match[2]}` };
};

/** What the field can tell the customer while they are still typing. */
export const guessKind = (input: string): OrderKind | null => {
  const first = input.replace(/[^a-z0-9]/gi, "").charAt(0).toUpperCase();
  return first === "F" ? "food" : first === "M" ? "merch" : null;
};
