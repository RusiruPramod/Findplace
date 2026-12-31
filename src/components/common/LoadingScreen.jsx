import React, { useEffect, useState } from 'react';
import { MapPin, Home, Search } from 'lucide-react';
import { BRAND } from '../../config/brand';

export default function LoadingScreen({ onComplete, durationMs = 1800 }) {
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
        }, 350);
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
      <div className="flex flex-col items-center px-6 text-center">
        {/* Minimal Commercial Icon Row: Location, Home, Search */}
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-500">
            <MapPin className="h-5 w-5" strokeWidth={2} />
          </div>
          <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm">
            <span
              className="absolute -inset-1.5 rounded-3xl border border-brand-200 animate-ping"
              style={{ animationDuration: '2s' }}
            />
            <Home className="relative h-6 w-6" strokeWidth={2.2} />
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-500">
            <Search className="h-5 w-5" strokeWidth={2} />
          </div>
        </div>

        {/* Clean Wordmark */}
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Find<span className="text-brand-600">Place</span>
        </h1>
        <p className="mt-1.5 text-xs font-medium text-slate-400">
          Sri Lanka Boarding Platform
        </p>

        {/* Minimal Linear Loading Indicator */}
        <div className="mt-8 h-1 w-48 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-brand-600 transition-all duration-100 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
