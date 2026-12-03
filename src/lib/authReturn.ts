export type AuthReturn = { type: "error"; message: string } | { type: "code" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What an email link (confirmation, reset) brought back in the address, or null for an ordinary visit. */
export const readAuthReturn = (href: string): AuthReturn | null => {
  const url = new URL(href);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  const get = (key: string) => hash.get(key) ?? url.searchParams.get(key);

  if (get("error") || get("error_code")) {
    return {
      type: "error",
      message:
        get("error_code") === "otp_expired"
          ? "This email link has expired or was already used. Try logging in; if that doesn't work, sign up again for a new link."
          : "This email link didn't work. Try logging in, or sign up again for a new link.",
    };
  }
  return UUID.test(url.searchParams.get("code") ?? "") ? { type: "code" } : null;
};

/**
 * With email confirmation on, Supabase answers a sign-up for an existing email with a
 * placeholder user that has no identities, and sends no email.
 */
export const isExistingAccount = (user: { identities?: unknown[] } | null): boolean =>
  Boolean(user && user.identities && user.identities.length === 0);
