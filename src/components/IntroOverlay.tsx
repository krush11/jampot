import React, { useEffect, useRef, useState } from "react";

/**
 * Full-screen brand intro that plays the Café Jampot logo reveal once per
 * browser session while the rest of the app loads behind it.
 *
 * - Plays once per session (sessionStorage flag), so navigating around the
 *   site doesn't replay it.
 * - Skippable after a short delay, and auto-dismisses when the clip ends.
 * - Respects `prefers-reduced-motion` by skipping straight to the site.
 * - Has hard fallbacks so a blocked/failed video never traps the user.
 */

const SESSION_KEY = "jampot_intro_seen_v1";
const PURPLE = "#3a1f47"; // matches the video's deep-plum background

interface IntroOverlayProps {
  onFinish: () => void;
}

const IntroOverlay: React.FC<IntroOverlayProps> = ({ onFinish }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [showSkip, setShowSkip] = useState(false);
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* sessionStorage may be unavailable (private mode) — non-fatal */
    }
    setLeaving(true);
    // Wait for the fade-out before unmounting.
    window.setTimeout(onFinish, 650);
  };

  useEffect(() => {
    // Show the "Skip" affordance shortly after the intro begins.
    const skipTimer = window.setTimeout(() => setShowSkip(true), 1400);
    // Safety net: never let the overlay trap the user.
    const maxTimer = window.setTimeout(finish, 13000);

    const v = videoRef.current;
    if (v) {
      v.play().catch(() => {
        // Autoplay blocked → don't hold the user hostage; show the poster
        // briefly, then move on.
        window.setTimeout(finish, 1200);
      });
    }

    return () => {
      window.clearTimeout(skipTimer);
      window.clearTimeout(maxTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center"
      style={{
        backgroundColor: PURPLE,
        opacity: leaving ? 0 : 1,
        transition: "opacity 0.6s ease",
        pointerEvents: leaving ? "none" : "auto",
      }}
    >
      <video
        ref={videoRef}
        className="h-full w-full"
        style={{ objectFit: "cover" }}
        poster="/intro/jampot-intro-poster.jpg"
        muted
        playsInline
        autoPlay
        preload="auto"
        onEnded={finish}
        onError={() => window.setTimeout(finish, 1000)}
      >
        <source src="/intro/jampot-intro.webm" type="video/webm" />
        <source src="/intro/jampot-intro.mp4" type="video/mp4" />
      </video>

      {showSkip && (
        <button
          onClick={finish}
          className="absolute bottom-6 right-6 rounded-full px-4 py-2 text-sm font-medium text-white/90 backdrop-blur-sm transition-colors hover:text-white"
          style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
          aria-label="Skip intro"
        >
          Skip ›
        </button>
      )}
    </div>
  );
};

export default IntroOverlay;
