import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  MapPin,
  ShieldCheck,
  Search,
  CalendarCheck,
  ArrowRight,
  Building2,
  Sparkles,
  CheckCircle2,
  LocateFixed,
  Navigation,
  X,
  Radar,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND } from '../config/brand';
import { UNIVERSITIES, COLOMBO_CITIES, SRI_LANKA_DISTRICTS } from '../data/locations';
import { haversineDistanceKm } from '../services/geo';
import SearchBar from '../components/property/SearchBar';
import PropertyCard from '../components/property/PropertyCard';
import MapExplorer from '../components/property/MapExplorer';
import LocationPromptModal from '../components/property/LocationPromptModal';

export default function HomePage() {
  const { state, t, userLocation } = useApp();
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // PickMe-style map search state — results stay hidden until user searches/selects a location
  const [mapCenter, setMapCenter] = useState(BRAND.defaultCenter);
  const [activeLabel, setActiveLabel] = useState('');
  const [selectedMapId, setSelectedMapId] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [genderFilter, setGenderFilter] = useState('all');
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const approvedProperties = useMemo(
    () => state.properties.filter((p) => p.approvalStatus === 'approved'),
    [state.properties]
  );

  const fetchedResults = useMemo(() => {
    if (!hasSearched) return [];
    return approvedProperties
      .filter((p) => genderFilter === 'all' || p.gender === genderFilter)
      .map((p) => ({
        ...p,
        distanceKm: haversineDistanceKm(mapCenter.lat, mapCenter.lng, p.lat, p.lng),
      }))
      .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  }, [approvedProperties, hasSearched, mapCenter, genderFilter]);

  const triggerMapSearch = (center, label = 'Selected location') => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setMapCenter({ lat: center.lat, lng: center.lng });
    setActiveLabel(label);
    setSelectedMapId(null);
    setHasSearched(false);
    setIsSearching(true);
    timerRef.current = setTimeout(() => {
      setIsSearching(false);
      setHasSearched(true);
    }, 650);
  };

  const resetSearch = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsSearching(false);
    setHasSearched(false);
    setActiveLabel('');
    setSelectedMapId(null);
    setGenderFilter('all');
  };

  const colomboUnis = UNIVERSITIES.filter((u) => ['uoc', 'usj', 'uom', 'sliit', 'uok', 'nsbm'].includes(u.id));
  const quickSuggestions = [
    ...colomboUnis.slice(0, 4).map((u) => ({ id: u.id, label: u.shortName, lat: u.lat, lng: u.lng, isUni: true })),
    ...COLOMBO_CITIES.filter((c) => ['Colombo 03 (Kollupitiya)', 'Nugegoda', 'Malabe'].includes(c.name)).map((c) => ({
      id: c.name,
      label: c.name.includes('Kollupitiya') ? 'Kollupitiya' : c.name,
      lat: c.lat,
      lng: c.lng,
      isUni: false,
    })),
  ];

  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-brand-50/70 via-white to-white pb-14 pt-12 sm:pb-16 sm:pt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-brand-700 shadow-sm ring-1 ring-brand-100">
              <Sparkles className="h-3.5 w-3.5" />
              {t.hero.badge}
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              {t.hero.title}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              {t.hero.subtitle}
            </p>
          </div>

          <div className="mx-auto mt-8 max-w-5xl">
            <SearchBar />
          </div>

          {/* Quick PickMe-style chips */}
          <div className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center justify-center gap-2">
            {[
              { label: 'Female Boardings', to: '/explore?gender=female' },
              { label: 'Male Boardings', to: '/explore?gender=male' },
              { label: 'Both / Mixed', to: '/explore?gender=both' },
              { label: 'Annexes & Studios', to: '/explore?propertyType=annex' },
              { label: 'Under Rs. 15,000', to: '/explore?budget=0-15000' },
              { label: 'Open Map View', to: '/map' },
            ].map((chip) => (
              <Link
                key={chip.label}
                to={chip.to}
                className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
              >
                {chip.label}
              </Link>
            ))}
          </div>

          {/* Trust metrics */}
          <div className="mx-auto mt-10 grid max-w-3xl grid-cols-3 gap-4 border-t border-slate-200/60 pt-8 text-center">
            <div>
              <p className="text-xl font-extrabold text-slate-900 sm:text-2xl">{approvedProperties.length}+</p>
              <p className="text-xs font-medium text-slate-500">Verified Listings</p>
            </div>
            <div>
              <p className="text-xl font-extrabold text-slate-900 sm:text-2xl">25</p>
              <p className="text-xs font-medium text-slate-500">Districts Ready</p>
            </div>
            <div>
              <p className="text-xl font-extrabold text-slate-900 sm:text-2xl">4.7★</p>
              <p className="text-xs font-medium text-slate-500">Verified Stay Rating</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Boarding Places — PickMe-style Map Search First, Results Images Appear ONLY After Searching */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{t.sections.featuredTitle}</h2>
            <p className="mt-1 text-sm text-slate-500">
              Select a location on the map below to discover nearby boarding places with photos and live availability.
            </p>
          </div>
          <Link to="/explore" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
            {t.sections.exploreAll} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Interactive Map Card with PickMe-style Suggestion Controls */}
        <div className="card mt-6 overflow-hidden p-4 sm:p-5">
          {/* Top PickMe suggestion strip */}
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-700"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {userLocation ? 'Use Your Location' : 'Turn On Your Location'}
              </button>
              {quickSuggestions.map((item) => {
                const isActive = activeLabel === item.label && (hasSearched || isSearching);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => triggerMapSearch(item, item.label)}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      isActive
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700'
                    }`}
                  >
                    {item.isUni ? <GraduationCap className="h-3 w-3 text-brand-500" /> : <MapPin className="h-3 w-3 text-slate-400" />}
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value)}
                className="input-field w-auto py-1.5 text-xs font-semibold"
              >
                <option value="all">All types</option>
                <option value="female">Female only</option>
                <option value="male">Male only</option>
                <option value="both">Both / Mixed</option>
              </select>
              {(hasSearched || isSearching) && (
                <button type="button" onClick={resetSearch} className="btn-ghost py-1.5 px-2.5 text-xs text-slate-500">
                  <X className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Map */}
          <div className="relative">
            <MapExplorer
              properties={hasSearched ? fetchedResults : []}
              center={mapCenter}
              selectedId={selectedMapId}
              onSelect={setSelectedMapId}
              onCenterChange={(c) => triggerMapSearch(c, c.label || 'Selected map point')}
              heightClass="h-[380px] sm:h-[440px]"
            />

            {/* PickMe-style "Searching nearby boarding places..." overlay */}
            {isSearching && (
              <div className="absolute inset-0 z-[500] flex flex-col items-center justify-center rounded-2xl bg-white/80 backdrop-blur-[2px]">
                <div className="relative flex h-16 w-16 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-40" />
                  <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg">
                    <Radar className="h-6 w-6 animate-pulse" />
                  </span>
                </div>
                <p className="mt-4 text-sm font-bold text-slate-900">
                  Finding nearby boarding places...
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Searching around {activeLabel}
                </p>
              </div>
            )}

            {/* Idle prompt chip at bottom of map when no search run yet */}
            {!isSearching && !hasSearched && (
              <div className="pointer-events-none absolute inset-x-4 bottom-4 z-[450] flex justify-center">
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 text-center shadow-card-hover backdrop-blur-sm">
                  <Navigation className="h-4 w-4 text-brand-600 shrink-0" />
                  <span className="text-xs font-semibold text-slate-700">
                    Tap a university on the map or choose a location above to load nearby boarding photos.
                  </span>
                  <button
                    type="button"
                    onClick={() => triggerMapSearch(BRAND.defaultCenter, 'Colombo')}
                    className="btn-primary py-1.5 px-3 text-xs"
                  >
                    Search Nearby Now
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Results & Property Images List — Hidden normally, shown ONLY after searching */}
        {isSearching && (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="card overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="space-y-2.5 p-4">
                  <div className="h-4 w-2/3 rounded bg-slate-200" />
                  <div className="h-3 w-1/2 rounded bg-slate-100" />
                  <div className="h-3 w-1/3 rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        )}

        {hasSearched && !isSearching && (
          <div className="mt-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {fetchedResults.length} boarding {fetchedResults.length === 1 ? 'place' : 'places'} near{' '}
                  <span className="text-brand-600">{activeLabel}</span>
                </h3>
                <p className="text-xs text-slate-500">Sorted by closest distance from your selected map pin.</p>
              </div>
              <button type="button" onClick={resetSearch} className="btn-secondary py-1.5 px-3 text-xs">
                Hide results
              </button>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {fetchedResults.map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  distanceKm={property.distanceKm}
                  onSelect={(p) => setSelectedMapId(p.id)}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Popular Universities */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{t.sections.popularAreas}</h2>
            <p className="mt-1 text-sm text-slate-500">Tap any campus to load nearby boarding places on the map.</p>
          </div>
          <Link to="/map" className="hidden items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700 sm:inline-flex">
            Full map <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {colomboUnis.map((uni) => (
            <button
              key={uni.id}
              type="button"
              onClick={() => {
                triggerMapSearch({ lat: uni.lat, lng: uni.lng }, uni.name);
                window.scrollTo({ top: 420, behavior: 'smooth' });
              }}
              className="card-interactive flex flex-col items-start p-4 text-left"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <GraduationCap className="h-5 w-5" />
              </div>
              <span className="mt-3 text-sm font-bold text-slate-900">{uni.shortName}</span>
              <span className="mt-0.5 line-clamp-1 text-xs text-slate-500">{uni.name}</span>
            </button>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mt-6 border-y border-slate-100 bg-slate-50/70 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{t.sections.howItWorks}</h2>
            <p className="mt-2 text-sm text-slate-500">
              {BRAND.name} combines PickMe-style map search, verified reviews, and simple reservations.
            </p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                icon: Search,
                title: '1. Pick location on map',
                desc: 'Choose your university, city, or GPS location to instantly fetch nearby boarding places.',
              },
              {
                icon: ShieldCheck,
                title: '2. Verify & chat free',
                desc: 'Check owner trust badges, real photos, price history, verified reviews, and chat text/photos safely.',
              },
              {
                icon: CalendarCheck,
                title: '3. Request & move in',
                desc: 'Pick your room or bed, submit a booking request with hold protection, and receive confirmation.',
              },
            ].map((step) => (
              <div key={step.title} className="card p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                  <step.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Expansion Roadmap strip */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 rounded-3xl border border-slate-100 bg-white p-6 shadow-card md:flex-row md:items-center md:justify-between md:p-8">
          <div className="max-w-lg">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-600">
              <MapPin className="h-3.5 w-3.5" />
              Islandwide Rollout
            </span>
            <h3 className="mt-2 text-xl font-bold text-slate-900">Starting in Colombo. Built for all 25 districts.</h3>
            <p className="mt-2 text-sm text-slate-500">
              Our data model supports every Sri Lankan district from day one, expanding next to Gampaha, Kalutara, Kandy, Galle, Matara, Kurunegala, and Jaffna.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {SRI_LANKA_DISTRICTS.slice(0, 10).map((d) => (
              <span
                key={d.name}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                  d.name === 'Colombo'
                    ? 'bg-brand-600 text-white'
                    : d.active
                      ? 'bg-brand-50 text-brand-700'
                      : 'bg-slate-100 text-slate-500'
                }`}
              >
                {d.name === 'Colombo' && <CheckCircle2 className="h-3 w-3" />}
                {d.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Owner CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-brand-600 p-8 text-white shadow-card-hover md:flex-row md:items-center md:p-10">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <Building2 className="h-3.5 w-3.5" />
              For Service Providers
            </div>
            <h2 className="mt-3 text-2xl font-extrabold sm:text-3xl">{t.sections.ownerCtaTitle}</h2>
            <p className="mt-2 text-sm leading-relaxed text-brand-100 sm:text-base">{t.sections.ownerCtaSub}</p>
          </div>
          <Link
            to="/owner"
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-bold text-brand-700 shadow-sm transition-colors hover:bg-brand-50"
          >
            {t.sections.ownerCtaBtn}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <LocationPromptModal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        mode="picker"
        onSelectLocation={(loc) => triggerMapSearch(loc, loc.label)}
      />
    </div>
  );
}
