import React, { useState, useEffect, useRef, useMemo } from 'react';
import { MapPin, ChevronDown, Search, X, Loader2 } from 'lucide-react';
import { SRI_LANKA_DISTRICTS, SRI_LANKA_TOWNS } from '../../data/locations';
import { searchSriLankaPlaces } from '../../services/geocoding';

/**
 * Searchable select box covering all Sri Lankan districts & towns
 * (Colombo, Galle, Matara, Kandy, Kurunegala, Jaffna, etc.) + live OpenStreetMap lookup.
 */
export default function SriLankaLocationSelect({
  value = '',
  placeholder = 'Select or search any town in Sri Lanka...',
  onSelect,
  onClear,
  allowAllOption = true,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [osmMatches, setOsmMatches] = useState([]);
  const [loadingOsm, setLoadingOsm] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    const q = search.trim();
    if (!open || q.length < 2) {
      setOsmMatches([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      setLoadingOsm(true);
      const found = await searchSriLankaPlaces(q);
      setOsmMatches(found);
      setLoadingOsm(false);
    }, 350);
    return () => clearTimeout(timer);
  }, [search, open]);

  const allLocalLocations = useMemo(() => {
    const islandItem = {
      id: 'all-sri-lanka',
      name: 'Sri Lanka (All 25 Districts)',
      district: 'Islandwide',
      lat: 7.8731,
      lng: 80.7718,
      kind: 'Country',
    };
    const townItems = SRI_LANKA_TOWNS.map((t) => ({
      id: `town-${t.name}`,
      name: t.name,
      district: t.district,
      lat: t.lat,
      lng: t.lng,
      kind: 'Town',
    }));
    const districtItems = SRI_LANKA_DISTRICTS.map((d) => ({
      id: `dist-${d.name}`,
      name: `${d.name} District`,
      district: d.name,
      lat: d.lat,
      lng: d.lng,
      kind: `${d.province} Province`,
    }));
    return [islandItem, ...townItems, ...districtItems];
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allLocalLocations;
    const local = allLocalLocations.filter(
      (item) => item.name.toLowerCase().includes(q) || item.district.toLowerCase().includes(q)
    );
    const remote = osmMatches
      .filter((o) => !local.some((l) => l.name.toLowerCase() === o.name.toLowerCase()))
      .map((o) => ({
        id: o.id,
        name: o.name,
        district: o.sub || 'Sri Lanka',
        lat: o.lat,
        lng: o.lng,
        kind: 'Sri Lanka Map',
      }));
    return [...local, ...remote];
  }, [search, allLocalLocations, osmMatches]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-brand-500 focus:outline-none"
      >
        <span className="flex min-w-0 items-center gap-2">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-600" />
          <span className={`truncate ${value ? 'text-slate-900' : 'text-slate-400 font-normal'}`}>
            {value || placeholder}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {value && onClear && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onClear();
                setSearch('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.stopPropagation();
                  onClear();
                }
              }}
              className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              title="Clear location"
            >
              <X className="h-3 w-3" />
            </span>
          )}
          <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-[600] mt-1.5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card-hover">
          <div className="border-b border-slate-100 p-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Type Galle, Matara, Kandy, Colombo..."
                className="w-full rounded-lg bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto p-1">
            {allowAllOption && !search.trim() && (
              <button
                type="button"
                onClick={() => {
                  onClear?.();
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold text-brand-700 hover:bg-brand-50"
              >
                <span>All Sri Lanka (25 Districts)</span>
                <span className="text-[10px] font-medium text-slate-400">Default</span>
              </button>
            )}

            {loadingOsm && (
              <div className="flex items-center gap-2 px-3 py-2 text-[11px] text-brand-600">
                <Loader2 className="h-3 w-3 animate-spin" />
                Searching Sri Lanka map...
              </div>
            )}

            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-slate-400">No matching locations found.</p>
            ) : (
              filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect?.(item);
                    setOpen(false);
                    setSearch('');
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-slate-50"
                >
                  <span className="truncate font-semibold text-slate-800">{item.name}</span>
                  <span className="shrink-0 text-[10px] font-medium text-slate-400">
                    {item.district}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
