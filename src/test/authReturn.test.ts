import { describe, expect, it } from "vitest";
import { isExistingAccount, readAuthReturn } from "@/lib/authReturn";

const site = "https://jampot.example";

describe("readAuthReturn", () => {
  it("ignores ordinary visits and order-tracking links", () => {
    expect(readAuthReturn(`${site}/`)).toBeNull();
    expect(readAuthReturn(`${site}/#menu`)).toBeNull();
    expect(readAuthReturn(`${site}/track?order=F-AB12CD34`)).toBeNull();
    expect(readAuthReturn(`${site}/track?code=F-AB12CD34`)).toBeNull();
  });

  it("recognises a login code", () => {
    expect(readAuthReturn(`${site}/?code=4ac412cb-3537-462f-8c72-82958858db42`)).toEqual({ type: "code" });
  });

  it("explains an expired link, whether the error is in the hash or the query", () => {
    for (const mark of ["#", "?"]) {
      const result = readAuthReturn(`${site}/${mark}error=access_denied&error_code=otp_expired`);
      expect(result).toMatchObject({ type: "error", message: expect.stringContaining("expired") });
    }
  });
});

describe("isExistingAccount", () => {
  it("spots the placeholder Supabase returns for an email that is already registered", () => {
    expect(isExistingAccount({ identities: [] })).toBe(true);
    expect(isExistingAccount({ identities: [{}] })).toBe(false);
    expect(isExistingAccount(null)).toBe(false);
  });
});
