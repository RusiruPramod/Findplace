import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, MapPin, BedDouble, ArrowRight, BadgeCheck, Navigation } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { GenderBadge, FeaturedBadge, AvailabilityBadge, WaterStatusBadge, RatingPill } from '../common/Badges';
import { formatCurrency, formatDistance } from '../../services/geo';
import { estimateTravelTimeMinutes, formatTravelTime } from '../../services/googlePlaces';
import { buildPropertyPlaceholder, handleImageError } from '../../utils/imageFallback';

export default function PropertyCard({
  property,
  distanceKm,
  compact = false,
  onSelect,
  resultNumber,
  onViewDetails,
}) {
  const { userFavourites, toggleFavourite, t } = useApp();
  const isSaved = userFavourites.includes(property.id);
  const coverImage = property.images?.[0] || buildPropertyPlaceholder(property.name);
  const travelMins = distanceKm != null ? estimateTravelTimeMinutes(distanceKm, 'driving') : null;
  const likeCount = property.likeCount ?? (property.favCount || 0) + (isSaved ? 1 : 0);

  const handleDetailsClick = (e) => {
    if (onViewDetails) {
      e.preventDefault();
      e.stopPropagation();
      onViewDetails(property);
    }
  };

  return (
    <article
      className={`card-interactive group flex flex-col overflow-hidden ${compact ? '' : 'h-full'}`}
      onClick={() => onSelect?.(property)}
    >
      {/* Image */}
      <div className={`relative overflow-hidden bg-slate-100 ${compact ? 'aspect-[16/9]' : 'aspect-[4/3]'}`}>
        <Link to={`/property/${property.slug}`} onClick={handleDetailsClick} className="block h-full w-full">
          <img
            src={coverImage}
            alt={property.name}
            loading="lazy"
            onError={(e) => handleImageError(e, property.name)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Top badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          {resultNumber != null && (
            <span className="rounded-lg bg-slate-950/90 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm backdrop-blur-sm">
              Result {String(resultNumber).padStart(2, '0')}
            </span>
          )}
          {property.featured && <FeaturedBadge />}
          <GenderBadge gender={property.gender} />
        </div>

        {/* Save button */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleFavourite(property.id);
          }}
          aria-label={isSaved ? 'Remove from saved' : 'Save property'}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-sm backdrop-blur-sm transition-transform hover:scale-105 hover:bg-white"
        >
          <Heart className={`h-4 w-4 ${isSaved ? 'fill-rose-500 text-rose-500' : 'text-slate-600'}`} />
        </button>

        {/* Price badge */}
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl bg-white/95 px-3 py-1.5 shadow-sm backdrop-blur-sm">
          <span className="text-sm font-extrabold text-slate-900">{formatCurrency(property.monthlyPrice)}</span>
          <span className="text-[11px] font-medium text-slate-500"> {t.common.perMonth}</span>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link to={`/property/${property.slug}`} onClick={handleDetailsClick} className="min-w-0 flex-1">
            <h3 className="truncate text-base font-bold text-slate-900 group-hover:text-brand-600">
              {resultNumber != null ? `Result ${String(resultNumber).padStart(2, '0')}` : property.name}
            </h3>
          </Link>
          <RatingPill rating={property.rating} count={property.reviewCount} />
        </div>

        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">{property.city}</span>
          {distanceKm != null && (
            <>
              <span>·</span>
              <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-brand-600">
                <Navigation className="h-3 w-3" />
                {formatDistance(distanceKm)} ({formatTravelTime(travelMins)})
              </span>
            </>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <AvailabilityBadge status={property.availability} />
          <WaterStatusBadge status={property.waterStatus || 'available'} />
          {property.ownerVerified && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700">
              <BadgeCheck className="h-3.5 w-3.5" />
              Verified
            </span>
          )}
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Heart className={`h-3.5 w-3.5 ${isSaved ? 'fill-rose-500 text-rose-500' : 'text-slate-400'}`} />
                <span className="font-semibold tabular-nums">{likeCount}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <BedDouble className="h-3.5 w-3.5 text-slate-400" />
                <span>
                  {(property.availablePersons ?? property.availableBeds ?? 0) > 0
                    ? `${property.availablePersons ?? property.availableBeds} open`
                    : 'Waitlist'}
                </span>
              </span>
            </div>
            <Link
              to={`/property/${property.slug}`}
              onClick={handleDetailsClick}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700"
            >
              {t.common.viewDetails}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
