import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { GoogleMap, useJsApiLoader, MarkerF, InfoWindowF } from '@react-google-maps/api';
import { MapPin, Navigation, ZoomIn, ZoomOut, GraduationCap, ArrowRight, LocateFixed } from 'lucide-react';
import { googleMapsApiKey, isGoogleMapsConfigured } from '../../config/firebase';
import { UNIVERSITIES } from '../../data/locations';
import { formatCurrency, formatDistance, haversineDistanceKm } from '../../services/geo';
import { GenderBadge, RatingPill } from '../common/Badges';
import { buildPropertyPlaceholder, handleImageError } from '../../utils/imageFallback';
import LocationPromptModal from './LocationPromptModal';

function GoogleMapInner({ properties, center, selectedId, onSelect }) {
  const { isLoaded } = useJsApiLoader({
    id: 'findplace-google-maps',
    googleMapsApiKey,
  });

  if (!isLoaded) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading Google Maps...
      </div>
    );
  }

  const selected = properties.find((p) => p.id === selectedId);

  return (
    <GoogleMap
      mapContainerStyle={{ width: '100%', height: '100%' }}
      center={center}
      zoom={13}
      options={{
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
      }}
    >
      {properties.map((p) => (
        <MarkerF
          key={p.id}
          position={{ lat: p.lat, lng: p.lng }}
          label={{
            text: `${Math.round(p.monthlyPrice / 1000)}k`,
            color: '#ffffff',
            fontSize: '11px',
            fontWeight: '700',
          }}
          onClick={() => onSelect(p.id)}
        />
      ))}
      {selected && (
        <InfoWindowF position={{ lat: selected.lat, lng: selected.lng }} onCloseClick={() => onSelect(null)}>
          <div className="w-56 p-1">
            <p className="text-sm font-bold text-slate-900">{selected.name}</p>
            <p className="text-xs text-slate-500">{selected.city}</p>
            <p className="mt-1 text-xs font-extrabold text-brand-600">{formatCurrency(selected.monthlyPrice)}/mo</p>
            <Link
              to={`/property/${selected.slug}`}
              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
            >
              View details <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </InfoWindowF>
      )}
    </GoogleMap>
  );
}

/**
 * Interactive Colombo vector pin map fallback when VITE_GOOGLE_MAPS_API_KEY is not set.
 * Projects real lat/lng coordinates with zoom, university landmarks, clickable price pins, and preview card.
 */
