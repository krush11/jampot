import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Profile = Tables<"profiles">;

/** Loyalty points earned per ₹100 spent. */
export const POINTS_PER_100 = 4;

interface CustomerAuthValue {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  /** Create an account with email + password (+ optional name). */
  signUp: (email: string, password: string, name?: string) => Promise<string | null>;
  /** Log in with email + password. */
  signIn: (email: string, password: string) => Promise<string | null>;
  /** Re-fetch the profile (e.g. after placing an order). */
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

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
      if (password.length < 10) return "Use at least 10 characters for your password.";
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { account_type: "customer", ...(name ? { full_name: name.trim() } : {}) } },
      });
      if (error) return error.message;

      // If email confirmation is OFF, signUp returns a session straight away.
      // If it didn't, try logging in so account creation feels instant.
      if (!data.session) {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) {
          // Most likely "Email not confirmed" — surface a friendly hint.
          return signInErr.message;
        }
      }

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
      return null;
    },
    [],
  );

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return error ? error.message : null;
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
