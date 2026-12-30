import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, LayoutGrid, Map as MapIcon, X, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UNIVERSITIES, SRI_LANKA_TOWNS, SRI_LANKA_DISTRICTS } from '../data/locations';
import { SORT_OPTIONS } from '../data/facilities';
import { haversineDistanceKm } from '../services/geo';
import { searchSriLankaPlaces } from '../services/geocoding';
import { findBoardingPlacesWithGemini, isIslandwideSriLankaQuery } from '../services/geminiPlaces';
import PropertyCard from '../components/property/PropertyCard';
import FilterPanel from '../components/property/FilterPanel';
import MapExplorer from '../components/property/MapExplorer';
import EmptyState from '../components/common/EmptyState';
import { BRAND } from '../config/brand';

const EMPTY_FILTERS = {
  q: '',
  locationLabel: '',
  locationLat: null,
  locationLng: null,
  gender: 'all',
  district: 'all',
  university: '',
  propertyType: 'all',
  occupancy: 'all',
  availability: 'all',
  minPersons: 0,
  waterStatus: 'all',
  minPrice: '',
  maxPrice: '',
  maxDistance: 0,
  minRating: 0,
  paymentMode: 'all',
  availableOnly: false,
  verifiedOnly: false,
  facilities: [],
  sort: 'recommended',
};

