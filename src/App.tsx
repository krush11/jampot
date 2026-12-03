import { lazy, Suspense, useState } from "react";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { CustomerAuthProvider } from "./context/CustomerAuthContext";
import AuthReturnNotice from "./components/AuthReturnNotice";
import IntroOverlay from "./components/IntroOverlay";
import Index from "./pages/Index";

const Auth = lazy(() => import("./pages/Auth"));
const OwnerConsole = lazy(() => import("./pages/OwnerConsole"));
const MerchLayout = lazy(() => import("./pages/MerchLayout"));
const Merch = lazy(() => import("./pages/Merch"));
const MerchProduct = lazy(() => import("./pages/MerchProduct"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const TrackOrder = lazy(() => import("./pages/TrackOrder"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

const shouldShowIntro = () => {
  if (typeof window === "undefined") return false;
  // Someone resetting a password came here to do exactly that.
  if (window.location.pathname === "/reset-password") return false;
  try {
    if (sessionStorage.getItem("jampot_intro_seen_v1")) return false;
  } catch {
    /* ignore */
  }
  // Honour reduced-motion preferences — skip the animated intro entirely.
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  return true;
};

const App = () => {
  const [showIntro, setShowIntro] = useState(shouldShowIntro);

  return (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
    <TooltipProvider>
      {showIntro && <IntroOverlay onFinish={() => setShowIntro(false)} />}
      <Toaster />
      <Sonner />
      <CustomerAuthProvider>
      <AuthReturnNotice />
      <BrowserRouter>
        <Suspense fallback={<div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">Loading…</div>}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route element={<MerchLayout />}>
            <Route path="/merch" element={<Merch />} />
            <Route path="/merch/:slug" element={<MerchProduct />} />
          </Route>
          <Route path="/track" element={<TrackOrder />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          {/* /owner/<food|merch|general>/<tab>; /owner alone opens Food → Live Orders. */}
          <Route path="/owner" element={<OwnerConsole />} />
          <Route path="/owner/:section" element={<OwnerConsole />} />
          <Route path="/owner/:section/:tab" element={<OwnerConsole />} />
          <Route path="/admin" element={<Navigate to="/owner" replace />} />
          <Route path="/dashboard" element={<Navigate to="/owner" replace />} />
          <Route path="/privacy" element={<LegalPage slug="privacy" />} />
          <Route path="/terms" element={<LegalPage slug="terms" />} />
          <Route path="/refunds" element={<LegalPage slug="refunds" />} />
          <Route path="/contact" element={<LegalPage slug="contact" />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
      </CustomerAuthProvider>
    </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
  );
};

export default App;
