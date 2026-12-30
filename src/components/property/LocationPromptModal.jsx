import React, { useState, useEffect } from 'react';
import {
  LocateFixed,
  Navigation,
  MapPin,
  GraduationCap,
  Car,
  Footprints,
  Bus,
  ExternalLink,
  ArrowUpDown,
  Search,
  ShieldCheck,
} from 'lucide-react';
import Modal from '../common/Modal';
import { useApp } from '../../context/AppContext';
import { COLOMBO_CITIES, UNIVERSITIES } from '../../data/locations';
import { formatDistance, haversineDistanceKm } from '../../services/geo';
import { searchSriLankaPlaces } from '../../services/geocoding';

const TRAVEL_MODES = [
  { id: 'driving', label: 'Drive', icon: Car, avgKmh: 24 },
  { id: 'transit', label: 'Bus / Train', icon: Bus, avgKmh: 16 },
  { id: 'walking', label: 'Walk', icon: Footprints, avgKmh: 4.8 },
];

/**
 * Google Maps–style "Turn on your location / Choose your location & Directions" modal.
 * mode: 'picker' | 'directions'
 */
export default function LocationPromptModal({
  open,
  onClose,
  mode = 'picker',
  destination = null,
  onSelectLocation,
}) {
  const { userLocation, locatingUser, detectUserLocation, toggleAutoLocation } = useApp();
  const [search, setSearch] = useState('');
  const [osmResults, setOsmResults] = useState([]);
  const [searchingOsm, setSearchingOsm] = useState(false);
  const [origin, setOrigin] = useState(null);
  const [travelMode, setTravelMode] = useState('driving');
  const [promptDismissed, setPromptDismissed] = useState(false);

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setOsmResults([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      setSearchingOsm(true);
      const found = await searchSriLankaPlaces(q);
      setOsmResults(found);
      setSearchingOsm(false);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (open) {
      setSearch('');
      setPromptDismissed(false);
      if (userLocation) setOrigin(userLocation);
    }
  }, [open, userLocation]);

  const handleTurnOnLocation = async () => {
    const loc = await detectUserLocation({ silent: false });
    await toggleAutoLocation(true);
    setOrigin(loc);
    if (mode === 'picker') {
      onSelectLocation?.(loc);
      onClose?.();
    }
  };

  const handlePickPreset = (place) => {
    const loc = { lat: place.lat, lng: place.lng, label: place.name, source: 'preset' };
    setOrigin(loc);
    if (mode === 'picker') {
      onSelectLocation?.(loc);
      onClose?.();
    }
  };

  const allPlaces = [
    ...UNIVERSITIES.filter((u) => u.district === 'Colombo').map((u) => ({
      id: `uni-${u.id}`,
      name: u.name,
      sub: 'University',
      lat: u.lat,
      lng: u.lng,
      type: 'uni',
    })),
    ...COLOMBO_CITIES.map((c) => ({
      id: `city-${c.name}`,
      name: c.name,
      sub: 'Colombo District',
      lat: c.lat,
      lng: c.lng,
      type: 'city',
    })),
  ];

  const filteredPlaces = search.trim()
    ? [
        ...allPlaces.filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase())),
        ...osmResults.filter(
          (o) => !allPlaces.some((p) => p.name.toLowerCase() === o.name.toLowerCase())
        ),
      ]
    : allPlaces.slice(0, 10);

  const activeMode = TRAVEL_MODES.find((m) => m.id === travelMode) || TRAVEL_MODES[0];
  const distanceKm =
    mode === 'directions' && origin && destination
      ? haversineDistanceKm(origin.lat, origin.lng, destination.lat, destination.lng)
      : null;
  const etaMinutes = distanceKm != null ? Math.max(2, Math.round((distanceKm / activeMode.avgKmh) * 60)) : null;

  const googleMapsDirUrl =
    destination
      ? destination.googleMapsUrl ||
        `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}&travelmode=${travelMode}${
          origin ? `&origin=${origin.lat},${origin.lng}` : ''
        }`
      : '#';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'directions' ? 'Directions' : 'Choose location'}
      subtitle={
        mode === 'directions' && destination
          ? `To ${destination.name}`
          : 'Select "Your location" or pick a starting area'
      }
      size="md"
    >
      <div className="space-y-4">
        {/* Google Maps–style "Turn on your location" prompt card */}
        {!userLocation && !promptDismissed && (
          <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white shadow-sm">
                <LocateFixed className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h4 className="text-sm font-bold text-slate-900">
                  Turn on your location?
                </h4>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  For accurate nearby boardings, distance, and step-by-step directions, let Findplace use your device location.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={locatingUser}
                    onClick={handleTurnOnLocation}
                    className="btn-primary py-2 px-4 text-xs"
                  >
                    <Navigation className={`h-3.5 w-3.5 ${locatingUser ? 'animate-pulse' : ''}`} />
                    {locatingUser ? 'Turning on location...' : 'Turn on location'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromptDismissed(true)}
                    className="btn-ghost py-2 px-3 text-xs text-slate-600"
                  >
                    No thanks
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Directions From / To inputs */}
        {mode === 'directions' && destination && (
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-center gap-1 py-1">
                <span className="h-3 w-3 rounded-full border-2 border-brand-600 bg-white" />
                <span className="h-6 w-px border-l border-dashed border-slate-300" />
                <MapPin className="h-4 w-4 text-rose-500" />
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <span className="truncate text-xs font-semibold text-slate-800">
                    {origin ? origin.label : 'Choose starting point'}
                  </span>
                  <button
                    type="button"
                    onClick={handleTurnOnLocation}
                    disabled={locatingUser}
                    className="ml-2 shrink-0 text-[11px] font-bold text-brand-600 hover:underline"
                  >
                    {locatingUser ? 'Locating...' : 'Your location'}
                  </button>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <span className="truncate text-xs font-bold text-slate-900">{destination.name}</span>
                  <span className="ml-2 text-[10px] font-semibold uppercase text-slate-400">Dest</span>
                </div>
              </div>
              <div className="text-slate-300">
                <ArrowUpDown className="h-4 w-4" />
              </div>
            </div>

            {/* Travel Modes */}
            <div className="mt-3 grid grid-cols-3 gap-2">
              {TRAVEL_MODES.map((m) => {
                const Icon = m.icon;
                const active = travelMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTravelMode(m.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors ${
                      active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            {/* Live Distance & ETA */}
            {distanceKm != null && (
              <div className="mt-3 flex items-center justify-between rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs">
                <div>
                  <span className="font-extrabold text-emerald-800">{etaMinutes} min</span>
                  <span className="text-emerald-700"> ({formatDistance(distanceKm)}) via {activeMode.label}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                  <ShieldCheck className="h-3 w-3" /> Approx.
                </span>
              </div>
            )}

            <a
              href={googleMapsDirUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-primary mt-3 w-full py-2.5 text-xs"
            >
              <Navigation className="h-4 w-4" />
              Open Directions in Google Maps
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {/* Quick "Your location" row */}
        <button
          type="button"
          onClick={handleTurnOnLocation}
          disabled={locatingUser}
          className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 px-4 py-3 text-left transition-colors hover:border-brand-400 hover:bg-brand-50/50"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
            <LocateFixed className={`h-4.5 w-4.5 ${locatingUser ? 'animate-pulse' : ''}`} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-brand-700">Your location</p>
            <p className="truncate text-xs text-slate-500">
              {userLocation
                ? `Active: ${userLocation.label}`
                : 'Turn on device GPS to select your current location'}
            </p>
          </div>
        </button>

        {/* Search & Pick any city / university */}
        <div className="space-y-2">
          <div className="relative">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Or pick a starting point (e.g. Nugegoda, UoC)..."
              className="input-field py-2 pl-10 text-xs"
            />
          </div>

          <div className="max-h-52 space-y-1 overflow-y-auto pr-1">
            {searchingOsm && (
              <p className="px-3 py-1.5 text-[11px] font-medium text-brand-600">Searching Sri Lanka locations...</p>
            )}
            {filteredPlaces.map((place) => (
              <button
                key={place.id}
                type="button"
                onClick={() => handlePickPreset(place)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-slate-50"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                  {place.type === 'uni' ? (
                    <GraduationCap className="h-4 w-4 text-brand-600" />
                  ) : (
                    <MapPin className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-800">{place.name}</p>
                  <p className="text-[11px] text-slate-400">{place.sub}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
