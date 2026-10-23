import { describe, expect, it } from "vitest";
import { foodCode, guessKind, merchCode, parseOrderCode } from "@/lib/orderCode";

const id = "ab12cd34-0000-4000-8000-000000000000";

describe("order codes", () => {
  it("prefixes food with F and merch with M", () => {
    expect(foodCode(id)).toBe("F-AB12CD34");
    expect(merchCode(id)).toBe("M-AB12CD34");
  });

  it("reads codes however the customer types them", () => {
    expect(parseOrderCode("f-ab12cd34")).toEqual({ kind: "food", code: "F-AB12CD34" });
    expect(parseOrderCode("#M AB12CD34")).toEqual({ kind: "merch", code: "M-AB12CD34" });
    expect(parseOrderCode("  m-ab12cd34 ")).toEqual({ kind: "merch", code: "M-AB12CD34" });
  });

  it("rejects codes without a valid prefix or with the wrong length", () => {
    expect(parseOrderCode("AB12CD34")).toBeNull();
    expect(parseOrderCode("X-AB12CD34")).toBeNull();
    expect(parseOrderCode("F-AB12CD3")).toBeNull();
    expect(parseOrderCode("F-AB12CD3Z")).toBeNull();
  });

  it("guesses the kind from the first letter while typing", () => {
    expect(guessKind("f-")).toBe("food");
    expect(guessKind("#m")).toBe("merch");
    expect(guessKind("")).toBeNull();
    expect(guessKind("x")).toBeNull();
  });
});
