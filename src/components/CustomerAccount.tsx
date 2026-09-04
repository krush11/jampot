import React, { useState } from "react";
import { Flame, Star, LogOut, User as UserIcon, ShoppingBag, Wallet } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import CustomerLogin from "@/components/CustomerLogin";
import { useCustomerAuth, POINTS_PER_100 } from "@/context/CustomerAuthContext";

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
                Sign in with your email to save your details, track your streak, and earn points.
              </DialogDescription>
            </DialogHeader>
            <CustomerLogin showHeader={false} onAuthed={() => setLoginOpen(false)} />
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // ── Logged in ─────────────────────────────────────────────────────────────
  const points = profile?.points ?? 0;
  const streak = profile?.current_streak ?? 0;

  return (
    <>
      <button
        onClick={() => setAccountOpen(true)}
        className="flex h-10 items-center gap-2 rounded-xl border border-border px-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
      >
        <span className="flex items-center gap-1">
          <Flame className="h-3.5 w-3.5 text-orange-300" />
          {streak}
        </span>
        <span className="h-3 w-px bg-white/30" />
        <span className="flex items-center gap-1">
          <Star className="h-3.5 w-3.5 text-yellow-300" />
          {points}
        </span>
      </button>

      <Dialog open={accountOpen} onOpenChange={setAccountOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              Hi{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""} 👋
            </DialogTitle>
            <DialogDescription>{user.email}</DialogDescription>
          </DialogHeader>

          {/* Points + streak */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border bg-gradient-to-br from-yellow-50 to-amber-50 p-4 text-center">
              <Star className="mx-auto mb-1 h-5 w-5 text-amber-500" />
              <div className="text-2xl font-bold text-amber-700">{points}</div>
              <div className="text-xs text-muted-foreground">Jampot Points</div>
            </div>
            <div className="rounded-xl border bg-gradient-to-br from-orange-50 to-red-50 p-4 text-center">
              <Flame className="mx-auto mb-1 h-5 w-5 text-orange-500" />
              <div className="text-2xl font-bold text-orange-700">{streak}</div>
              <div className="text-xs text-muted-foreground">Day Streak</div>
            </div>
          </div>

          <p className="rounded-lg bg-muted/50 px-3 py-2 text-center text-xs text-muted-foreground">
            Earn <span className="font-semibold text-foreground">{POINTS_PER_100} points</span> for every
            ₹100 spent. Redeem them for perks when our merch drops! ✨
          </p>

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
