import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isExistingAccount } from "@/lib/authReturn";
import type { Tables } from "@/integrations/supabase/types";

export type Profile = Tables<"profiles">;

interface CustomerAuthValue {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  /** Create an account with email + password (+ optional name). */
  /** `confirmEmail` is true when the account exists but must be confirmed from the email before logging in. */
  signUp: (email: string, password: string, name?: string) => Promise<{ error: string | null; confirmEmail: boolean }>;
  /** Log in with email + password. */
  signIn: (email: string, password: string) => Promise<string | null>;
  /** Re-fetch the profile (e.g. after placing an order). */
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

/** Supabase's messages, reworded for customers. */
const friendlyAuthMessage = (message: string) => {
  const m = message.toLowerCase();
  if (m.includes("email not confirmed")) return "Please confirm your email first: open the link we sent you, then log in.";
  if (m.includes("invalid login credentials")) return "Wrong email or password.";
  if (m.includes("already registered") || m.includes("already been registered")) return "An account already exists for this email. Log in instead.";
  // Supabase's built-in mailer sends only a few emails an hour per project.
  if (m.includes("email rate limit")) return "We can't send another confirmation email right now. Please try again in an hour.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Please wait a few minutes and try again.";
  return message;
};

const CustomerAuthContext = createContext<CustomerAuthValue | undefined>(undefined);

export const CustomerAuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (userId: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    setProfile(data ?? null);
  }, []);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      setLoading(false);
      if (u) setTimeout(() => loadProfile(u.id), 0);
      else setProfile(null);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      const u = session?.user ?? null;
      setUser(u);
      setLoading(false);
      if (u) loadProfile(u.id);
    });

    return () => subscription.unsubscribe();
  }, [loadProfile]);

  const signUp = useCallback(
    async (email: string, password: string, name?: string) => {
      if (password.length < 10) return { error: "Use at least 10 characters for your password.", confirmEmail: false };
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          // The confirmation link brings the customer back to this site.
          emailRedirectTo: `${window.location.origin}/`,
          data: { account_type: "customer", ...(name ? { full_name: name.trim() } : {}) },
        },
      });
      if (error) return { error: friendlyAuthMessage(error.message), confirmEmail: false };

      if (isExistingAccount(data.user)) return { error: friendlyAuthMessage("already registered"), confirmEmail: false };

      // With email confirmation ON there is no session yet: the account exists and
      // the customer has to click the link in their email before they can log in.
      // The name is saved on the profile by the sign-up metadata trigger.
      if (!data.session) return { error: null, confirmEmail: true };

      // Save the chosen name onto the profile.
      if (name?.trim()) {
        const { data: sess } = await supabase.auth.getSession();
        const uid = sess.session?.user.id;
        if (uid) {
          await supabase
            .from("profiles")
            .update({ full_name: name.trim() })
            .eq("id", uid);
        }
      }
      return { error: null, confirmEmail: false };
    },
    [],
  );

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return error ? friendlyAuthMessage(error.message) : null;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) await loadProfile(user.id);
  }, [user, loadProfile]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <CustomerAuthContext.Provider
      value={{ user, profile, loading, signUp, signIn, refreshProfile, signOut }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
};

export const useCustomerAuth = (): CustomerAuthValue => {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) {
    throw new Error("useCustomerAuth must be used within a CustomerAuthProvider");
  }
  return ctx;
};
