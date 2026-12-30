import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, Users, Wallet, LocateFixed } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import LocationPromptModal from './LocationPromptModal';

export default function SearchBar({ initialQuery = '', initialGender = 'all', initialBudget = 'all' }) {
  const navigate = useNavigate();
  const { t, autoLocationEnabled, userLocation } = useApp();
  const [query, setQuery] = useState(initialQuery);
  const [pickedLocation, setPickedLocation] = useState(null);
  const [gender, setGender] = useState(initialGender);
  const [budget, setBudget] = useState(initialBudget);
  const [pickerOpen, setPickerOpen] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (gender !== 'all') params.set('gender', gender);
    if (budget !== 'all') params.set('budget', budget);
    const activeLoc = pickedLocation || (autoLocationEnabled ? userLocation : null);
    if (activeLoc && !query.trim()) {
      params.set('lat', activeLoc.lat.toFixed(5));
      params.set('lng', activeLoc.lng.toFixed(5));
      params.set('sort', 'nearby');
    }
    navigate(`/explore?${params.toString()}`);
  };

  const handleSelectLocation = (loc) => {
    setPickedLocation(loc);
    setQuery(loc.source === 'gps' ? '' : loc.label);
    navigate(`/explore?lat=${loc.lat.toFixed(5)}&lng=${loc.lng.toFixed(5)}&sort=nearby`);
  };

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-slate-200/80 bg-white p-2.5 shadow-card-hover sm:p-3"
      >
        <div className="grid gap-2 md:grid-cols-12 md:items-center md:gap-0 md:divide-x md:divide-slate-100">
          {/* Location with Google Maps–style picker */}
          <div className="relative flex items-center px-3 py-2 md:col-span-4">
            <MapPin className="mr-2.5 h-5 w-5 shrink-0 text-brand-600" />
            <div className="min-w-0 flex-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {t.hero.locationLabel}
              </label>
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPickedLocation(null);
                }}
                onFocus={() => {
                  if (!query.trim()) setPickerOpen(true);
                }}
                placeholder={
                  pickedLocation?.label ||
                  (autoLocationEnabled && userLocation ? userLocation.label : t.hero.locationPlaceholder)
                }
                className="w-full bg-transparent text-sm font-semibold text-slate-900 placeholder-slate-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              title="Choose Your Location"
              className="ml-1.5 inline-flex shrink-0 items-center gap-1 rounded-xl bg-brand-50 px-2.5 py-1.5 text-[11px] font-bold text-brand-700 transition-colors hover:bg-brand-100"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Your location</span>
            </button>
          </div>

          {/* Gender */}
          <div className="flex items-center px-3 py-2 md:col-span-3">
            <Users className="mr-2.5 h-5 w-5 shrink-0 text-brand-600" />
            <div className="min-w-0 flex-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {t.hero.typeLabel}
              </label>
              <div className="mt-0.5 flex gap-1">
                {[
                  { value: 'all', label: t.common.all },
                  { value: 'male', label: t.common.male },
                  { value: 'female', label: t.common.female },
                  { value: 'both', label: t.common.both },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setGender(opt.value)}
                    className={`rounded-lg px-2 py-0.5 text-xs font-semibold transition-colors ${
                      gender === opt.value
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Budget */}
          <div className="flex items-center px-3 py-2 md:col-span-3">
            <Wallet className="mr-2.5 h-5 w-5 shrink-0 text-brand-600" />
            <div className="min-w-0 flex-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {t.hero.budgetLabel}
              </label>
              <select
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-slate-900 focus:outline-none"
              >
                <option value="all">Any budget (LKR)</option>
                <option value="0-15000">Under Rs. 15,000</option>
                <option value="10000-30000">Rs. 10,000 – 30,000</option>
                <option value="20000-40000">Rs. 20,000 – 40,000</option>
                <option value="30000-100000">Rs. 30,000+</option>
              </select>
            </div>
          </div>

          {/* Submit */}
          <div className="p-1 md:col-span-2 md:pl-3">
            <button type="submit" className="btn-primary w-full py-3 text-sm">
              <Search className="h-4 w-4" />
              <span>Search</span>
            </button>
          </div>
        </div>
      </form>

      <LocationPromptModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        mode="picker"
        onSelectLocation={handleSelectLocation}
      />
    </>
  );
}
