import React, { useMemo, useState, useEffect } from 'react';
import { LocateFixed, Navigation } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND } from '../config/brand';
import { haversineDistanceKm } from '../services/geo';
import { findBoardingPlacesWithGemini, isGeminiConfigured } from '../services/geminiPlaces';
import MapExplorer from '../components/property/MapExplorer';
import LocationPromptModal from '../components/property/LocationPromptModal';
import SriLankaLocationSelect from '../components/property/SriLankaLocationSelect';
import PropertyCard from '../components/property/PropertyCard';

export default function MapPage() {
  const { state, aiProperties, addDiscoveredProperties, autoLocationEnabled, userLocation, locatingUser } = useApp();
  const [center, setCenter] = useState(BRAND.defaultCenter);
  const [selectedLabel, setSelectedLabel] = useState('');
  const [gender, setGender] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [locModalMode, setLocModalMode] = useState('picker');
  const [searchingAi, setSearchingAi] = useState(false);

  useEffect(() => {
    if (autoLocationEnabled && userLocation) {
      setCenter({ lat: userLocation.lat, lng: userLocation.lng });
      setSelectedLabel(userLocation.label || 'Your location');
    }
  }, [autoLocationEnabled, userLocation]);

  const items = useMemo(() => {
    const merged = [...state.properties.filter((p) => p.approvalStatus === 'approved'), ...aiProperties];
    const map = new Map();
    merged.forEach((p) => map.set(p.id, p));
    return Array.from(map.values())
      .filter((p) => gender === 'all' || p.gender === gender)
      .map((p) => ({ ...p, distanceKm: haversineDistanceKm(center.lat, center.lng, p.lat, p.lng) }))
      .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  }, [state.properties, aiProperties, center, gender]);

  const selectedProp = items.find((p) => p.id === selectedId) || items[0] || null;

  const handleSelectTown = async (loc) => {
    setCenter({ lat: loc.lat, lng: loc.lng });
    setSelectedLabel(loc.name);
    if (isGeminiConfigured) {
      setSearchingAi(true);
      const res = await findBoardingPlacesWithGemini(loc.name, { lat: loc.lat, lng: loc.lng });
      if (res.items.length > 0) addDiscoveredProperties(res.items);
      setSearchingAi(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Sri Lanka Map Explorer</h1>
          <p className="text-sm text-slate-500">
            Search any Sri Lankan town (Galle, Matara, Kandy, Colombo, etc.) or tap a price pin.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-64">
            <SriLankaLocationSelect
              value={selectedLabel}
              placeholder="Jump to town in Sri Lanka..."
              allowAllOption={false}
              onSelect={handleSelectTown}
              onClear={() => {
                setSelectedLabel('');
                setCenter(BRAND.defaultCenter);
              }}
            />
          </div>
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

      {searchingAi && (
        <p className="mt-3 text-xs font-semibold text-brand-600">
          Searching Google via Gemini AI for boarding places near {selectedLabel}...
        </p>
      )}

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
        onSelectLocation={(loc) => handleSelectTown({ ...loc, name: loc.label })}
      />
    </div>
  );
}
