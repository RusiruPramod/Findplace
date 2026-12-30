import React from 'react';
import { RotateCcw, LocateFixed } from 'lucide-react';
import {
  FACILITIES,
  PROPERTY_TYPES,
  OCCUPANCY_TYPES,
  DISTANCE_OPTIONS,
  AVAILABILITY_STATUSES,
  WATER_STATUSES,
} from '../../data/facilities';
import { SRI_LANKA_DISTRICTS, UNIVERSITIES } from '../../data/locations';
import { useApp } from '../../context/AppContext';
import SriLankaLocationSelect from './SriLankaLocationSelect';

export default function FilterPanel({ filters, onChange, onReset }) {
  const { autoLocationEnabled, userLocation, locatingUser, toggleAutoLocation } = useApp();
  const toggleFacility = (id) => {
    const next = filters.facilities.includes(id)
      ? filters.facilities.filter((f) => f !== id)
      : [...filters.facilities, id];
    onChange({ facilities: next });
  };

  return (
    <div className="space-y-5 text-sm">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">Filter Listings</h3>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset all
        </button>
      </div>

      {/* Gender */}
      <div>
        <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Gender</label>
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { value: 'all', label: 'All' },
            { value: 'male', label: 'Male' },
            { value: 'female', label: 'Female' },
            { value: 'both', label: 'Both' },
          ].map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => onChange({ gender: g.value })}
              className={`rounded-xl border py-2 text-xs font-semibold transition-colors ${
                filters.gender === g.value
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Auto-detect location toggle */}
      <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <LocateFixed className={`h-4 w-4 shrink-0 ${autoLocationEnabled ? 'text-emerald-600' : 'text-slate-400'} ${locatingUser ? 'animate-pulse' : ''}`} />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800">Auto-on my location</p>
              <p className="truncate text-[10px] text-slate-500">
                {autoLocationEnabled
                  ? userLocation?.label || 'Detecting GPS...'
                  : 'Use GPS for nearby results'}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoLocationEnabled}
            onClick={() => toggleAutoLocation()}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              autoLocationEnabled ? 'bg-emerald-500' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                autoLocationEnabled ? 'translate-x-5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Searchable Sri Lanka Town / Location Select */}
      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
          Sri Lanka Location / Town
        </label>
        <SriLankaLocationSelect
          value={filters.locationLabel || ''}
          placeholder="All Sri Lanka (Galle, Matara, Kandy...)"
          onSelect={(loc) =>
            onChange({
              locationLabel: loc.name,
              locationLat: loc.lat,
              locationLng: loc.lng,
              district: 'all',
              sort: 'nearby',
            })
          }
          onClear={() =>
            onChange({
              locationLabel: '',
              locationLat: null,
              locationLng: null,
            })
          }
        />
      </div>

      {/* District */}
      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">District</label>
        <select
          value={filters.district}
          onChange={(e) => onChange({ district: e.target.value })}
          className="input-field py-2 text-xs"
        >
          <option value="all">All Districts (25)</option>
          {SRI_LANKA_DISTRICTS.map((d) => (
            <option key={d.name} value={d.name}>
              {d.name} {!d.active ? '(Coming soon)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Nearby University */}
      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
          Near University
        </label>
        <select
          value={filters.university}
          onChange={(e) => onChange({ university: e.target.value })}
          className="input-field py-2 text-xs"
        >
          <option value="">Any location</option>
          {UNIVERSITIES.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} ({u.shortName})
            </option>
          ))}
        </select>
      </div>

      {/* Distance */}
      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">Distance</label>
        <select
          value={filters.maxDistance}
          onChange={(e) => onChange({ maxDistance: Number(e.target.value) })}
          className="input-field py-2 text-xs"
        >
          {DISTANCE_OPTIONS.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      {/* Price range */}
      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
          Monthly Budget (LKR)
        </label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            step="1000"
            placeholder="Min"
            value={filters.minPrice}
            onChange={(e) => onChange({ minPrice: e.target.value })}
            className="input-field py-2 text-xs"
          />
          <input
            type="number"
            min="0"
            step="1000"
            placeholder="Max"
            value={filters.maxPrice}
            onChange={(e) => onChange({ maxPrice: e.target.value })}
            className="input-field py-2 text-xs"
          />
        </div>
      </div>

      {/* Property type & Occupancy */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">Type</label>
          <select
            value={filters.propertyType}
            onChange={(e) => onChange({ propertyType: e.target.value })}
            className="input-field py-2 text-xs"
          >
            <option value="all">All types</option>
            {PROPERTY_TYPES.map((pt) => (
              <option key={pt.value} value={pt.value}>
                {pt.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">Occupancy</label>
          <select
            value={filters.occupancy}
            onChange={(e) => onChange({ occupancy: e.target.value })}
            className="input-field py-2 text-xs"
          >
            <option value="all">Any</option>
            {OCCUPANCY_TYPES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Rating & Payment */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">Min Rating</label>
          <select
            value={filters.minRating}
            onChange={(e) => onChange({ minRating: Number(e.target.value) })}
            className="input-field py-2 text-xs"
          >
            <option value={0}>Any rating</option>
            <option value={3}>3.0+ stars</option>
            <option value={4}>4.0+ stars</option>
            <option value={4.5}>4.5+ stars</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">Payment</label>
          <select
            value={filters.paymentMode}
            onChange={(e) => onChange({ paymentMode: e.target.value })}
            className="input-field py-2 text-xs"
          >
            <option value="all">Monthly / Daily</option>
            <option value="monthly">Monthly</option>
            <option value="daily">Daily stays</option>
          </select>
        </div>
      </div>

      {/* Availability, Min Persons & Water Status */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">Availability</label>
          <select
            value={filters.availability || 'all'}
            onChange={(e) => onChange({ availability: e.target.value })}
            className="input-field py-2 text-xs"
          >
            <option value="all">All statuses</option>
            {AVAILABILITY_STATUSES.map((a) => (
              <option key={a.value} value={a.value}>{a.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">Persons</label>
          <select
            value={filters.minPersons || 0}
            onChange={(e) => onChange({ minPersons: Number(e.target.value) })}
            className="input-field py-2 text-xs"
          >
            <option value={0}>Any</option>
            <option value={1}>1+ person</option>
            <option value={2}>2+ persons</option>
            <option value={3}>3+ persons</option>
            <option value={5}>5+ persons</option>
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">Water Supply</label>
        <select
          value={filters.waterStatus || 'all'}
          onChange={(e) => onChange({ waterStatus: e.target.value })}
          className="input-field py-2 text-xs"
        >
          <option value="all">Any water status</option>
          {WATER_STATUSES.map((w) => (
            <option key={w.value} value={w.value}>{w.label}</option>
          ))}
        </select>
      </div>

      {/* Toggles */}
      <div className="space-y-2.5 border-t border-slate-100 pt-3">
        <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-slate-700">
          <span>Available now only</span>
          <input
            type="checkbox"
            checked={filters.availableOnly}
            onChange={(e) => onChange({ availableOnly: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-slate-700">
          <span>Verified owners only</span>
          <input
            type="checkbox"
            checked={filters.verifiedOnly}
            onChange={(e) => onChange({ verifiedOnly: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
        </label>
      </div>

      {/* Facilities */}
      <div className="border-t border-slate-100 pt-3">
        <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Facilities</label>
        <div className="flex flex-wrap gap-1.5">
          {FACILITIES.map((f) => {
            const active = filters.facilities.includes(f.id);
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => toggleFacility(f.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
