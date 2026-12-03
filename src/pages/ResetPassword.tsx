import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MIN_PASSWORD_LENGTH, readResetLink, requestPasswordReset, setNewPassword, type ResetLink } from "@/lib/passwordReset";

const FormError: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <p className="flex gap-2 text-sm text-destructive" role="alert">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {message}
    </p>
  ) : null;

const RequestForm: React.FC<{ expired: boolean }> = ({ expired }) => {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const problem = await requestPasswordReset(email);
    setBusy(false);
    setError(problem);
    if (!problem) setSentTo(email.trim());
  };

  if (sentTo) {
    return (
      <div role="status">
        <CheckCircle2 className="h-8 w-8 text-primary" aria-hidden />
        <h2 className="mt-3 font-display text-xl font-bold">Check your email</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          If {sentTo} has an account, we've sent it a link to set a new password. Check your spam folder too.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {expired && <FormError message="That link has expired or was already used. Ask for a new one below." />}
      <div className="space-y-1.5">
        <Label htmlFor="reset-email">Email</Label>
        <Input id="reset-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@email.com" autoComplete="email" required />
      </div>
      <FormError message={error} />
      <Button type="submit" className="w-full gap-2" disabled={busy}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Email me a reset link
      </Button>
    </form>
  );
};

const NewPasswordForm: React.FC<{ link: Extract<ResetLink, { status: "ready" }> }> = ({ link }) => {
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) return setError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    if (password !== repeat) return setError("The two passwords don't match.");
    setBusy(true);
    const problem = await setNewPassword(link, password);
    setBusy(false);
    setError(problem);
    setDone(!problem);
  };

  if (done) {
    return (
      <div role="status">
        <CheckCircle2 className="h-8 w-8 text-primary" aria-hidden />
        <h2 className="mt-3 font-display text-xl font-bold">Password changed</h2>
        <p className="mt-2 text-sm text-muted-foreground">You've been logged out everywhere. Log in with your new password.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button asChild><Link to="/">Go to the menu</Link></Button>
          <Button asChild variant="outline"><Link to="/auth">Staff login</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="new-password">New password</Label>
        <Input id="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" aria-describedby="new-password-hint" required />
        <p id="new-password-hint" className="text-xs text-muted-foreground">At least {MIN_PASSWORD_LENGTH} characters.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="repeat-password">Repeat new password</Label>
        <Input id="repeat-password" type="password" value={repeat} onChange={(event) => setRepeat(event.target.value)} autoComplete="new-password" required />
      </div>
      <FormError message={error} />
      <Button type="submit" className="w-full gap-2" disabled={busy}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save new password
      </Button>
    </form>
  );
};

/** Asks for a reset email, or sets the new password when opened from that email. */
const ResetPassword: React.FC = () => {
  const [link] = useState(() => readResetLink(window.location.href));

  // Keep the one-time login details out of the address bar and history.
  useEffect(() => {
    if (window.location.hash || window.location.search) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10 sm:py-16">
        <h1 className="font-display text-3xl font-bold tracking-tight">{link.status === "ready" ? "Set a new password" : "Forgot your password?"}</h1>
        {link.status !== "ready" && <p className="mt-2 text-sm text-muted-foreground">Enter your account's email and we'll send you a link to set a new one.</p>}
        <div className="mt-6 rounded-2xl border border-border bg-card p-5">
          {link.status === "ready" ? <NewPasswordForm link={link} /> : <RequestForm expired={link.status === "invalid"} />}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ResetPassword;
