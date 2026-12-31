import React, { useEffect, useState } from 'react';
import { MapPin, Home, Search } from 'lucide-react';
import { BRAND } from '../../config/brand';

export default function LoadingScreen({ onComplete, durationMs = 2200 }) {
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const start = Date.now();
    const tick = setInterval(() => {
      const elapsed = Date.now() - start;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 2.5);
      setProgress(Math.min(100, Math.round(eased * 100)));
      if (t > 0.35 && stage < 1) setStage(1);
      if (t > 0.72 && stage < 2) setStage(2);
      if (elapsed >= durationMs) {
        clearInterval(tick);
        setFading(true);
        setTimeout(() => {
          onComplete?.();
        }, 420);
      }
    }, 24);

    return () => clearInterval(tick);
  }, [durationMs, onComplete, stage]);

  const statusText =
    progress < 38
      ? 'Connecting Sri Lanka map'
      : progress < 78
      ? 'Locating verified boardings'
      : 'Ready to explore';

  return (
    <div
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-white transition-all duration-500 ${
        fading ? 'pointer-events-none scale-[1.03] opacity-0' : 'scale-100 opacity-100'
      }`}
      role="status"
      aria-label={`Loading ${BRAND.name}`}
    >
      {/* Subtle precision dot-grid map canvas */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.45]"
        style={{
          backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.2)_0%,rgba(255,255,255,0.94)_65%)]" />

      {/* Center animated constellation */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <div className="relative mb-9 flex h-44 w-44 items-center justify-center">
          {/* Concentric expanding signal rings */}
          <span
            className="absolute h-40 w-40 rounded-full border border-brand-500/20 animate-ping"
            style={{ animationDuration: '2.4s' }}
          />
          <span
            className="absolute h-32 w-32 rounded-full border border-brand-500/25"
            style={{ animation: 'fpPulseSoft 2s ease-in-out infinite' }}
          />
          {/* Subtle rotating sweep ring */}
          <span
            className="absolute h-36 w-36 rounded-full border-2 border-transparent border-t-brand-600 border-r-brand-300/60"
            style={{ animation: 'spin 1.8s linear infinite' }}
          />

          {/* Minimal floating map pin accents */}
          <span className="absolute left-3 top-6 flex h-7 w-7 items-center justify-center rounded-full bg-white text-brand-500 shadow-md ring-1 ring-slate-100 transition-all duration-500"
            style={{ opacity: progress > 12 ? 1 : 0, transform: progress > 12 ? 'scale(1)' : 'scale(0.6)' }}>
            <MapPin className="h-3.5 w-3.5" />
          </span>
          <span className="absolute bottom-7 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-white text-brand-600 shadow-md ring-1 ring-slate-100 transition-all duration-500"
            style={{ opacity: progress > 30 ? 1 : 0, transform: progress > 30 ? 'scale(1)' : 'scale(0.6)' }}>
            <Search className="h-3.5 w-3.5" />
          </span>
          <span className="absolute right-5 top-4 h-2.5 w-2.5 rounded-full bg-brand-400 shadow-sm transition-all duration-500"
            style={{ opacity: progress > 48 ? 1 : 0, transform: progress > 48 ? 'scale(1)' : 'scale(0.5)' }} />
          <span className="absolute bottom-5 left-5 h-2 w-2 rounded-full bg-sky-400 transition-all duration-500"
            style={{ opacity: progress > 60 ? 1 : 0, transform: progress > 60 ? 'scale(1)' : 'scale(0.5)' }} />

          {/* Center Emblem */}
          <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-600 to-sky-500 text-white shadow-[0_20px_50px_rgba(37,99,235,0.28)] ring-4 ring-white">
            <Home className="h-9 w-9" strokeWidth={2.2} />
            <span className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-xl bg-white text-brand-600 shadow-md ring-1 ring-slate-100">
              <Search className="h-3.5 w-3.5" strokeWidth={2.6} />
            </span>
          </div>
        </div>

        {/* Crisp Brand Reveal */}
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Find<span className="text-brand-600">Place</span>
        </h1>
        <p className="mt-1.5 text-sm font-medium text-slate-500">
          Sri Lanka&apos;s Boarding Discovery Platform
        </p>

        {/* Glossy Linear Progress Bar */}
        <div className="mt-8 w-60 max-w-[78vw] overflow-hidden rounded-full bg-slate-100 p-0.5">
          <div
            className="h-1.5 rounded-full bg-gradient-to-r from-brand-700 via-brand-500 to-sky-400 transition-all duration-100 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-500">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-600 animate-pulse" />
          <span>{statusText}</span>
          <span className="tabular-nums text-brand-600">{progress}%</span>
        </div>
      </div>

      <style>{`
        @keyframes fpPulseSoft {
          0%, 100% { transform: scale(0.95); opacity: 0.45; }
          50% { transform: scale(1.06); opacity: 0.9; }
        }
      `}</style>
    </div>
  );
}
