import React from 'react';
import { BadgeCheck, Star, Sparkles, Users } from 'lucide-react';
import { BOOKING_STATUS_META } from '../../data/facilities';

export function GenderBadge({ gender, size = 'sm' }) {
  const styles = {
    male: 'bg-sky-50 text-sky-700 ring-sky-200/70',
    female: 'bg-rose-50 text-rose-700 ring-rose-200/70',
    both: 'bg-indigo-50 text-indigo-700 ring-indigo-200/70',
  };
  const labels = {
    male: 'Male',
    female: 'Female',
    both: 'Both',
  };
  const pad = size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-semibold ring-1 ring-inset ${styles[gender] || styles.both} ${pad}`}>
      <Users className="h-3 w-3" />
      {labels[gender] || 'Both'}
    </span>
  );
}

export function VerifiedBadge({ label = 'Verified' }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-200/70">
      <BadgeCheck className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

export function FeaturedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/85 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
      <Sparkles className="h-3 w-3 text-amber-300" />
      Featured
    </span>
  );
}

export function AvailabilityBadge({ status }) {
  const styles = {
    available: { wrap: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500', label: 'Available' },
    limited: { wrap: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500', label: 'Limited Availability' },
    occupied: { wrap: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400', label: 'Fully Booked' },
  };
  const meta = styles[status] || styles.available;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.wrap}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function WaterStatusBadge({ status = 'available' }) {
  const styles = {
    available: { wrap: 'bg-sky-50 text-sky-700', label: 'Water: Available' },
    limited: { wrap: 'bg-amber-50 text-amber-700', label: 'Water: Limited' },
    not_available: { wrap: 'bg-rose-50 text-rose-700', label: 'Water: Not Available' },
  };
  const meta = styles[status] || styles.available;
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.wrap}`}>
      {meta.label}
    </span>
  );
}

export function RatingPill({ rating, count }) {
  if (!rating) {
    return <span className="text-xs font-medium text-slate-400">New</span>;
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800">
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
      {Number(rating).toFixed(1)}
      {count != null && <span className="font-normal text-slate-500">({count})</span>}
    </span>
  );
}

export function BookingStatusBadge({ status }) {
  const meta = BOOKING_STATUS_META[status] || { label: status, color: 'slate' };
  const colorMap = {
    amber: 'bg-amber-50 text-amber-700 ring-amber-200/80',
    blue: 'bg-brand-50 text-brand-700 ring-brand-200/80',
    red: 'bg-rose-50 text-rose-700 ring-rose-200/80',
    indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80',
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
    slate: 'bg-slate-100 text-slate-600 ring-slate-200/80',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${colorMap[meta.color]}`}>
      {meta.label}
    </span>
  );
}
