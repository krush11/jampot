/**
 * Cafe Timing Rule
 * Daily: 6:30 PM → 1:00 AM (the next morning)
 *
 * Keep in sync with the hours shown in Footer.tsx and LegalPage.tsx.
 */

const OPEN_TIME = 18 * 60 + 30; // 6:30 PM
const CLOSE_TIME = 1 * 60;      // 1:00 AM (next day)

export const isWithinDeliveryWindow = (now: Date = new Date()): boolean => {
  const currentTimeInMinutes = now.getHours() * 60 + now.getMinutes();

  // The window crosses midnight, so it is open from the evening opening time
  // onwards, and again in the small hours until the closing time.
  return currentTimeInMinutes >= OPEN_TIME || currentTimeInMinutes < CLOSE_TIME;
};
