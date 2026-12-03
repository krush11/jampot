import React, { useState } from "react";
import { Mail, Loader2, Eye, EyeOff, LogIn, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCustomerAuth } from "@/context/CustomerAuthContext";
import { useToast } from "@/hooks/use-toast";

/**
 * Email + password account login / signup. Optional for ordering — guests can
 * still check out. When a user signs in, `onAuthed` receives their email so the
 * checkout form can prefill it.
 */
const CustomerLogin: React.FC<{
  onAuthed?: (email: string) => void;
  /** Hide the "Sign in for faster checkout" sub-header (e.g. inside a titled dialog). */
  showHeader?: boolean;
}> = ({ onAuthed, showHeader = true }) => {
  const { signUp, signIn } = useCustomerAuth();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const err = await signIn(email, password);
    setBusy(false);
    if (err) {
      toast({ title: "Couldn't log in", description: err, variant: "destructive" });
      return;
    }
    toast({ title: "Welcome back!", description: "You're logged in." });
    onAuthed?.(email.trim());
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 10) {
      toast({ title: "Password too short", description: "Use at least 10 characters.", variant: "destructive" });
      return;
    }
    setBusy(true);
    const { error: err, confirmEmail } = await signUp(email, password, name);
    setBusy(false);
    if (err) {
      toast({ title: "Couldn't create account", description: err, variant: "destructive" });
      return;
    }
    if (confirmEmail) {
      toast({ title: "Check your email", description: `We sent a confirmation link to ${email.trim()}. Open it, then log in.` });
      return;
    }
    toast({ title: "Account created!", description: "Welcome to Café Jampot." });
    onAuthed?.(email.trim());
  };

  const pwField = (id: string) => (
    <div className="relative">
      <Input
        id={id}
        type={showPw ? "text" : "password"}
        placeholder="••••••••"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        minLength={id === "su-pw" ? 10 : undefined}
        autoComplete={id === "su-pw" ? "new-password" : "current-password"}
        required
      />
      <button
        type="button"
        onClick={() => setShowPw((s) => !s)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        aria-label={showPw ? "Hide password" : "Show password"}
      >
        {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );

  return (
    <div className="rounded-xl border bg-muted/30 p-3">
      {showHeader && (
        <div className="mb-3 flex items-center gap-2 text-sm font-medium">
          <Mail className="h-4 w-4 text-primary" />
          Log in or create an account
          <span className="ml-auto text-xs font-normal text-muted-foreground">optional</span>
        </div>
      )}

      <Tabs defaultValue="login" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="login">Log in</TabsTrigger>
          <TabsTrigger value="signup">Sign up</TabsTrigger>
        </TabsList>

        <TabsContent value="login">
          <form onSubmit={handleLogin} className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="login-email" className="text-xs">Email</Label>
              <Input id="login-email" type="email" placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="login-pw" className="text-xs">Password</Label>
              {pwField("login-pw")}
              {/* A new tab, so a cart in progress isn't lost. */}
              <a href="/reset-password" target="_blank" rel="noopener" className="inline-block py-1 text-xs font-medium text-primary underline-offset-2 hover:underline">
                Forgot password?
              </a>
            </div>
            <Button type="submit" disabled={busy} className="w-full gap-2">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              Log in
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="signup">
          <form onSubmit={handleSignup} className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="su-name" className="text-xs">Name</Label>
              <Input id="su-name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="su-email" className="text-xs">Email</Label>
              <Input id="su-email" type="email" placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="su-pw" className="text-xs">Password</Label>
              {pwField("su-pw")}
            </div>
            <Button type="submit" disabled={busy} className="w-full gap-2">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              Create account
            </Button>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default CustomerLogin;
