import React, { useEffect, useState } from 'react';
import { Home, Search } from 'lucide-react';
import { BRAND } from '../../config/brand';

export default function LoadingScreen({ onComplete, durationMs = 2000 }) {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const start = Date.now();
    const tick = setInterval(() => {
      const elapsed = Date.now() - start;
      const eased = 1 - Math.pow(1 - Math.min(1, elapsed / durationMs), 2.3);
      setProgress(Math.min(100, Math.round(eased * 100)));
      if (elapsed >= durationMs) {
        clearInterval(tick);
        setFading(true);
        setTimeout(() => {
          onComplete?.();
        }, 400);
      }
    }, 24);

    return () => clearInterval(tick);
  }, [durationMs, onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-blue-700 via-sky-500 to-sky-200 transition-opacity duration-500 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      role="status"
      aria-label={`Loading ${BRAND.name}`}
    >
      {/* Subtle atmospheric light clouds (modern blurred glass style, non-cartoon) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="fp-cloud-1 absolute top-[12%] h-28 w-80 rounded-full bg-white/30 blur-2xl" />
        <div className="fp-cloud-2 absolute top-[32%] h-36 w-96 rounded-full bg-white/25 blur-3xl" />
        <div className="fp-cloud-3 absolute bottom-[18%] h-32 w-[28rem] rounded-full bg-white/35 blur-2xl" />
        <div className="fp-cloud-4 absolute top-[56%] h-24 w-72 rounded-full bg-white/20 blur-2xl" />
      </div>

      {/* Subtle horizon sheen */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-white/70 via-white/25 to-transparent" />

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        {/* Crisp House + Search emblem */}
        <div className="relative mb-7 flex h-24 w-24 items-center justify-center rounded-3xl bg-white/95 shadow-2xl ring-1 ring-white/80 backdrop-blur-md">
          <Home className="h-11 w-11 text-slate-950" strokeWidth={2.1} />
          <div className="fp-lens-bob absolute -bottom-2 -right-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg ring-4 ring-white">
            <Search className="h-5 w-5" strokeWidth={2.4} />
          </div>
        </div>

        {/* Wordmark */}
        <div className="flex items-center gap-1.5">
          <h1 className="text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
            Find<span className="text-blue-700">Place</span>
          </h1>
          <span className="mt-1 rounded-md bg-slate-950 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white">
            LK
          </span>
        </div>

        <p className="mt-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-900/75">
          Sri Lanka Boarding Discovery
        </p>

        {/* Smooth linear progress bar */}
        <div className="mt-8 w-56 overflow-hidden rounded-full bg-slate-950/15 backdrop-blur-sm">
          <div
            className="h-1.5 rounded-full bg-gradient-to-r from-slate-950 via-blue-700 to-sky-500 transition-all duration-100 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2.5 text-[11px] font-bold tabular-nums text-slate-900/80">
          LOADING MAP · {progress}%
        </p>
      </div>
    </div>
  );
}
