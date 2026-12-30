import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, Bell, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import PropertyCard from '../components/property/PropertyCard';
import EmptyState from '../components/common/EmptyState';

export default function SavedPage() {
  const { state, userFavourites, userFollowed, currentUser, openAuthModal } = useApp();

  const savedProps = state.properties.filter((p) => userFavourites.includes(p.id));
  const followedProps = state.properties.filter((p) => userFollowed.includes(p.id));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Saved Boarding Places</h1>
          <p className="mt-1 text-sm text-slate-500">
            {currentUser
              ? 'You receive automatic price-drop notifications for every saved listing.'
              : 'Saved locally on this device. Create a free account to sync and get price-drop alerts.'}
          </p>
        </div>
        {!currentUser && (
          <button onClick={() => openAuthModal('register')} className="btn-primary self-start text-xs">
            <UserPlus className="h-4 w-4" />
            Create Free Account
          </button>
        )}
      </div>

      <div className="mt-6">
        {savedProps.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {savedProps.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Heart}
            title="No saved places yet"
            description="Tap the heart icon on any boarding place to compare later and track price drops."
            action={
              <Link to="/explore" className="btn-primary">
                Explore boardings
              </Link>
            }
          />
        )}
      </div>

      {followedProps.length > 0 && (
        <div className="mt-12">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-brand-600" />
            <h2 className="text-lg font-bold text-slate-900">Availability Alerts Followed</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">We will alert you as soon as a bed opens in these places.</p>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {followedProps.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