function InteractiveColomboMap({ properties, center, selectedId, onSelect, heightClass = 'h-[480px]', onCenterChange }) {
  const [zoom, setZoom] = useState(1);
  const [directionsTarget, setDirectionsTarget] = useState(null);

  const bounds = useMemo(() => {
    const lats = properties.map((p) => p.lat).concat([center.lat, 6.79, 6.94]);
    const lngs = properties.map((p) => p.lng).concat([center.lng, 79.84, 79.98]);
    const minLat = Math.min(...lats) - 0.015;
    const maxLat = Math.max(...lats) + 0.015;
    const minLng = Math.min(...lngs) - 0.015;
    const maxLng = Math.max(...lngs) + 0.015;
    return { minLat, maxLat, minLng, maxLng };
  }, [properties, center]);

  const project = (lat, lng) => {
    const xRaw = ((lng - bounds.minLng) / (bounds.maxLng - bounds.minLng || 0.01)) * 100;
    const yRaw = ((bounds.maxLat - lat) / (bounds.maxLat - bounds.minLat || 0.01)) * 100;
    const x = 50 + (xRaw - 50) * zoom;
    const y = 50 + (yRaw - 50) * zoom;
    return { left: `${Math.min(96, Math.max(4, x))}%`, top: `${Math.min(92, Math.max(8, y))}%` };
  };

  const selected = properties.find((p) => p.id === selectedId);
  const selectedDist = selected ? haversineDistanceKm(center.lat, center.lng, selected.lat, selected.lng) : null;
  const colomboUnis = UNIVERSITIES.filter((u) => u.district === 'Colombo');

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-[#EDF3F9] ${heightClass}`}>
      {/* Stylized subtle coastline & arterial roads SVG */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 100">
        {/* Ocean on west */}
        <path d="M0,0 L16,0 L14,35 L18,70 L16,100 L0,100 Z" fill="#CFE4FC" opacity="0.7" />
        {/* Beira lake hint */}
        <ellipse cx="22" cy="18" rx="4" ry="2.2" fill="#CFE4FC" opacity="0.85" />
        {/* Grid roads */}
        <path d="M18,0 L20,100" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.9" />
        <path d="M16,25 L100,28" stroke="#FFFFFF" strokeWidth="1" opacity="0.85" />
        <path d="M18,52 L100,45" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.8" />
        <path d="M40,0 L48,100" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.75" />
        <path d="M68,0 L65,100" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.7" />
        {/* Green parks */}
        <circle cx="32" cy="30" r="4.5" fill="#D1FAE5" opacity="0.85" />
        <circle cx="56" cy="56" r="5" fill="#D1FAE5" opacity="0.65" />
        <text x="6" y="55" fill="#60A5FA" fontSize="2.5" fontWeight="600" transform="rotate(-90 6 55)">
          INDIAN OCEAN
        </text>
      </svg>

      {/* Center / Search anchor dot */}
      <div
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
        style={project(center.lat, center.lng)}
      >
        <div className="h-24 w-24 rounded-full border border-brand-400/40 bg-brand-500/10" />
        <div className="absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand-600 shadow" />
      </div>

      {/* University landmarks */}
      {colomboUnis.map((u) => (
        <button
          key={u.id}
          type="button"
          onClick={() => onCenterChange?.({ lat: u.lat, lng: u.lng, label: u.name })}
          style={project(u.lat, u.lng)}
          className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-full border border-slate-200 bg-white/90 px-2 py-0.5 text-[10px] font-bold text-slate-700 shadow-sm hover:border-brand-400 hover:text-brand-700"
          title={`Center near ${u.name}`}
        >
          <GraduationCap className="h-3 w-3 text-brand-600" />
          {u.shortName}
        </button>
      ))}

      {/* Property Price Pins */}
      {properties.map((p) => {
        const active = p.id === selectedId;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelect(p.id)}
            style={project(p.lat, p.lng)}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full px-2.5 py-1 text-xs font-extrabold shadow-md transition-all ${
              active
                ? 'z-30 scale-110 bg-slate-900 text-white ring-4 ring-brand-400/40'
                : p.availability === 'occupied'
                  ? 'z-10 bg-slate-200 text-slate-600 hover:z-20'
                  : 'z-10 bg-brand-600 text-white hover:z-20 hover:scale-105 hover:bg-brand-700'
            }`}
          >
            {Math.round(p.monthlyPrice / 1000)}k
          </button>
        );
      })}

      {/* Map Header Badge */}
      <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur-sm">
        <MapPin className="h-3.5 w-3.5 text-brand-600" />
        <span>Colombo Interactive Map ({properties.length} stays)</span>
      </div>

      {/* Controls */}
      <div className="absolute right-3 top-3 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.9, z + 0.2))}
          className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-700 shadow-sm hover:bg-slate-50"
          aria-label="Zoom in"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.8, z - 0.2))}
          className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-700 shadow-sm hover:bg-slate-50"
          aria-label="Zoom out"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom(1)}
          className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm hover:bg-slate-50"
          aria-label="Reset zoom"
        >
          <LocateFixed className="h-4 w-4" />
        </button>
      </div>

      {/* Selected Property Preview Card */}
      {selected && (
        <div className="absolute bottom-3 left-3 right-3 z-40 sm:left-3 sm:right-auto sm:w-80">
          <div className="flex overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card-hover">
            <img
              src={selected.images?.[0] || buildPropertyPlaceholder(selected.name)}
              alt={selected.name}
              onError={(e) => handleImageError(e, selected.name)}
              className="h-28 w-28 shrink-0 object-cover"
            />
            <div className="flex min-w-0 flex-1 flex-col justify-between p-3">
              <div>
                <div className="flex items-start justify-between gap-1">
                  <h4 className="truncate text-sm font-bold text-slate-900">{selected.name}</h4>
                  <button
                    type="button"
                    onClick={() => onSelect(null)}
                    className="text-xs font-bold text-slate-400 hover:text-slate-600"
                  >
                    ✕
                  </button>
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <GenderBadge gender={selected.gender} />
                  <RatingPill rating={selected.rating} />
                </div>
                {selectedDist != null && (
                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                    <Navigation className="h-3 w-3 text-brand-600" />
                    {formatDistance(selectedDist)} from pin
                  </p>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-brand-700">
                  {formatCurrency(selected.monthlyPrice)}/mo
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDirectionsTarget(selected)}
                    className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-1 text-[11px] font-bold text-brand-700 hover:bg-brand-100"
                  >
                    <Navigation className="h-3 w-3" />
                    Directions
                  </button>
                  <Link
                    to={`/property/${selected.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 hover:text-brand-600"
                  >
                    Open <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Env hint */}
      <div className="pointer-events-none absolute bottom-3 right-3 hidden rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-medium text-slate-500 backdrop-blur-sm md:block">
        Add VITE_GOOGLE_MAPS_API_KEY for live Google Maps tiles
      </div>

      <LocationPromptModal
        open={Boolean(directionsTarget)}
        onClose={() => setDirectionsTarget(null)}
        mode="directions"
        destination={directionsTarget}
      />
    </div>
  );
}

export default function MapExplorer({
  properties,
  center = { lat: 6.9061, lng: 79.8608 },
  selectedId,
  onSelect,
  heightClass = 'h-[480px]',
  onCenterChange,
}) {
  if (isGoogleMapsConfigured) {
    return (
      <div className={`w-full overflow-hidden rounded-2xl border border-slate-200 ${heightClass}`}>
        <GoogleMapInner properties={properties} center={center} selectedId={selectedId} onSelect={onSelect} />
      </div>
    );
  }
  return (
    <InteractiveColomboMap
      properties={properties}
      center={center}
      selectedId={selectedId}
      onSelect={onSelect}
      heightClass={heightClass}
      onCenterChange={onCenterChange}
    />
  );
}
