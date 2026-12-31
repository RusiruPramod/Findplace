import React, { useEffect, useState } from 'react';
import { Home, Search } from 'lucide-react';
import { BRAND } from '../../config/brand';

export default function LoadingScreen({ onComplete, durationMs = 2200 }) {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const start = Date.now();
    const tick = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      setProgress(pct);
      if (elapsed >= durationMs) {
        clearInterval(tick);
        setFading(true);
        setTimeout(() => {
          onComplete?.();
        }, 420);
      }
    }, 30);

    return () => clearInterval(tick);
  }, [durationMs, onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-sky-400 via-sky-300 to-sky-100 transition-opacity duration-500 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      role="status"
      aria-label={`Loading ${BRAND.name}`}
    >
      {/* Drifting white clouds */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="fp-cloud fp-cloud-1 absolute top-[14%] -left-40 flex items-end opacity-95">
          <div className="h-12 w-20 rounded-full bg-white shadow-sm" />
          <div className="-ml-8 h-16 w-24 rounded-full bg-white shadow-sm" />
          <div className="-ml-8 h-10 w-16 rounded-full bg-white shadow-sm" />
        </div>
        <div className="fp-cloud fp-cloud-2 absolute top-[28%] -left-56 flex items-end opacity-90 scale-125">
          <div className="h-10 w-16 rounded-full bg-white shadow-sm" />
          <div className="-ml-6 h-14 w-20 rounded-full bg-white shadow-sm" />
          <div className="-ml-6 h-9 w-14 rounded-full bg-white shadow-sm" />
        </div>
        <div className="fp-cloud fp-cloud-3 absolute bottom-[22%] -left-48 flex items-end opacity-85 scale-110">
          <div className="h-11 w-18 rounded-full bg-white shadow-sm" />
          <div className="-ml-7 h-15 w-22 rounded-full bg-white shadow-sm" />
          <div className="-ml-7 h-10 w-16 rounded-full bg-white shadow-sm" />
        </div>
        <div className="fp-cloud fp-cloud-4 absolute top-[54%] -left-64 flex items-end opacity-75 scale-90">
          <div className="h-10 w-16 rounded-full bg-white" />
          <div className="-ml-6 h-14 w-20 rounded-full bg-white" />
          <div className="-ml-5 h-9 w-14 rounded-full bg-white" />
        </div>
      </div>

      {/* Center Emblem: House + Magnifying Glass */}
      <div className="relative z-10 flex flex-col items-center text-center px-6">
        <div className="relative mb-6 flex h-28 w-28 items-center justify-center rounded-3xl bg-white/95 shadow-2xl ring-4 ring-white/60">
          <Home className="h-14 w-14 text-sky-600" strokeWidth={2.2} />
          <div className="fp-lens-bob absolute -bottom-2 -right-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg ring-4 ring-white">
            <Search className="h-6 w-6" strokeWidth={2.5} />
          </div>
        </div>

        <h1 className="text-3xl font-black tracking-tight text-slate-900 drop-shadow-sm sm:text-4xl">
          {BRAND.name}
        </h1>
        <p className="mt-1.5 text-sm font-semibold text-sky-900/80">
          Finding trusted boarding places across Sri Lanka...
        </p>

        {/* Smooth loading progress bar */}
        <div className="mt-7 w-64 max-w-[78vw] overflow-hidden rounded-full bg-white/70 p-1 shadow-inner">
          <div
            className="h-2.5 rounded-full bg-gradient-to-r from-sky-500 via-brand-600 to-sky-400 transition-all duration-100 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2 text-xs font-bold tabular-nums text-sky-900/75">{progress}%</p>
      </div>
    </div>
  );
}
