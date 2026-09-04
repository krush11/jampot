/** Public payment configuration injected at build time. A missing or invalid
 * UPI ID disables UPI checkout instead of risking payment to a placeholder. */
export const CAFE_UPI_ID = (import.meta.env.VITE_CAFE_UPI_ID || "").trim();
export const CAFE_UPI_NAME = (import.meta.env.VITE_CAFE_UPI_NAME || "Cafe Jampot").trim();
export const IS_UPI_CONFIGURED = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9._-]{2,}$/.test(CAFE_UPI_ID);

/**
 * Build a UPI "intent" deep link. On a phone this opens the user's UPI app
 * (GPay / PhonePe / Paytm) with the payee and amount pre-filled — they just
 * confirm. On desktop the same string is rendered as a scannable QR.
 *
 * @see https://www.npci.org.in/what-we-do/upi/product-overview (UPI URI spec)
 */
export const buildUpiLink = (params: {
  amount: number;
  note?: string;
}): string => {
  if (!IS_UPI_CONFIGURED) {
    throw new Error("UPI payments are not configured");
  }
  const query = new URLSearchParams({
    pa: CAFE_UPI_ID,
    pn: CAFE_UPI_NAME,
    am: params.amount.toFixed(2),
    cu: "INR",
  });
  if (params.note) query.set("tn", params.note);
  return `upi://pay?${query.toString()}`;
};

/** True on phones, where the upi:// intent link will actually open an app. */
export const isMobileDevice = (): boolean =>
  typeof navigator !== "undefined" &&
  /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent);
