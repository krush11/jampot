import React, { useState } from "react";
import { LogOut, User as UserIcon, ShoppingBag, Wallet } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import CustomerLogin from "@/components/CustomerLogin";
import { useCustomerAuth } from "@/context/CustomerAuthContext";

const CustomerAccount: React.FC = () => {
  const { user, profile, signOut } = useCustomerAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  // ── Logged out ────────────────────────────────────────────────────────────
  if (!user) {
    return (
      <>
        <button
          onClick={() => setLoginOpen(true)}
          className="flex h-10 items-center gap-2 rounded-xl border border-border px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          <UserIcon className="h-4 w-4" />
          <span className="hidden sm:inline">Log in</span>
        </button>

        <Dialog open={loginOpen} onOpenChange={setLoginOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="font-display text-xl">Welcome to Café Jampot</DialogTitle>
              <DialogDescription>
                Sign in with your email to save your details for faster checkout.
              </DialogDescription>
            </DialogHeader>
            <CustomerLogin showHeader={false} onAuthed={() => setLoginOpen(false)} />
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // ── Logged in ─────────────────────────────────────────────────────────────
  const firstName = profile?.full_name?.split(" ")[0] ?? "";

  return (
    <>
      <button
        onClick={() => setAccountOpen(true)}
        aria-label={firstName ? `Your account, ${firstName}` : "Your account"}
        className="flex h-10 items-center gap-2 rounded-xl border border-border px-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted sm:px-3.5"
      >
        <UserIcon className="h-4 w-4" />
        <span className="hidden max-w-[8ch] truncate sm:inline">{firstName || "Account"}</span>
      </button>

      <Dialog open={accountOpen} onOpenChange={setAccountOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              Hi{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""} 👋
            </DialogTitle>
            <DialogDescription>{user.email}</DialogDescription>
          </DialogHeader>

          {/* Stats */}
          <div className="flex justify-around text-center text-sm">
            <div className="flex items-center gap-1.5">
              <ShoppingBag className="h-4 w-4 text-muted-foreground" />
              <span className="font-semibold">{profile?.total_orders ?? 0}</span>
              <span className="text-muted-foreground">orders</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Wallet className="h-4 w-4 text-muted-foreground" />
              <span className="font-semibold">₹{Math.round(profile?.total_spent ?? 0)}</span>
              <span className="text-muted-foreground">spent</span>
            </div>
          </div>

          {/* Saved details */}
          {(profile?.mobile || profile?.hostel) && (
            <div className="rounded-xl border p-3 text-sm">
              <p className="mb-1 text-xs font-medium text-muted-foreground">Saved delivery details</p>
              {profile?.mobile && <p>📱 {profile.mobile}</p>}
              {profile?.hostel && <p>🏠 {profile.hostel}</p>}
              <p className="mt-1 text-xs text-muted-foreground">Auto-filled at checkout so you never re-type.</p>
            </div>
          )}

          <Button variant="outline" onClick={() => { signOut(); setAccountOpen(false); }} className="gap-2">
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default CustomerAccount;
