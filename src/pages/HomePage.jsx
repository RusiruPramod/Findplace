import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Search,
  LocateFixed,
  Loader2,
  CheckCircle2,
  X,
  ArrowRight,
  Building2,
  ShieldCheck,
  CalendarCheck,
  Radar,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND } from '../config/brand';
import { SRI_LANKA_TOWNS, SRI_LANKA_DISTRICTS } from '../data/locations';
import { haversineDistanceKm, getBrowserLocation } from '../services/geo';
import {
  findBoardingPlacesWithGemini,
  isGeminiConfigured,
  isIslandwideSriLankaQuery,
} from '../services/geminiPlaces';
import PropertyCard from '../components/property/PropertyCard';
import MapExplorer from '../components/property/MapExplorer';
import UnlockDetailsModal from '../components/payment/UnlockDetailsModal';

const SRI_LANKA_CENTER = { lat: 7.8731, lng: 80.7718 };

export default function HomePage() {
  const navigate = useNavigate();
  const {
    state,
    t,
    userLocation,
    aiProperties,
    addDiscoveredProperties,
    hasUnlockedProperty,
    platformFollowerCount,
    currentUser,
    openAuthModal,
    showToast,
  } = useApp();

  const timerRef = useRef(null);
  const suggestRef = useRef(null);

  const [mapCenter, setMapCenter] = useState(SRI_LANKA_CENTER);
  const [mapZoom, setMapZoom] = useState(8);
  const [searchInput, setSearchInput] = useState('');
  const [activeLabel, setActiveLabel] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedMapId, setSelectedMapId] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [locationReadyLabel, setLocationReadyLabel] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [aiStatus, setAiStatus] = useState('');
  const [unlockTarget, setUnlockTarget] = useState(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e) => {
      if (suggestRef.current && !suggestRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // All approved Sri Lankan boarding locations shown immediately on the map!
  const allApprovedProperties = useMemo(() => {
    const merged = [
      ...state.properties.filter((p) => p.approvalStatus === 'approved'),
      ...aiProperties,
    ];
    const map = new Map();
    merged.forEach((p) => map.set(p.id, p));
    return Array.from(map.values());
  }, [state.properties, aiProperties]);

  // Combined searchable location catalog (all Sri Lankan towns + districts)
  const locationCatalog = useMemo(() => {
    const townItems = SRI_LANKA_TOWNS.map((item) => ({
      name: item.name,
      sub: `${item.district} District`,
      lat: item.lat,
      lng: item.lng,
    }));
    const distItems = SRI_LANKA_DISTRICTS.map((d) => ({
      name: d.name,
      sub: `${d.province} Province`,
      lat: d.lat,
      lng: d.lng,
    }));
    const seen = new Set();
    return [...townItems, ...distItems].filter((x) => {
      const k = x.name.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, []);

  // Randomize initial suggestions once per session for a fresh, professional auto-suggest feel
  const defaultSuggestions = useMemo(() => {
    const pool = [...locationCatalog];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = (i * 7 + 3) % (i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 6);
  }, [locationCatalog]);

  const suggestions = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (!q) return defaultSuggestions;
    return locationCatalog
      .filter((loc) => `${loc.name} ${loc.sub}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [searchInput, locationCatalog, defaultSuggestions]);

  // Filtered properties shown on map + below map
  const fetchedResults = useMemo(() => {
    if (!hasSearched) return allApprovedProperties;
    const islandwide = isIslandwideSriLankaQuery(activeLabel);
    const labelToken = activeLabel.toLowerCase().split('(')[0].split(',')[0].trim();

    return allApprovedProperties
      .filter((p) => genderFilter === 'all' || p.gender === genderFilter)
      .map((p) => ({
        ...p,
        distanceKm: haversineDistanceKm(mapCenter.lat, mapCenter.lng, p.lat, p.lng),
      }))
      .filter((p) => {
        if (islandwide) return true;
        const withinNearbyRadius = p.distanceKm != null && p.distanceKm <= 25;
        const textMatch =
          labelToken &&
          labelToken !== 'current location' &&
          labelToken !== 'selected map point' &&
          `${p.city} ${p.district} ${p.addressLabel} ${p.name}`.toLowerCase().includes(labelToken);
        return withinNearbyRadius || textMatch;
      })
      .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  }, [allApprovedProperties, hasSearched, mapCenter, genderFilter, activeLabel]);

  const triggerMapSearch = async (center, label = 'Selected location') => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const islandwide = isIslandwideSriLankaQuery(label);
    const nextCenter = islandwide ? SRI_LANKA_CENTER : { lat: center.lat, lng: center.lng };
    setMapCenter(nextCenter);
    setMapZoom(islandwide ? 8 : 12);
    setActiveLabel(label);
    setSearchInput(islandwide ? 'Sri Lanka' : label);
    setShowSuggestions(false);
    setSelectedMapId(null);
    setIsSearching(true);
    setAiStatus('');
    window.dispatchEvent(new CustomEvent('findplace:search-performed', { detail: { label } }));

    if (isGeminiConfigured) {
      setAiStatus(`Searching nearby boardings around ${label}...`);
      const res = await findBoardingPlacesWithGemini(label, center);
      if (res.items.length > 0) {
        addDiscoveredProperties(res.items);
        setAiStatus(
          res.source === 'gemini_google_search'
            ? `Found ${res.items.length} places via Google Search`
            : `Found ${res.items.length} nearby places`
        );
      } else {
        setAiStatus('');
      }
      setIsSearching(false);
      setHasSearched(true);
    } else {
      timerRef.current = setTimeout(() => {
        setIsSearching(false);
        setHasSearched(true);
      }, 380);
    }
  };

  const handleUseMyLocation = async () => {
    setIsLocating(true);
    setLocationReadyLabel('');
    try {
      const coords = await getBrowserLocation();
      const nearest = locationCatalog
        .map((loc) => ({
          ...loc,
          dist: haversineDistanceKm(coords.lat, coords.lng, loc.lat, loc.lng),
        }))
        .sort((a, b) => a.dist - b.dist)[0];

      const label = nearest ? `${nearest.name} (My Location)` : 'Current Location';
      setSearchInput(label);
      setLocationReadyLabel(label);
      setShowSuggestions(false);
      showToast(`Location selected: ${label}`);
      await triggerMapSearch({ lat: coords.lat, lng: coords.lng }, label);
    } catch {
      if (userLocation?.lat && userLocation?.lng) {
        const label = userLocation.label || 'Current Location';
        setSearchInput(label);
        setLocationReadyLabel(label);
        await triggerMapSearch(userLocation, label);
      } else {
        showToast('Please allow location permission or search a town manually.', 'info');
      }
    } finally {
      setIsLocating(false);
    }
  };

  const handleManualSearchSubmit = (e) => {
    e?.preventDefault();
    const q = searchInput.trim();
    if (!q) {
      triggerMapSearch(SRI_LANKA_CENTER, 'Sri Lanka');
      return;
    }
    const exact = locationCatalog.find((loc) => loc.name.toLowerCase() === q.toLowerCase());
    const partial =
      exact ||
      locationCatalog.find((loc) => `${loc.name} ${loc.sub}`.toLowerCase().includes(q.toLowerCase()));

    if (partial) {
      triggerMapSearch({ lat: partial.lat, lng: partial.lng }, partial.name);
    } else {
      triggerMapSearch(mapCenter, q);
    }
  };

  const resetSearch = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsSearching(false);
    setHasSearched(false);
    setActiveLabel('');
    setSearchInput('');
    setLocationReadyLabel('');
    setSelectedMapId(null);
    setGenderFilter('all');
    setAiStatus('');
    setMapCenter(SRI_LANKA_CENTER);
    setMapZoom(8);
  };

  const handleViewDetails = (property) => {
    if (hasUnlockedProperty(property.id)) {
      navigate(`/property/${property.slug}`);
    } else {
      setUnlockTarget(property);
    }
  };

  return (
    <div className="bg-white">
      {/* FULL-WIDTH, LARGE MAP FIRST — Visible Immediately on Mobile & Desktop */}
      <section className="relative w-full bg-slate-100">
        <MapExplorer
          properties={fetchedResults}
          center={mapCenter}
          zoom={mapZoom}
          selectedId={selectedMapId}
          onSelect={setSelectedMapId}
          onCenterChange={(c) => triggerMapSearch(c, c.label || 'Selected map point')}
          heightClass="h-[56vh] min-h-[380px] sm:h-[64vh] sm:min-h-[500px] rounded-none border-x-0 border-t-0"
          maskNames
        />

        {/* Minimal Searching Spinner (only while actively querying) */}
        {isSearching && (
          <div className="absolute inset-0 z-[500] flex flex-col items-center justify-center bg-white/75 backdrop-blur-[2px]">
            <div className="relative flex h-14 w-14 items-center justify-center">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-500 opacity-35" />
              <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-slate-950 text-white shadow-lg">
                <Radar className="h-5 w-5 text-brand-400" />
              </span>
            </div>
            <p className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-900">
              Finding nearby boardings...
            </p>
          </div>
        )}
      </section>

      {/* CLEAN SEARCH & LOCATION BAR DIRECTLY BELOW THE MAP */}
      <section className="relative z-20 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="-mt-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-xl sm:p-5">
          <form onSubmit={handleManualSearchSubmit} className="space-y-3">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              {/* Auto-suggest location input */}
              <div ref={suggestRef} className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="findplace-home-search"
                  type="text"
                  autoComplete="off"
                  value={searchInput}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setLocationReadyLabel('');
                    setShowSuggestions(true);
                  }}
                  placeholder="Search city, town or district..."
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-10 text-sm font-medium text-slate-900 placeholder-slate-400 transition-all focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-600/10"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setLocationReadyLabel('');
                      setShowSuggestions(true);
                    }}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}

                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl">
                    {!searchInput.trim() && (
                      <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Suggested Locations
                      </p>
                    )}
                    {suggestions.map((loc) => (
                      <button
                        key={`${loc.name}-${loc.sub}`}
                        type="button"
                        onClick={() => {
                          setSearchInput(loc.name);
                          setLocationReadyLabel('');
                          triggerMapSearch({ lat: loc.lat, lng: loc.lng }, loc.name);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-brand-50"
                      >
                        <MapPin className="h-4 w-4 shrink-0 text-brand-600" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900">{loc.name}</p>
                          <p className="truncate text-[11px] text-slate-500">{loc.sub}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Use My Location button with crisp selection feedback */}
              <button
                type="button"
                disabled={isLocating}
                onClick={handleUseMyLocation}
                className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold transition-colors sm:text-sm ${
                  locationReadyLabel
                    ? 'border-brand-500 bg-brand-50 text-brand-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-brand-400 hover:bg-brand-50/60 hover:text-brand-700'
                }`}
              >
                {isLocating ? (
                  <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                ) : locationReadyLabel ? (
                  <CheckCircle2 className="h-4 w-4 text-brand-600" />
                ) : (
                  <LocateFixed className="h-4 w-4 text-brand-600" />
                )}
                <span>{isLocating ? 'Detecting...' : locationReadyLabel ? 'Location Set' : 'Use My Location'}</span>
              </button>
            </div>

            {/* Blue Search Nearby Button with Magnifying Glass right below */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-700 focus:outline-none focus:ring-4 focus:ring-brand-600/20 sm:flex-none sm:px-7"
              >
                <Search className="h-4 w-4" />
                Search Nearby
              </button>

              <button
                type="button"
                onClick={() => triggerMapSearch(SRI_LANKA_CENTER, 'Sri Lanka')}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
              >
                All Sri Lanka ({allApprovedProperties.length})
              </button>

              <select
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value)}
                aria-label="Filter by gender"
                className="rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-xs font-bold text-slate-700 focus:border-brand-600 focus:outline-none"
              >
                <option value="all">All Types</option>
                <option value="female">Female Only</option>
                <option value="male">Male Only</option>
                <option value="both">Mixed / Both</option>
              </select>

              {(hasSearched || searchInput) && (
                <button
                  type="button"
                  onClick={resetSearch}
                  className="inline-flex items-center gap-1 rounded-2xl px-3 py-3 text-xs font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <X className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </form>

          {locationReadyLabel && (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" />
              <span>Your location is selected: {locationReadyLabel}</span>
            </div>
          )}
          {aiStatus && (
            <p className="mt-2.5 text-xs font-semibold text-brand-700">{aiStatus}</p>
          )}

          {/* Live Platform Trust Strip (real database counts) */}
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4">
            {[
              { label: 'Followers', value: platformFollowerCount },
              { label: 'Registered Users', value: (state.users || []).length },
              { label: 'Service Providers', value: (state.users || []).filter((u) => u.role === 'owner').length },
              { label: 'Published Ads', value: allApprovedProperties.length },
            ].map((stat) => (
              <div key={stat.label} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 sm:flex-col sm:items-start sm:gap-0.5">
                <span className="text-[11px] font-medium text-slate-500">{stat.label}</span>
                <span className="text-sm font-extrabold tabular-nums text-slate-950">{stat.value}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* RESULTS SECTION — Real boarding names hidden as Result 1, Result 2, Result 3 */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-950 sm:text-2xl">
              {hasSearched
                ? `${fetchedResults.length} Boarding ${fetchedResults.length === 1 ? 'Result' : 'Results'} near ${activeLabel}`
                : `All Available Boardings (${allApprovedProperties.length})`}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Private boarding names and owner contacts are protected. Click View Details to unlock.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (currentUser?.role === 'owner' || currentUser?.role === 'admin') {
                navigate('/owner?new=1');
              } else {
                openAuthModal('register');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-100"
          >
            <Building2 className="h-3.5 w-3.5" />
            Advertise Boarding
          </button>
        </div>

        {fetchedResults.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="text-sm font-bold text-slate-900">No boardings found within 25 km of {activeLabel}.</p>
            <p className="mt-1 text-xs text-slate-500">Try searching a nearby city or view all Sri Lanka listings.</p>
            <button
              type="button"
              onClick={() => triggerMapSearch(SRI_LANKA_CENTER, 'Sri Lanka')}
              className="btn-primary mt-4 text-xs"
            >
              Show All Sri Lanka
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {fetchedResults.map((property, index) => (
              <PropertyCard
                key={property.id}
                property={property}
                distanceKm={property.distanceKm}
                resultNumber={index + 1}
                onSelect={(p) => setSelectedMapId(p.id)}
                onViewDetails={handleViewDetails}
              />
            ))}
          </div>
        )}
      </section>

      {/* Clean How It Works */}
      <section className="border-t border-slate-100 bg-slate-50/70 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-lg font-extrabold text-slate-950 sm:text-xl">
            {t.sections.howItWorks}
          </h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[
              {
                icon: Search,
                title: '1. Search on the map',
                desc: 'Use your current GPS location or search any town across Sri Lanka.',
              },
              {
                icon: ShieldCheck,
                title: '2. Unlock verified details',
                desc: 'Register and pay securely via PayHere to view exact address and owner contact.',
              },
              {
                icon: CalendarCheck,
                title: '3. Chat & book directly',
                desc: 'Message owners, negotiate terms, and send booking requests in one place.',
              },
            ].map((step) => (
              <div key={step.title} className="rounded-2xl border border-slate-200/80 bg-white p-5">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <step.icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-950">{step.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <UnlockDetailsModal
        open={Boolean(unlockTarget)}
        onClose={() => setUnlockTarget(null)}
        property={unlockTarget}
        onUnlocked={(p) => {
          setUnlockTarget(null);
          navigate(`/property/${p.slug}`);
        }}
      />
    </div>
  );
}
