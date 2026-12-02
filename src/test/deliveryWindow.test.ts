import { describe, expect, it } from "vitest";
import { isWithinDeliveryWindow } from "@/lib/deliveryWindow";

// Local-time constructor: (year, monthIndex, day, hour, minute)
const at = (day: number, hour: number, minute = 0) => new Date(2026, 9, day, hour, minute);

describe("isWithinDeliveryWindow (daily 7:00 pm - 3:00 am)", () => {
  it("is closed during the day", () => {
    expect(isWithinDeliveryWindow(at(21, 12))).toBe(false);
    expect(isWithinDeliveryWindow(at(21, 18, 59))).toBe(false);
  });

  it("opens at 7:00 pm", () => {
    expect(isWithinDeliveryWindow(at(21, 19, 0))).toBe(true);
    expect(isWithinDeliveryWindow(at(21, 23, 59))).toBe(true);
  });

  it("stays open past midnight and closes at 3:00 am", () => {
    expect(isWithinDeliveryWindow(at(22, 0, 0))).toBe(true);
    expect(isWithinDeliveryWindow(at(22, 2, 59))).toBe(true);
    expect(isWithinDeliveryWindow(at(22, 3, 0))).toBe(false);
    expect(isWithinDeliveryWindow(at(22, 4, 0))).toBe(false);
  });

  it("applies the same hours every day of the week, including Sunday and Monday", () => {
    // 2026-10-18 is a Sunday; 2026-10-19 is a Monday.
    for (const day of [18, 19, 20, 21, 22, 23, 24]) {
      expect(isWithinDeliveryWindow(at(day, 20))).toBe(true);
      expect(isWithinDeliveryWindow(at(day, 12))).toBe(false);
    }
  });
});