export default function ExplorePage() {
  const { state, aiProperties, addDiscoveredProperties, currentUser, openAuthModal, autoLocationEnabled, userLocation } = useApp();
  const [searchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState('list');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [selectedMapId, setSelectedMapId] = useState(null);
  const [mapCenter, setMapCenter] = useState(BRAND.defaultCenter);
  const [mapZoom, setMapZoom] = useState(13);
  const [liveSearching, setLiveSearching] = useState(false);
  const [liveSearchNotice, setLiveSearchNotice] = useState('');

  const [filters, setFilters] = useState(() => {
    const budget = searchParams.get('budget') || '';
    const [minP = '', maxP = ''] = budget.includes('-') ? budget.split('-') : ['', ''];
    return {
      ...EMPTY_FILTERS,
      q: searchParams.get('q') || '',
      gender: searchParams.get('gender') || 'all',
      propertyType: searchParams.get('propertyType') || 'all',
      university: searchParams.get('university') || '',
      minPrice: minP,
      maxPrice: maxP,
      sort: searchParams.get('sort') || 'recommended',
    };
  });

  useEffect(() => {
    const lat = parseFloat(searchParams.get('lat'));
    const lng = parseFloat(searchParams.get('lng'));
    if (filters.locationLat != null && filters.locationLng != null) {
      setMapCenter({ lat: filters.locationLat, lng: filters.locationLng });
    } else if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      setMapCenter({ lat, lng });
    } else if (filters.university) {
      const uni = UNIVERSITIES.find((u) => u.id === filters.university);
      if (uni) setMapCenter({ lat: uni.lat, lng: uni.lng });
    } else if (autoLocationEnabled && userLocation) {
      setMapCenter({ lat: userLocation.lat, lng: userLocation.lng });
    }
  }, [searchParams, filters.university, filters.locationLat, filters.locationLng, autoLocationEnabled, userLocation]);

  const updateFilters = (patch) => setFilters((prev) => ({ ...prev, ...patch }));
  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setMapCenter(BRAND.defaultCenter);
    setMapZoom(13);
    setLiveSearchNotice('');
  };

  // Real-time search: when user types a place or picks a Sri Lanka location,
  // geocode it, center map, and query Google AI Studio (Gemini) + OSM for nearby boardings.
  useEffect(() => {
    const activePlace = (filters.locationLabel || filters.q || '').trim();
    if (activePlace.length < 2) {
      setLiveSearchNotice('');
      return undefined;
    }

    let cancelled = false;
    const islandwide = isIslandwideSriLankaQuery(activePlace);
    const timer = setTimeout(async () => {
      setLiveSearching(true);
      setLiveSearchNotice(
        islandwide
          ? 'Searching all of Sri Lanka via API...'
          : `Searching nearby boarding houses in "${activePlace}"...`
      );

      let coords =
        filters.locationLat != null && filters.locationLng != null
          ? { lat: filters.locationLat, lng: filters.locationLng }
          : null;

      if (islandwide) {
        coords = { lat: 7.8731, lng: 80.7718 };
        setMapZoom(8);
      } else {
        setMapZoom(13);
        if (!coords) {
          const lower = activePlace.toLowerCase();
          const townHit =
            SRI_LANKA_TOWNS.find((t) => t.name.toLowerCase().includes(lower)) ||
            SRI_LANKA_DISTRICTS.find((d) => d.name.toLowerCase().includes(lower));
          if (townHit) {
            coords = { lat: townHit.lat, lng: townHit.lng };
          } else {
            const osmHits = await searchSriLankaPlaces(activePlace);
            if (osmHits[0]) coords = { lat: osmHits[0].lat, lng: osmHits[0].lng };
          }
        }
      }

      if (cancelled) return;
      if (coords) setMapCenter(coords);

      const res = await findBoardingPlacesWithGemini(activePlace, coords);
      if (cancelled) return;
      if (res.items.length > 0) {
        addDiscoveredProperties(res.items);
        setLiveSearchNotice(
          res.source === 'gemini_google_search'
            ? `Live results from Google AI Studio for "${activePlace}"`
            : `Showing ${res.items.length} real places across "${activePlace}"`
        );
      } else {
        setLiveSearchNotice(res.error ? `${res.error} — showing matching listings for "${activePlace}"` : '');
      }
      setLiveSearching(false);
    }, 550);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [filters.q, filters.locationLabel, filters.locationLat, filters.locationLng, addDiscoveredProperties]);

  const results = useMemo(() => {
    const approved = [
      ...state.properties.filter((p) => p.approvalStatus === 'approved'),
      ...(aiProperties || []),
    ];
    const q = filters.q.trim().toLowerCase();

    const withDist = approved.map((p) => ({
      ...p,
      distanceKm: haversineDistanceKm(mapCenter.lat, mapCenter.lng, p.lat, p.lng),
    }));

    const filtered = withDist.filter((p) => {
      if (q && !isIslandwideSriLankaQuery(q)) {
        const provinceMatch = SRI_LANKA_DISTRICTS.filter((d) => `${d.province} province`.toLowerCase().includes(q) || d.province.toLowerCase() === q)
          .map((d) => d.name.toLowerCase());
        const hay = `${p.name} ${p.city} ${p.district} ${p.province || ''} ${p.addressLabel} ${p.description}`.toLowerCase();
        const closeBy = p.distanceKm != null && p.distanceKm <= 12;
        const inMatchedProvince = provinceMatch.length > 0 && provinceMatch.includes((p.district || '').toLowerCase());
        if (!hay.includes(q) && !closeBy && !inMatchedProvince) return false;
      }
      if (filters.locationLabel && filters.locationLat != null && !isIslandwideSriLankaQuery(filters.locationLabel)) {
        const labelToken = filters.locationLabel.toLowerCase().split('(')[0].split(',')[0].trim();
        const hay = `${p.name} ${p.city} ${p.district} ${p.addressLabel}`.toLowerCase();
        const closeBy = p.distanceKm != null && p.distanceKm <= 12;
        if (!hay.includes(labelToken) && !closeBy) return false;
      }
      if (filters.gender !== 'all' && p.gender !== filters.gender) return false;
      if (filters.district !== 'all' && p.district !== filters.district) return false;
      if (filters.propertyType !== 'all' && p.propertyType !== filters.propertyType) return false;
      if (filters.occupancy !== 'all' && p.occupancy !== filters.occupancy) return false;
      if (filters.availability !== 'all' && p.availability !== filters.availability) return false;
      if (filters.minPersons > 0 && (p.availablePersons ?? p.availableBeds ?? 0) < filters.minPersons) return false;
      if (filters.waterStatus !== 'all' && (p.waterStatus || 'available') !== filters.waterStatus) return false;
      if (filters.minPrice !== '' && p.monthlyPrice < Number(filters.minPrice)) return false;
      if (filters.maxPrice !== '' && p.monthlyPrice > Number(filters.maxPrice)) return false;
      if (filters.maxDistance > 0 && p.distanceKm != null && p.distanceKm > filters.maxDistance) return false;
      if (filters.minRating > 0 && (p.rating || 0) < filters.minRating) return false;
      if (filters.paymentMode === 'daily' && !p.dailyPrice) return false;
      if (filters.availableOnly && p.availability !== 'available') return false;
      if (filters.verifiedOnly && !p.ownerVerified) return false;
      if (filters.facilities.length > 0 && !filters.facilities.every((f) => p.facilities?.includes(f))) {
        return false;
      }
      return true;
    });

    const sorted = [...filtered];
    if (filters.sort === 'cheapest') sorted.sort((a, b) => a.monthlyPrice - b.monthlyPrice);
    else if (filters.sort === 'rating') sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (filters.sort === 'newest') sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else if (filters.sort === 'nearby') sorted.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    else sorted.sort((a, b) => Number(b.featured) - Number(a.featured) || (b.rating || 0) - (a.rating || 0));

    return sorted;
  }, [state.properties, filters, mapCenter]);

  const activeFilterCount =
    (filters.gender !== 'all' ? 1 : 0) +
    (filters.district !== 'all' ? 1 : 0) +
    (filters.university ? 1 : 0) +
    (filters.propertyType !== 'all' ? 1 : 0) +
    (filters.occupancy !== 'all' ? 1 : 0) +
    (filters.minPrice || filters.maxPrice ? 1 : 0) +
    (filters.maxDistance > 0 ? 1 : 0) +
    (filters.minRating > 0 ? 1 : 0) +
    (filters.availableOnly ? 1 : 0) +
    (filters.verifiedOnly ? 1 : 0) +
    filters.facilities.length;

  const guestLimit = state.settings.guestPreviewLimit || 4;
  const isLimitedGuest = !currentUser && results.length > guestLimit;
  const visibleResults = isLimitedGuest ? results.slice(0, guestLimit) : results;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:px-8">
      {/* Top toolbar */}
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 md:max-w-md">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={filters.q}
            onChange={(e) => updateFilters({ q: e.target.value })}
            placeholder="Search by city, road, or boarding name..."
            className="input-field pl-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="btn-secondary py-2 text-xs lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
          </button>

          <select
            value={filters.sort}
            onChange={(e) => updateFilters({ sort: e.target.value })}
            className="input-field w-auto py-2 text-xs font-semibold"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                Sort: {o.label}
              </option>
            ))}
          </select>

          <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'split' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Map
            </button>
          </div>
        </div>
      </div>

      {/* Results count & university pill */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <p>
          Showing <span className="font-bold text-slate-900">{results.length}</span> boarding{' '}
          {results.length === 1 ? 'place' : 'places'}
          {liveSearching && <span className="ml-2 font-semibold text-brand-600">· Searching live...</span>}
          {!liveSearching && liveSearchNotice && (
            <span className="ml-2 font-medium text-brand-600">· {liveSearchNotice}</span>
          )}
          {filters.university && (
            <>
              {' '}
              near{' '}
              <span className="font-semibold text-brand-700">
                {UNIVERSITIES.find((u) => u.id === filters.university)?.name}
              </span>
            </>
          )}
        </p>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={resetFilters}
            className="font-semibold text-brand-600 hover:underline"
          >
            Clear {activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''}
          </button>
        )}
      </div>

      {/* Layout */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Sidebar Filters */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="card sticky top-20 p-5">
            <FilterPanel filters={filters} onChange={updateFilters} onReset={resetFilters} />
          </div>
        </aside>

        {/* Results */}
        <div className="lg:col-span-9">
          {viewMode === 'split' ? (
            <div className="space-y-6">
              <MapExplorer
                properties={visibleResults}
                center={mapCenter}
                zoom={mapZoom}
                selectedId={selectedMapId}
                onSelect={setSelectedMapId}
                onCenterChange={(c) => {
                  setMapCenter({ lat: c.lat, lng: c.lng });
                  updateFilters({ sort: 'nearby' });
                }}
                heightClass="h-[460px]"
              />
              {visibleResults.length > 0 ? (
                <div className="grid gap-5 sm:grid-cols-2">
                  {visibleResults.map((property) => (
                    <PropertyCard
                      key={property.id}
                      property={property}
                      distanceKm={property.distanceKm}
                      compact
                      onSelect={(p) => setSelectedMapId(p.id)}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No matching boarding places"
                  description="Try widening your budget, distance radius, or clearing a facility filter."
                  action={
                    <button onClick={resetFilters} className="btn-primary text-xs">
                      Reset filters
                    </button>
                  }
                />
              )}
            </div>
          ) : visibleResults.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {visibleResults.map((property) => (
                <PropertyCard key={property.id} property={property} distanceKm={property.distanceKm} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No matching boarding places"
              description="Try adjusting your search keywords, gender preference, or price range."
              action={
                <button onClick={resetFilters} className="btn-primary text-xs">
                  Reset filters
                </button>
              }
            />
          )}

          {isLimitedGuest && (
            <div className="mt-6 flex flex-col items-center justify-between gap-4 rounded-2xl border border-brand-200 bg-brand-50/70 p-5 text-center sm:flex-row sm:text-left">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Showing {visibleResults.length} of {results.length} listings (Guest Preview)
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Create a free Findplace account to unlock all listings, view owner contact details, chat for free, and send booking requests.
                  </p>
                </div>
              </div>
              <button onClick={() => openAuthModal('register')} className="btn-primary shrink-0 text-xs">
                Create Free Account
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileFiltersOpen(false)} />
          <div className="fixed inset-y-0 right-0 flex w-full max-w-xs flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">Filters</h3>
              <button onClick={() => setMobileFiltersOpen(false)} className="rounded-lg p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <FilterPanel filters={filters} onChange={updateFilters} onReset={resetFilters} />
            </div>
            <div className="border-t border-slate-100 p-4">
              <button onClick={() => setMobileFiltersOpen(false)} className="btn-primary w-full">
                Show {results.length} results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
