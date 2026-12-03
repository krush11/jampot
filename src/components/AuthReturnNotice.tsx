import { useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { readAuthReturn } from "@/lib/authReturn";

// Read once at load, before Supabase cleans the address up. The reset page handles its own links.
let pending = window.location.pathname === "/reset-password" ? null : readAuthReturn(window.location.href);

/** Tells people what happened after they open a link from one of our account emails. */
const AuthReturnNotice = () => {
  const { toast } = useToast();

  useEffect(() => {
    const result = pending;
    pending = null;
    if (!result) return;

    const cleanAddress = () => window.history.replaceState(window.history.state, "", window.location.pathname);

    if (result.type === "error") {
      cleanAddress();
      toast({ title: "Link not valid", description: result.message, variant: "destructive" });
      return;
    }

    void supabase.auth.initialize().then(async () => {
      // Supabase removes the code from the address only when it logged the person in.
      if (!new URL(window.location.href).searchParams.has("code")) {
        toast({ title: "Email confirmed", description: "You're logged in." });
        return;
      }
      // Opened in a different browser or device than the one used to sign up.
      cleanAddress();
      const { data } = await supabase.auth.getSession();
      toast({
        title: "Email confirmed",
        description: data.session
          ? `This browser is still logged in as ${data.session.user.email}. Log out to use the new account.`
          : "Log in with your email and password to continue.",
      });
    });
  }, [toast]);

  return null;
};

export default AuthReturnNotice;
