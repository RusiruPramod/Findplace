import React, { useMemo, useState, useEffect } from 'react';
import { GraduationCap, LocateFixed, Navigation } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND } from '../config/brand';
import { UNIVERSITIES } from '../data/locations';
import { haversineDistanceKm } from '../services/geo';
import MapExplorer from '../components/property/MapExplorer';
import LocationPromptModal from '../components/property/LocationPromptModal';
import PropertyCard from '../components/property/PropertyCard';

export default function MapPage() {
  const { state, autoLocationEnabled, userLocation, locatingUser } = useApp();
  const [center, setCenter] = useState(BRAND.defaultCenter);
  const [gender, setGender] = useState('all');
  const [selectedId, setSelectedId] = useState('prop-1');
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [locModalMode, setLocModalMode] = useState('picker');

  useEffect(() => {
    if (autoLocationEnabled && userLocation) {
      setCenter({ lat: userLocation.lat, lng: userLocation.lng });
    }
  }, [autoLocationEnabled, userLocation]);

  const items = useMemo(() => {
    return state.properties
      .filter((p) => p.approvalStatus === 'approved' && (gender === 'all' || p.gender === gender))
      .map((p) => ({ ...p, distanceKm: haversineDistanceKm(center.lat, center.lng, p.lat, p.lng) }))
      .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  }, [state.properties, center, gender]);

  const selectedProp = items.find((p) => p.id === selectedId) || items[0] || null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Map Explorer</h1>
          <p className="text-sm text-slate-500">Pick a university or tap a price pin to preview nearby boardings.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {['all', 'male', 'female', 'both'].map((g) => (
            <button
              key={g}
              onClick={() => setGender(g)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
                gender === g ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {g}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setLocModalMode('picker');
              setLocModalOpen(true);
            }}
            disabled={locatingUser}
            className="btn-secondary py-1.5 text-xs"
          >
            <LocateFixed className={`h-3.5 w-3.5 text-brand-600 ${locatingUser ? 'animate-pulse' : ''}`} />
            {userLocation ? userLocation.label : 'Your location'}
          </button>
          <button
            type="button"
            onClick={() => {
              setLocModalMode('directions');
              setLocModalOpen(true);
            }}
            className="btn-primary py-1.5 text-xs"
          >
            <Navigation className="h-3.5 w-3.5" />
            Directions
          </button>
        </div>
      </div>

      {/* University Quick Jump */}
      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
        {UNIVERSITIES.filter((u) => u.district === 'Colombo').map((u) => (
          <button
            key={u.id}
            onClick={() => setCenter({ lat: u.lat, lng: u.lng })}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
          >
            <GraduationCap className="h-3.5 w-3.5 text-brand-600" />
            {u.shortName}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <MapExplorer
            properties={items}
            center={center}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onCenterChange={(c) => setCenter({ lat: c.lat, lng: c.lng })}
            heightClass="h-[520px] lg:h-[640px]"
          />
        </div>
        <div className="space-y-4 lg:col-span-4 lg:max-h-[640px] lg:overflow-y-auto lg:pr-1">
          {items.map((property) => (
            <div
              key={property.id}
              className={`rounded-2xl transition-all ${
                selectedId === property.id ? 'ring-2 ring-brand-500' : ''
              }`}
            >
              <PropertyCard
                property={property}
                distanceKm={property.distanceKm}
                compact
                onSelect={(p) => setSelectedId(p.id)}
              />
            </div>
          ))}
        </div>
      </div>

      <LocationPromptModal
        open={locModalOpen}
        onClose={() => setLocModalOpen(false)}
        mode={locModalMode}
        destination={selectedProp}
        onSelectLocation={(loc) => setCenter({ lat: loc.lat, lng: loc.lng })}
      />
    </div>
  );
}
