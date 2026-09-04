import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import jampotLogo from "@/assets/jampot-logo.png";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 — route not found:", location.pathname);
  }, [location.pathname]);

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-6 text-center">
      <img src={jampotLogo} alt="Café Jampot" className="mb-6 h-16 w-16 rounded-2xl shadow-[var(--shadow-card)]" />
      <p className="font-display text-6xl font-bold text-primary">404</p>
      <h1 className="mt-3 font-display text-2xl font-semibold text-foreground">
        This page took a tea break
      </h1>
      <p className="mt-2 max-w-sm text-muted-foreground">
        We couldn't find what you were looking for. Let's get you back to the good stuff.
      </p>
      <Link
        to="/"
        className="mt-7 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-all duration-200 ease-premium hover:bg-primary/90 active:scale-[0.97]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to the menu
      </Link>
    </main>
  );
};

export default NotFound;
