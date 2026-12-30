import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, Link2, CheckCircle2, AlertCircle, ExternalLink } from 'lucide-react';
import { parseGoogleMapsInput, buildGoogleMapsViewUrl } from '../../utils/parseGoogleMapsLink';
import { getBrowserLocation } from '../../services/geo';

/**
 * FREE interactive OpenStreetMap coordinate picker for Service Providers.
 * Zero Google Maps API key / billing required.
 * Supports:
 *  1. Clicking / dragging the pin on the live map
 *  2. Pasting any Google Maps link or "lat, lng" coordinates
 *  3. Using current GPS location
 */
export default function CoordinatePickerMap({ lat, lng, onChange }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [pasteText, setPasteText] = useState('');
  const [pasteStatus, setPasteStatus] = useState(null); // { type: 'ok' | 'warn' | 'err', msg }
  const [locating, setLocating] = useState(false);

  const safeLat = Number.isFinite(Number(lat)) ? Number(lat) : 6.9061;
  const safeLng = Number.isFinite(Number(lng)) ? Number(lng) : 79.8608;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [safeLat, safeLng],
      zoom: 14,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'findplace-pin-picker',
      html: `<div style="width:26px;height:26px;border-radius:9999px;background:#2563EB;border:3px solid #fff;box-shadow:0 4px 12px rgba(37,99,235,0.45);display:flex;align-items:center;justify-content:center;">
        <div style="width:8px;height:8px;border-radius:9999px;background:#fff;"></div>
      </div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    });

    const marker = L.marker([safeLat, safeLng], { draggable: true, icon: pinIcon }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChange?.({
        lat: Number(pos.lat.toFixed(6)),
        lng: Number(pos.lng.toFixed(6)),
      });
    });

    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      onChange?.({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    });

    mapRef.current = map;
    markerRef.current = marker;

    // Ensure tiles size correctly when opened inside a modal
    setTimeout(() => map.invalidateSize(), 200);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep pin synced when lat/lng changes externally (city select, paste, GPS)
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    const curr = markerRef.current.getLatLng();
    if (Math.abs(curr.lat - safeLat) > 0.00001 || Math.abs(curr.lng - safeLng) > 0.00001) {
      markerRef.current.setLatLng([safeLat, safeLng]);
      mapRef.current.setView([safeLat, safeLng], Math.max(mapRef.current.getZoom(), 14), { animate: true });
    }
  }, [safeLat, safeLng]);

  const handleExtractLink = () => {
    const parsed = parseGoogleMapsInput(pasteText);
    if (!parsed) {
      setPasteStatus({
        type: 'err',
        msg: 'Could not find coordinates. Paste a full Google Maps URL or "6.9032, 79.8615".',
      });
      return;
    }
    onChange?.({ lat: parsed.lat, lng: parsed.lng });
    setPasteStatus({
      type: parsed.inSriLanka ? 'ok' : 'warn',
      msg: parsed.inSriLanka
        ? `Extracted: ${parsed.lat}, ${parsed.lng}`
        : `Extracted ${parsed.lat}, ${parsed.lng} (looks outside Sri Lanka — please verify)`,
    });
  };

  const handleUseGps = async () => {
    setLocating(true);
    try {
      const coords = await getBrowserLocation();
      const rounded = { lat: Number(coords.lat.toFixed(6)), lng: Number(coords.lng.toFixed(6)) };
      onChange?.(rounded);
      setPasteStatus({ type: 'ok', msg: `GPS set: ${rounded.lat}, ${rounded.lng}` });
    } catch {
      setPasteStatus({ type: 'warn', msg: 'GPS permission blocked. Tap the map or paste a Google Maps link instead.' });
    } finally {
      setLocating(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-slate-900">Exact Boarding Location (Free Map · Zero API Fee)</p>
          <p className="text-[11px] text-slate-500">
            Paste a Google Maps link, tap GPS, or drag the blue pin on the map to save latitude &amp; longitude.
          </p>
        </div>
        <button
          type="button"
          onClick={handleUseGps}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-brand-700"
        >
          <LocateFixed className={`h-3.5 w-3.5 ${locating ? 'animate-pulse' : ''}`} />
          {locating ? 'Getting GPS...' : 'Use My GPS'}
        </button>
      </div>

      {/* Paste Google Maps link or raw coordinates */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Link2 className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Paste Google Maps URL or 6.9032, 79.8615"
            className="input-field bg-white py-2 pl-9 text-xs"
          />
        </div>
        <button type="button" onClick={handleExtractLink} className="btn-secondary py-2 px-3 text-xs shrink-0">
          Extract Pin
        </button>
      </div>

      {pasteStatus && (
        <div
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold ${
            pasteStatus.type === 'ok'
              ? 'bg-emerald-50 text-emerald-700'
              : pasteStatus.type === 'warn'
                ? 'bg-amber-50 text-amber-800'
                : 'bg-rose-50 text-rose-700'
          }`}
        >
          {pasteStatus.type === 'ok' ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{pasteStatus.msg}</span>
        </div>
      )}

      {/* Interactive FREE OpenStreetMap */}
      <div ref={containerRef} className="h-56 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 z-0" />

      {/* Saved coordinates display */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:items-end">
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Latitude</label>
          <input
            type="number"
            step="0.000001"
            value={safeLat}
            onChange={(e) => onChange?.({ lat: Number(e.target.value), lng: safeLng })}
            className="input-field bg-white py-1.5 text-xs font-mono"
          />
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Longitude</label>
          <input
            type="number"
            step="0.000001"
            value={safeLng}
            onChange={(e) => onChange?.({ lat: safeLat, lng: Number(e.target.value) })}
            className="input-field bg-white py-1.5 text-xs font-mono"
          />
        </div>
        <a
          href={buildGoogleMapsViewUrl(safeLat, safeLng)}
          target="_blank"
          rel="noreferrer"
          className="col-span-2 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-brand-700 hover:bg-brand-50 sm:col-span-1"
        >
          Verify on Google Maps
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
