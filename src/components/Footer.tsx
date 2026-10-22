import React from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Clock, MapPin } from 'lucide-react';
import JampotMark from '@/components/JampotMark';

const Footer: React.FC = () => {
  return (
    <footer className="surface-brand mt-auto border-t border-white/10">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="flex flex-col gap-10 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-xs">
            <div className="flex items-center gap-2.5">
              <JampotMark size={28} />
              <span className="font-display text-lg font-bold">Café Jampot</span>
            </div>
            <p className="mt-3 font-display text-sm italic text-white/70">
              Good Food. Good Mood. Always.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-12 gap-y-6 text-sm">
            <div>
              <p className="mb-2 text-xs uppercase tracking-[0.2em] text-white/60">Hours</p>
              <p className="flex items-center gap-2 text-white/85">
                <Clock className="h-3.5 w-3.5" /> Daily · 6:30 pm – 1:00 am
              </p>
              <p className="mt-1.5 flex items-center gap-2 text-white/60">
                <MapPin className="h-3.5 w-3.5" /> XLRI Campus
              </p>
            </div>
            <div>
              <p className="mb-2 text-xs uppercase tracking-[0.2em] text-white/60">Say hi</p>
              <a
                href="https://www.instagram.com/cafejampot?igsh=MXNmMjY3aTAwaGVuOA=="
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-10 items-center gap-2 text-white/85 transition-colors hover:text-white"
              >
                <Instagram className="h-3.5 w-3.5" /> @cafejampot
              </a>
              <a href="tel:+918789512909" className="flex min-h-10 items-center text-white/60 transition-colors hover:text-white">
                +91 8789 512909
              </a>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-x-5 gap-y-0 border-t border-white/10 pt-6 text-xs">
          <Link to="/privacy" className="py-3 text-white/60 transition-colors hover:text-white">Privacy</Link>
          <Link to="/terms" className="py-3 text-white/60 transition-colors hover:text-white">Terms</Link>
          <Link to="/refunds" className="py-3 text-white/60 transition-colors hover:text-white">Refunds &amp; cancellation</Link>
          <Link to="/contact" className="py-3 text-white/60 transition-colors hover:text-white">Contact</Link>
        </div>

        <div className="mt-6 flex flex-col items-center justify-between gap-2 text-xs text-white/55 sm:flex-row">
          <span className="font-display italic text-white/75">Come hungry, leave happy.</span>
          <span>© 2026 Café Jampot · Est. 2022 · Made with real ingredients, served with love.</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
