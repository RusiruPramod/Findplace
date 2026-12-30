import React, { useMemo } from 'react';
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
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND } from '../config/brand';
import { UNIVERSITIES, SRI_LANKA_DISTRICTS } from '../data/locations';
import SearchBar from '../components/property/SearchBar';
import PropertyCard from '../components/property/PropertyCard';

export default function HomePage() {
  const { state, t } = useApp();

  const approvedProperties = useMemo(
    () => state.properties.filter((p) => p.approvalStatus === 'approved'),
    [state.properties]
  );

  const featured = useMemo(
    () => approvedProperties.filter((p) => p.featured).slice(0, 3),
    [approvedProperties]
  );

  const newest = useMemo(
    () =>
      [...approvedProperties]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 6),
    [approvedProperties]
  );

  const colomboUnis = UNIVERSITIES.filter((u) => ['uoc', 'usj', 'uom', 'sliit', 'uok', 'nsbm'].includes(u.id));

  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-brand-50/70 via-white to-white pb-16 pt-12 sm:pb-20 sm:pt-16">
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

          {/* Quick PickMe-style gender & type chips */}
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

      {/* Popular Universities */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{t.sections.popularAreas}</h2>
            <p className="mt-1 text-sm text-slate-500">Find rooms within walking or short bus distance from campus.</p>
          </div>
          <Link to="/map" className="hidden items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700 sm:inline-flex">
            View on map <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {colomboUnis.map((uni) => (
            <Link
              key={uni.id}
              to={`/explore?university=${uni.id}&sort=nearby`}
              className="card-interactive flex flex-col items-start p-4"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <GraduationCap className="h-5 w-5" />
              </div>
              <span className="mt-3 text-sm font-bold text-slate-900">{uni.shortName}</span>
              <span className="mt-0.5 line-clamp-1 text-xs text-slate-500">{uni.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Listings */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{t.sections.featuredTitle}</h2>
              <p className="mt-1 text-sm text-slate-500">{t.sections.featuredSub}</p>
            </div>
            <Link to="/explore" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
              {t.sections.exploreAll} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        </section>
      )}

      {/* Latest Colombo Boardings */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Explore Colombo Boardings</h2>
            <p className="mt-1 text-sm text-slate-500">Real availability, transparent LKR pricing, and verified reviews.</p>
          </div>
          <Link to="/explore" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
            See all ({approvedProperties.length}) <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {newest.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-slate-100 bg-slate-50/70 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{t.sections.howItWorks}</h2>
            <p className="mt-2 text-sm text-slate-500">
              {BRAND.name} combines map-based discovery, verified reviews, and simple reservations.
            </p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                icon: Search,
                title: '1. Search & compare',
                desc: 'Filter by gender, LKR budget, facilities, and exact distance from your campus or office.',
              },
              {
                icon: ShieldCheck,
                title: '2. Verify & chat',
                desc: 'Check owner trust badges, real photos, price history, verified reviews, and message owners directly.',
              },
              {
                icon: CalendarCheck,
                title: '3. Request & move in',
                desc: 'Pick your room or bed, submit a booking request with hold protection, and receive instant confirmation.',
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
              For Boarding Owners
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
    </div>
  );
}
