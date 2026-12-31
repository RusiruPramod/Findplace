import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Building2, MapPin } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const INTENT_STORAGE_KEY = 'findplace_visitor_intent_v3';

export function hasAnsweredIntent() {
  try {
    return (localStorage.getItem(INTENT_STORAGE_KEY) || '').startsWith('answered:');
  } catch {
    return false;
  }
}

export default function VisitorIntentPopup({ open = false, onComplete }) {
  const navigate = useNavigate();
  const { currentUser, openAuthModal } = useApp();

  if (!open || currentUser) return null;

  const saveAnswer = (value) => {
    try {
      localStorage.setItem(INTENT_STORAGE_KEY, value);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSeeker = () => {
    saveAnswer('answered:seeker');
    onComplete?.('seeker');
    navigate('/');
    setTimeout(() => {
      const searchEl = document.getElementById('findplace-home-search');
      if (searchEl) {
        searchEl.focus();
      }
    }, 250);
  };

  const handleOwner = () => {
    saveAnswer('answered:owner');
    onComplete?.('owner');
    if (currentUser?.role === 'owner' || currentUser?.role === 'admin') {
      navigate('/owner?new=1');
    } else {
      openAuthModal('register');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-50/95 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visitor-intent-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <MapPin className="h-6 w-6" />
        </div>

        <h2 id="visitor-intent-title" className="text-xl font-extrabold text-slate-900">
          ඔබට අවශ්‍ය වන්නේ කුමක්ද?
        </h2>
        <p className="mt-1 text-xs font-medium text-slate-500">
          ඉදිරියට යාමට ඔබට අවශ්‍ය සේවාව තෝරන්න.
        </p>

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={handleSeeker}
            className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-brand-500 hover:bg-brand-50/60"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <Search className="h-5 w-5" />
            </div>
            <p className="text-sm font-bold text-slate-900">
              මට Boarding එකක් සොයාගැනීමට අවශ්‍යයි.
            </p>
          </button>

          <button
            type="button"
            onClick={handleOwner}
            className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-brand-500 hover:bg-slate-50"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <Building2 className="h-5 w-5" />
            </div>
            <p className="text-sm font-bold text-slate-900">
              මගේ Boarding එක දැන්වීමක් ලෙස පළ කිරීමට අවශ්‍යයි.
            </p>
          </button>
        </div>
      </div>
    </div>
  );
}
