import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export const MIN_PASSWORD_LENGTH = 10;

/**
 * Resets use their own client. The main one (PKCE) can only finish an email link in
 * the browser that asked for it, but people often open the email on another device.
 * Nothing here is stored, so whoever is logged in on this browser is left alone.
 */
const createResetClient = () =>
  createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      flowType: "implicit",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "jampot-password-reset",
    },
  });

export type ResetLink =
  | { status: "ready"; accessToken: string; refreshToken: string }
  | { status: "invalid" }
  | { status: "none" };

/** What the reset email's link carries in the address (after the #). */
export const readResetLink = (href: string): ResetLink => {
  const url = new URL(href);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  if (hash.get("error") || hash.get("error_code") || url.searchParams.get("error")) return { status: "invalid" };

  const accessToken = hash.get("access_token");
  const refreshToken = hash.get("refresh_token");
  if (!accessToken || !refreshToken) return { status: "none" };
  return hash.get("type") === "recovery" ? { status: "ready", accessToken, refreshToken } : { status: "invalid" };
};

const friendlyResetError = (message: string) => {
  const m = message.toLowerCase();
  if (m.includes("different from the old")) return "Choose a password you haven't used on this account before.";
  if (m.includes("email rate limit")) return "We can't send another email right now. Please try again in an hour.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes")) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  if (m.includes("expired") || m.includes("session") || m.includes("jwt")) return "This link has expired. Ask for a new one.";
  return message;
};

/** Returns an error message, or null. Succeeds for unknown emails too, so it can't reveal who has an account. */
export const requestPasswordReset = async (email: string): Promise<string | null> => {
  const { error } = await createResetClient().auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  return error ? friendlyResetError(error.message) : null;
};

/** Sets the new password and logs the account out everywhere. Returns an error message, or null. */
export const setNewPassword = async (
  link: Extract<ResetLink, { status: "ready" }>,
  password: string,
): Promise<string | null> => {
  const client = createResetClient();
  const { data, error: sessionError } = await client.auth.setSession({
    access_token: link.accessToken,
    refresh_token: link.refreshToken,
  });
  if (sessionError) return friendlyResetError(sessionError.message);

  const { error } = await client.auth.updateUser({ password });
  if (error) return friendlyResetError(error.message);

  await client.auth.signOut({ scope: "global" });
  const { data: current } = await supabase.auth.getSession();
  if (current.session && current.session.user.id === data.user?.id) await supabase.auth.signOut({ scope: "local" });
  return null;
};
