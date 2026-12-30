import React from 'react';
import { CheckCircle2, Info, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function Toast() {
  const { toast } = useApp();
  if (!toast) return null;

  const icon =
    toast.type === 'error' ? (
      <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
    ) : toast.type === 'info' ? (
      <Info className="h-4 w-4 text-brand-500 shrink-0" />
    ) : (
      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
    );

  return (
    <div className="fixed bottom-20 left-1/2 z-[100] -translate-x-1/2 md:bottom-6">
      <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-card-hover">
        {icon}
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
