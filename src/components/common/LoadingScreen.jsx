import React, { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { BRAND } from '../../config/brand';

export default function LoadingScreen({ onComplete, durationMs = 1900 }) {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const start = Date.now();
    const tick = setInterval(() => {
      const elapsed = Date.now() - start;
      const eased = 1 - Math.pow(1 - Math.min(1, elapsed / durationMs), 2.4);
      setProgress(Math.min(100, Math.round(eased * 100)));
      if (elapsed >= durationMs) {
        clearInterval(tick);
        setFading(true);
        setTimeout(() => {
          onComplete?.();
        }, 380);
      }
    }, 24);

    return () => clearInterval(tick);
  }, [durationMs, onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center bg-white transition-opacity duration-400 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      role="status"
      aria-label={`Loading ${BRAND.name}`}
    >
      {/* Subtle architectural grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #0f172a 1px, transparent 1px), linear-gradient(to bottom, #0f172a 1px, transparent 1px)',
          backgroundSize: '44px 44px',
        }}
      />

      {/* Minimalist radial accent */}
      <div className="pointer-events-none absolute h-72 w-72 rounded-full bg-brand-600/5 blur-3xl" />

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        {/* Precision Radar Logo Mark */}
        <div className="relative mb-8 flex h-24 w-24 items-center justify-center">
          <span className="absolute inset-0 rounded-3xl border border-brand-600/20 animate-ping" style={{ animationDuration: '2.2s' }} />
          <span className="absolute inset-2 rounded-2xl border border-slate-900/10" />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-xl ring-1 ring-slate-800">
            <MapPin className="h-8 w-8 text-brand-400" strokeWidth={2.2} />
            <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-500 opacity-75" />
              <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-brand-600" />
            </span>
          </div>
        </div>

        {/* Brand Wordmark */}
        <div className="flex items-center gap-1.5">
          <h1 className="text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
            Find<span className="text-brand-600">Place</span>
          </h1>
          <span className="mt-1 rounded-md bg-brand-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-brand-700 ring-1 ring-brand-200/80">
            LK
          </span>
        </div>

        <p className="mt-2.5 text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">
          Sri Lanka Boarding Discovery
        </p>

        {/* Precision Linear Progress Bar */}
        <div className="mt-9 w-56 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-1 rounded-full bg-gradient-to-r from-slate-950 via-brand-600 to-brand-400 transition-all duration-100 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-3 flex items-center gap-2 text-[11px] font-bold tabular-nums text-slate-500">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />
          <span>INITIALIZING MAP · {progress}%</span>
        </div>
      </div>
    </div>
  );
}
