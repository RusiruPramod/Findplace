import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { GoogleMap, useJsApiLoader, MarkerF, InfoWindowF } from '@react-google-maps/api';
import { MapPin, Navigation, ArrowRight, LocateFixed } from 'lucide-react';
import { googleMapsApiKey, isGoogleMapsConfigured } from '../../config/firebase';
import { UNIVERSITIES } from '../../data/locations';
import { formatCurrency, formatDistance, haversineDistanceKm } from '../../services/geo';
import { estimateTravelTimeMinutes, formatTravelTime } from '../../services/googlePlaces';
import { GenderBadge, AvailabilityBadge, WaterStatusBadge, RatingPill } from '../common/Badges';
import { buildPropertyPlaceholder, handleImageError } from '../../utils/imageFallback';
import LocationPromptModal from './LocationPromptModal';

const GOOGLE_LIBS = ['places'];

function GoogleMapInner({ properties, center, zoom = 13, selectedId, onSelect, maskNames = false }) {
  const { isLoaded } = useJsApiLoader({
    id: 'findplace-google-maps',
    googleMapsApiKey,
    libraries: GOOGLE_LIBS,
  });

  if (!isLoaded) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading Google Maps...
      </div>
    );
  }

  const selectedIndex = properties.findIndex((p) => p.id === selectedId);
  const selected = selectedIndex >= 0 ? properties[selectedIndex] : null;

  return (
    <GoogleMap
      mapContainerStyle={{ width: '100%', height: '100%' }}
      center={center}
      zoom={zoom}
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
            <p className="text-sm font-bold text-slate-900">
              {maskNames ? `Result ${String(selectedIndex + 1).padStart(2, '0')}` : selected.name}
            </p>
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
 * FREE Real Street Map powered by Leaflet + OpenStreetMap tiles.
 * Displays stored boarding lat/lng coordinates with price pins, university landmarks,
 * clickable map re-centering, and a rich preview card with Google Maps Directions deep link.
 * Zero billing or API key required!
 */
function FreeOpenStreetMap({
  properties,
  center,
  zoom = 13,
  selectedId,
  onSelect,
  heightClass = 'h-[480px]',
  onCenterChange,
  maskNames = false,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const [directionsTarget, setDirectionsTarget] = useState(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);

    map.on('click', (e) => {
      onCenterChange?.({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
        label: 'Selected map point',
      });
    });

    mapRef.current = map;
    markersLayerRef.current = layer;

    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-center smoothly when center or zoom changes
  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView([center.lat, center.lng], zoom, { animate: true });
  }, [center.lat, center.lng, zoom]);

  // Redraw markers whenever properties, center, or selectedId change
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    // Subtle radius ring around search anchor
    L.circle([center.lat, center.lng], {
      radius: 1500,
      color: '#2563EB',
      weight: 1.5,
      opacity: 0.35,
      fillColor: '#3B82F6',
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(layer);

    // Anchor center dot
    L.circleMarker([center.lat, center.lng], {
      radius: 7,
      color: '#FFFFFF',
      weight: 3,
      fillColor: '#2563EB',
      fillOpacity: 1,
      interactive: false,
    }).addTo(layer);

    // University landmark chips across Sri Lanka
    UNIVERSITIES.forEach((u) => {
      const uniIcon = L.divIcon({
        className: 'findplace-uni-pin',
        html: `<div style="white-space:nowrap;display:inline-flex;align-items:center;gap:4px;background:rgba(255,255,255,0.95);border:1px solid #cbd5e1;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:700;color:#1e293b;box-shadow:0 2px 6px rgba(15,23,42,0.12);">🎓 ${u.shortName}</div>`,
        iconAnchor: [24, 12],
      });
      L.marker([u.lat, u.lng], { icon: uniIcon })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onCenterChange?.({ lat: u.lat, lng: u.lng, label: u.name });
        })
        .addTo(layer);
    });

    // Boarding price pins
    properties.forEach((p) => {
      if (p.lat == null || p.lng == null) return;
      const active = p.id === selectedId;
      const occupied = p.availability === 'occupied';
      const bg = active ? '#0F172A' : occupied ? '#E2E8F0' : '#2563EB';
      const fg = active ? '#FFFFFF' : occupied ? '#475569' : '#FFFFFF';
      const scale = active ? 'transform:scale(1.12);box-shadow:0 0 0 4px rgba(59,130,246,0.35),0 6px 14px rgba(15,23,42,0.22);' : 'box-shadow:0 4px 10px rgba(15,23,42,0.18);';
      const label = `${Math.round(p.monthlyPrice / 1000)}k`;

      const pinIcon = L.divIcon({
        className: 'findplace-price-pin',
        html: `<div style="background:${bg};color:${fg};${scale}border-radius:9999px;padding:4px 10px;font-size:11px;font-weight:800;white-space:nowrap;border:2px solid #fff;cursor:pointer;transition:transform 0.15s;">${label}</div>`,
        iconAnchor: [22, 14],
      });

      L.marker([p.lat, p.lng], { icon: pinIcon, zIndexOffset: active ? 500 : 100 })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelect(p.id);
        })
        .addTo(layer);
    });
  }, [properties, center, selectedId, onSelect, onCenterChange]);

  const selected = properties.find((p) => p.id === selectedId);
  const selectedDist = selected ? haversineDistanceKm(center.lat, center.lng, selected.lat, selected.lng) : null;
  const selectedTravelMins = selectedDist != null ? estimateTravelTimeMinutes(selectedDist, 'driving') : null;

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-[#EDF3F9] ${heightClass}`}>
      <div ref={containerRef} className="h-full w-full z-0" />

      {/* Header badge */}
      <div className="pointer-events-none absolute left-3 top-3 z-[400] flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur-sm">
        <MapPin className="h-3.5 w-3.5 text-brand-600" />
        <span>
          OpenStreetMap · {properties.length} {properties.length === 1 ? 'stay' : 'stays'}
        </span>
      </div>

      {/* Re-center button */}
      <button
        type="button"
        onClick={() => mapRef.current?.setView([center.lat, center.lng], 13, { animate: true })}
        className="absolute right-3 top-20 z-[400] flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-brand-600 shadow-sm hover:bg-slate-50"
        title="Re-center map"
      >
        <LocateFixed className="h-4 w-4" />
      </button>

      {/* Selected Property Preview Card */}
      {selected && (
        <div className="absolute bottom-3 left-3 right-3 z-[450] sm:left-3 sm:right-auto sm:w-80">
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
                  <h4 className="truncate text-sm font-bold text-slate-900">
                    {maskNames
                      ? `Result ${String(Math.max(1, properties.findIndex((p) => p.id === selected.id) + 1)).padStart(2, '0')}`
                      : selected.name}
                  </h4>
                  <button
                    type="button"
                    onClick={() => onSelect(null)}
                    className="text-xs font-bold text-slate-400 hover:text-slate-600"
                  >
                    ✕
                  </button>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  <GenderBadge gender={selected.gender} />
                  <AvailabilityBadge status={selected.availability} />
                  <WaterStatusBadge status={selected.waterStatus || 'available'} />
                  <RatingPill rating={selected.rating} />
                </div>
                <p className="mt-1 text-[11px] font-medium text-slate-500">
                  {selected.availablePersons ?? selected.availableBeds ?? 0} person(s) open
                  {selectedDist != null && (
                    <>
                      {' · '}
                      <span className="inline-flex items-center gap-0.5 text-brand-700 font-semibold">
                        <Navigation className="h-3 w-3" />
                        {formatDistance(selectedDist)} ({formatTravelTime(selectedTravelMins)})
                      </span>
                    </>
                  )}
                </p>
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
  zoom = 13,
  selectedId,
  onSelect,
  heightClass = 'h-[480px]',
  onCenterChange,
  maskNames = false,
}) {
  if (isGoogleMapsConfigured) {
    return (
      <div className={`w-full overflow-hidden rounded-2xl border border-slate-200 ${heightClass}`}>
        <GoogleMapInner
          properties={properties}
          center={center}
          zoom={zoom}
          selectedId={selectedId}
          onSelect={onSelect}
          maskNames={maskNames}
        />
      </div>
    );
  }
  return (
    <FreeOpenStreetMap
      properties={properties}
      center={center}
      zoom={zoom}
      selectedId={selectedId}
      onSelect={onSelect}
      heightClass={heightClass}
      onCenterChange={onCenterChange}
      maskNames={maskNames}
    />
  );
}
