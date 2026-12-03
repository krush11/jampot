import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { readResetLink } from "@/lib/passwordReset";

const page = "https://jampot.example/reset-password";

describe("readResetLink", () => {
  it("shows the request form on an ordinary visit", () => {
    expect(readResetLink(page)).toEqual({ status: "none" });
  });

  it("accepts a reset email's link", () => {
    expect(readResetLink(`${page}#access_token=a&refresh_token=b&type=recovery`)).toEqual({ status: "ready", accessToken: "a", refreshToken: "b" });
  });

  it("refuses expired links and logins that aren't password resets", () => {
    expect(readResetLink(`${page}#error=access_denied&error_code=otp_expired`)).toEqual({ status: "invalid" });
    expect(readResetLink(`${page}#access_token=a&refresh_token=b&type=signup`)).toEqual({ status: "invalid" });
  });
});
