import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Building2, X, MapPin } from 'lucide-react';

const INTENT_KEY = 'findplace_visitor_intent_si_v1';

export default function VisitorIntentPopup() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(INTENT_KEY)) return;
    } catch {
      return;
    }

    const timer = setTimeout(() => {
      try {
        if (!localStorage.getItem(INTENT_KEY)) {
          setOpen(true);
        }
      } catch {
        // Ignore storage errors
      }
    }, 5000);

    return () => clearTimeout(timer);
  }, []);

  const dismiss = (value = 'dismissed') => {
    try {
      localStorage.setItem(INTENT_KEY, value);
    } catch {
      // Ignore
    }
    setOpen(false);
  };

  const handleSeeker = () => {
    dismiss('seeker');
    navigate('/');
    setTimeout(() => {
      const searchEl = document.getElementById('findplace-home-search');
      if (searchEl) {
        searchEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        searchEl.focus();
      }
    }, 150);
  };

  const handleOwner = () => {
    dismiss('owner');
    navigate('/owner?new=1');
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visitor-intent-title"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={() => dismiss('dismissed')}
          aria-label="Close popup"
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-sm">
          <MapPin className="h-6 w-6 text-brand-400" />
        </div>

        <h2 id="visitor-intent-title" className="text-xl font-extrabold text-slate-950">
          ඔබට අවශ්‍ය වන්නේ කුමක්ද?
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          FindPlace වෙත සාදරයෙන් පිළිගනිමු. ඔබට අවශ්‍ය සේවාව තෝරන්න.
        </p>

        <div className="mt-5 space-y-3">
          <button
            type="button"
            onClick={handleSeeker}
            className="flex w-full items-center gap-3.5 rounded-2xl border-2 border-slate-200 bg-white p-4 text-left transition-all hover:border-brand-600 hover:bg-brand-50/50"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <Search className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-950">
                මට නවාතැන් ගැනීමට Boarding එකක් සොයාගැනීමට අවශ්‍යයි.
              </p>
              <p className="text-xs text-slate-500">සිතියමෙන් ඔබට ළඟම ඇති නවාතැන් පහසුවෙන් සොයාගන්න.</p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleOwner}
            className="flex w-full items-center gap-3.5 rounded-2xl border-2 border-slate-200 bg-white p-4 text-left transition-all hover:border-slate-900 hover:bg-slate-50"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white shadow-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-950">
                මගේ Boarding එක දැන්වීමක් ලෙස පළ කිරීමට අවශ්‍යයි.
              </p>
              <p className="text-xs text-slate-500">ඔබගේ දැන්වීම පළකර පාරිභෝගිකයින් වෙත ළඟා වන්න.</p>
            </div>
          </button>
        </div>

        <button
          type="button"
          onClick={() => dismiss('dismissed')}
          className="mt-4 w-full text-center text-xs font-semibold text-slate-400 hover:text-slate-700"
        >
          පසුව
        </button>
      </div>
    </div>
  );
}
