import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Building2, X, MapPin } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const INTENT_KEY = 'findplace_visitor_intent_v3';

/**
 * Smart Visitor Intent Popup state machine:
 * - Shows ~2.5s after landing screen finishes for unauthenticated visitors who haven't answered yet.
 * - If user SELECTS an option ("answered"): persists permanently -> NEVER shows again (even after searching).
 * - If user DISMISSES/MISSES ("missed"): lets them browse freely -> re-prompts ONCE after they perform a search.
 * - Never shows if the user is already signed in.
 */
export default function VisitorIntentPopup() {
  const navigate = useNavigate();
  const { currentUser, openAuthModal } = useApp();
  const [open, setOpen] = useState(false);
  const rePromptedAfterSearchRef = useRef(false);

  const readState = () => {
    try {
      return localStorage.getItem(INTENT_KEY) || '';
    } catch {
      return '';
    }
  };

  const writeState = (value) => {
    try {
      localStorage.setItem(INTENT_KEY, value);
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    if (currentUser) {
      setOpen(false);
      return;
    }

    const currentStatus = readState();
    if (currentStatus.startsWith('answered:')) return;

    // Initial interrupt after loading (~2.5 seconds)
    const timer = setTimeout(() => {
      if (!currentUser && !readState().startsWith('answered:')) {
        setOpen(true);
      }
    }, 2500);

    // If user missed/dismissed the initial popup, re-prompt once after they search
    const handleSearchPerformed = () => {
      if (currentUser) return;
      const status = readState();
      if (status.startsWith('answered:')) return;
      if (status === 'missed' && !rePromptedAfterSearchRef.current) {
        rePromptedAfterSearchRef.current = true;
        setTimeout(() => {
          if (!currentUser && !readState().startsWith('answered:')) {
            setOpen(true);
          }
        }, 1200);
      }
    };

    window.addEventListener('findplace:search-performed', handleSearchPerformed);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('findplace:search-performed', handleSearchPerformed);
    };
  }, [currentUser]);

  const handleDismiss = () => {
    if (!readState().startsWith('answered:')) {
      writeState('missed');
    }
    setOpen(false);
  };

  const handleSeeker = () => {
    writeState('answered:seeker');
    setOpen(false);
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
    writeState('answered:owner');
    setOpen(false);
    if (currentUser?.role === 'owner' || currentUser?.role === 'admin') {
      navigate('/owner?new=1');
    } else {
      openAuthModal('register');
    }
  };

  if (!open || currentUser) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visitor-intent-title"
      onClick={handleDismiss}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close popup"
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          <MapPin className="h-5 w-5" />
        </div>

        <h2 id="visitor-intent-title" className="text-lg font-bold text-slate-900">
          ඔබට අවශ්‍ය වන්නේ කුමක්ද?
        </h2>

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={handleSeeker}
            className="flex w-full items-center gap-3.5 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-brand-500 hover:bg-brand-50/50"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Search className="h-4 w-4" />
            </div>
            <p className="text-sm font-semibold text-slate-900">
              මට Boarding එකක් සොයාගැනීමට අවශ්‍යයි.
            </p>
          </button>

          <button
            type="button"
            onClick={handleOwner}
            className="flex w-full items-center gap-3.5 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-brand-500 hover:bg-slate-50"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <Building2 className="h-4 w-4" />
            </div>
            <p className="text-sm font-semibold text-slate-900">
              මගේ Boarding එක දැන්වීමක් ලෙස පළ කිරීමට අවශ්‍යයි.
            </p>
          </button>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className="mt-4 w-full text-center text-xs font-medium text-slate-400 hover:text-slate-600"
        >
          Close
        </button>
      </div>
    </div>
  );
}
