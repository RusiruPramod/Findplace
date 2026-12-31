import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Heart,
  Share2,
  Flag,
  Phone,
  MessageCircle,
  MessageSquare,
  BadgeCheck,
  Star,
  ThumbsUp,
  Bell,
  Clock,
  GraduationCap,
  CheckCircle2,
  Video,
  History,
  Send,
  ArrowLeft,
  BedDouble,
  ShieldCheck,
  Zap,
  Lock,
  UserPlus,
  UserCheck,
  Navigation,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FACILITIES, RATING_CATEGORIES } from '../data/facilities';
import { UNIVERSITIES, WORKPLACES } from '../data/locations';
import { formatCurrency, formatDateTime, formatDistance, haversineDistanceKm } from '../services/geo';
import {
  GenderBadge,
  AvailabilityBadge,
  WaterStatusBadge,
  VerifiedBadge,
  FeaturedBadge,
  RatingPill,
} from '../components/common/Badges';
import MapExplorer from '../components/property/MapExplorer';
import LocationPromptModal from '../components/property/LocationPromptModal';
import PropertyCard from '../components/property/PropertyCard';
import Modal from '../components/common/Modal';
import EmptyState from '../components/common/EmptyState';
import UnlockDetailsModal from '../components/payment/UnlockDetailsModal';
import { buildPropertyPlaceholder, handleImageError } from '../utils/imageFallback';

export default function PropertyDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const {
    state,
    aiProperties,
    currentUser,
    guestUnlockedPropertyId,
    unlockGuestContact,
    userFavourites,
    userFollowing,
    userFollowed,
    toggleFavourite,
    toggleFollowUser,
    getFollowerCount,
    toggleFollowProperty,
    createBooking,
    addReview,
    toggleReviewLike,
    addReviewReply,
    flagReview,
    startConversation,
    submitReport,
    showToast,
    openAuthModal,
    hasUnlockedProperty,
    recordListingView,
  } = useApp();

  const property = useMemo(
    () =>
      state.properties.find((p) => p.slug === slug || p.id === slug) ||
      aiProperties.find((p) => p.slug === slug || p.id === slug),
    [state.properties, aiProperties, slug]
  );

  const [activeImage, setActiveImage] = useState(0);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [moveInDate, setMoveInDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().split('T')[0];
  });
  const [stayType, setStayType] = useState('monthly');
  const [durationMonths, setDurationMonths] = useState(3);
  const [notes, setNotes] = useState('');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [showPriceHistory, setShowPriceHistory] = useState(false);
  const [directionsOpen, setDirectionsOpen] = useState(false);
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);

  const isListingUnlocked = property ? hasUnlockedProperty(property.id) : false;
  const unlockFeeLkr = Number(state.settings?.detailUnlockFeeLkr ?? 20);

  useEffect(() => {
    if (property?.id) {
      recordListingView(property.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [property?.id]);

  // Review composer
  const [reviewText, setReviewText] = useState('');
  const [reviewScores, setReviewScores] = useState({
    cleanliness: 5,
    safety: 5,
    ownerBehaviour: 5,
    facilities: 5,
    valueForMoney: 5,
    location: 5,
  });
  const [replyTarget, setReplyTarget] = useState(null);
  const [replyText, setReplyText] = useState('');

  if (!property) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Property not found"
          description="This listing may have been removed or the link is outdated."
          action={<Link to="/explore" className="btn-primary">Back to Explore</Link>}
        />
      </div>
    );
  }

  const images = property.images?.length ? property.images : [buildPropertyPlaceholder(property.name)];
  const rooms = property.rooms?.length
    ? property.rooms
    : [{ id: 'default', label: 'Standard Room', beds: 1, availableBeds: property.availableBeds || 1, price: property.monthlyPrice }];
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) || rooms.find((r) => r.availableBeds > 0) || rooms[0];

  const isSaved = userFavourites.includes(property.id);
  const isFollowed = userFollowed.includes(property.id);
  const owner = state.users.find((u) => u.id === property.ownerId);

  const propertyReviews = state.reviews
    .filter((r) => r.propertyId === property.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const nearbyUniversities = UNIVERSITIES.map((u) => ({
    ...u,
    distanceKm: haversineDistanceKm(property.lat, property.lng, u.lat, u.lng),
  }))
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999))
    .slice(0, 4);

  const nearbyWorkplaces = WORKPLACES.map((w) => ({
    ...w,
    distanceKm: haversineDistanceKm(property.lat, property.lng, w.lat, w.lng),
  }))
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999))
    .slice(0, 2);

  const similarProperties = state.properties
    .filter((p) => p.id !== property.id && p.approvalStatus === 'approved' && (p.gender === property.gender || p.district === property.district))
    .slice(0, 3);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Property link copied to clipboard!');
    } catch {
      showToast('Share link ready in browser address bar', 'info');
    }
  };

  const handleChat = () => {
    const conv = startConversation(property);
    if (conv) navigate(`/messages?conv=${conv.id}`);
  };

  const handleBookSubmit = (e) => {
    e.preventDefault();
    const booking = createBooking({
      property,
      room: selectedRoom,
      moveInDate,
      stayType,
      durationMonths,
      notes,
    });
    if (booking) {
      setBookingModalOpen(false);
      setNotes('');
      navigate('/bookings');
    }
  };

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (!currentUser) {
      openAuthModal('login');
      return;
    }
    if (!reviewText.trim()) return;
    const avg =
      Object.values(reviewScores).reduce((sum, n) => sum + Number(n), 0) / Object.keys(reviewScores).length;
    addReview({
      propertyId: property.id,
      rating: Math.round(avg * 10) / 10,
      categories: reviewScores,
      comment: reviewText,
    });
    setReviewText('');
  };

  const handleReplySubmit = (reviewId) => {
    if (!replyText.trim()) return;
    addReviewReply(reviewId, replyText, currentUser?.id === property.ownerId);
    setReplyTarget(null);
    setReplyText('');
  };

  const rateDisplay = stayType === 'daily'
    ? property.dailyPrice || Math.round(property.monthlyPrice / 20)
    : selectedRoom?.price || property.monthlyPrice;
  const serviceFee = Math.round((rateDisplay * (state.settings.commissionPercent || 5)) / 100);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="mb-4 flex items-center justify-between">
        <Link to="/explore" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-600">
          <ArrowLeft className="h-4 w-4" />
          Back to listings
        </Link>
        <div className="flex items-center gap-2">
          <button onClick={() => toggleFavourite(property.id)} className="btn-secondary py-1.5 px-3 text-xs">
            <Heart className={`h-4 w-4 ${isSaved ? 'fill-rose-500 text-rose-500' : ''}`} />
            {isSaved ? 'Saved' : 'Save'}
          </button>
          <button onClick={handleShare} className="btn-secondary py-1.5 px-3 text-xs">
            <Share2 className="h-4 w-4" />
            Share
          </button>
          <button onClick={() => setReportModalOpen(true)} className="btn-ghost py-1.5 px-2.5 text-xs text-slate-500">
            <Flag className="h-4 w-4" />
            <span className="hidden sm:inline">Report</span>
          </button>
        </div>
      </div>

      {/* Header */}
      <div className="mb-5">
        <div className="flex flex-wrap items-center gap-2">
          {property.featured && <FeaturedBadge />}
          <GenderBadge gender={property.gender} size="md" />
          <AvailabilityBadge status={property.availability} />
          <WaterStatusBadge status={property.waterStatus || 'available'} />
          {property.platformVerified && <VerifiedBadge label="Platform Verified" />}
          {property.instantBooking && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200/80">
              <Zap className="h-3 w-3" />
              Instant Book
            </span>
          )}
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          {property.name}
        </h1>
        {!isListingUnlocked && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Private details are locked
                </p>
                <p className="text-xs text-slate-600">
                  Register and pay {formatCurrency(unlockFeeLkr)} via PayHere to unlock exact address, owner phone, direct chat, and booking requests.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setUnlockModalOpen(true)}
              className="btn-primary shrink-0 text-xs"
            >
              Unlock Details ({formatCurrency(unlockFeeLkr)})
            </button>
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-4 w-4 text-brand-600" />
            {property.addressLabel || property.city}, {property.district}
          </span>
          <RatingPill rating={property.rating} count={property.reviewCount} />
          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            Updated {formatDateTime(property.updatedAt)}
          </span>
        </div>
      </div>

      {/* Main layout */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-8 lg:col-span-8">
          {/* Gallery */}
          <div className="space-y-3">
            <div className="relative aspect-[16/10] overflow-hidden rounded-3xl bg-slate-100">
              <img
                src={images[activeImage]}
                alt={property.name}
                onError={(e) => handleImageError(e, property.name)}
                className="h-full w-full object-cover"
              />
              {property.videoUrl && (
                <a
                  href={property.videoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-slate-900/85 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm hover:bg-slate-900"
                >
                  <Video className="h-4 w-4" />
                  Watch Video Tour
                </a>
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImage(i)}
                    className={`relative h-20 w-28 shrink-0 overflow-hidden rounded-2xl border-2 transition-all ${
                      activeImage === i ? 'border-brand-600' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${property.name} photo ${i + 1}`}
                      onError={(e) => handleImageError(e, property.name)}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Description */}
          <div className="card p-6">
            <h2 className="text-lg font-bold text-slate-900">About this boarding place</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{property.description}</p>

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-400">Property Type</p>
                <p className="mt-0.5 text-sm font-bold capitalize text-slate-900">{property.propertyType}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Occupancy</p>
                <p className="mt-0.5 text-sm font-bold capitalize text-slate-900">{property.occupancy}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Rooms Open</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">{property.availableRooms} / {property.totalRooms || property.availableRooms}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Available Persons</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">
                  {property.availablePersons ?? property.availableBeds ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Water Status</p>
                <p className="mt-0.5 text-sm font-bold capitalize text-slate-900">
                  {(property.waterStatus || 'available').replace('_', ' ')}
                </p>
              </div>
            </div>
          </div>

          {/* Rooms & Beds inventory */}
          <div className="card p-6">
            <h2 className="text-lg font-bold text-slate-900">Available Rooms &amp; Beds</h2>
            <p className="mt-1 text-xs text-slate-500">Select a room option to include in your booking request.</p>
            <div className="mt-4 space-y-3">
              {rooms.map((room) => {
                const isSelected = selectedRoom?.id === room.id;
                const full = room.availableBeds <= 0;
                return (
                  <button
                    key={room.id}
                    type="button"
                    disabled={full}
                    onClick={() => setSelectedRoomId(room.id)}
                    className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition-all ${
                      full
                        ? 'cursor-not-allowed border-slate-100 bg-slate-50 opacity-60'
                        : isSelected
                          ? 'border-brand-600 bg-brand-50/50 ring-1 ring-brand-600'
                          : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${isSelected ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                        <BedDouble className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{room.label}</p>
                        <p className="text-xs text-slate-500">
                          {full ? 'Currently occupied' : `${room.availableBeds} of ${room.beds} bed(s) available`}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-slate-900">{formatCurrency(room.price)}</p>
                      <p className="text-[11px] text-slate-400">per month</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Facilities */}
          <div className="card p-6">
            <h2 className="text-lg font-bold text-slate-900">Facilities &amp; Amenities</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(property.facilities || []).map((fid) => {
                const meta = FACILITIES.find((f) => f.id === fid);
                return (
                  <div key={fid} className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                    <span>{meta?.label || fid}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* House Rules */}
          {property.rules?.length > 0 && (
            <div className="card p-6">
              <h2 className="text-lg font-bold text-slate-900">House Rules</h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                {property.rules.map((rule, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Location Map & Nearby Universities */}
          <div className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Location &amp; Nearby Campuses</h2>
                <p className="mt-1 text-xs text-slate-500">Distances are calculated from the property’s coordinates.</p>
              </div>
              <button
                type="button"
                onClick={() => setDirectionsOpen(true)}
                className="btn-primary py-2 px-3.5 text-xs"
              >
                <Navigation className="h-3.5 w-3.5" />
                Get Directions
              </button>
            </div>
            <div className="mt-4">
              <MapExplorer
                properties={[property]}
                center={{ lat: property.lat, lng: property.lng }}
                selectedId={property.id}
                onSelect={() => {}}
                heightClass="h-[320px]"
              />
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {nearbyUniversities.map((u) => (
                <div key={u.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GraduationCap className="h-4 w-4 text-brand-600 shrink-0" />
                    <span className="truncate text-xs font-semibold text-slate-800">{u.name}</span>
                  </div>
                  <span className="ml-2 shrink-0 text-xs font-bold text-brand-700">{formatDistance(u.distanceKm)}</span>
                </div>
              ))}
              {nearbyWorkplaces.map((w) => (
                <div key={w.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MapPin className="h-4 w-4 text-slate-500 shrink-0" />
                    <span className="truncate text-xs font-semibold text-slate-800">{w.name}</span>
                  </div>
                  <span className="ml-2 shrink-0 text-xs font-bold text-slate-600">{formatDistance(w.distanceKm)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Price History Transparency */}
          <div className="card p-6">
            <button
              type="button"
              onClick={() => setShowPriceHistory((v) => !v)}
              className="flex w-full items-center justify-between text-left"
            >
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-brand-600" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">Price History &amp; Last Updated</h2>
                  <p className="text-xs text-slate-500">Tracked internally to prevent misleading price changes.</p>
                </div>
              </div>
              <span className="text-xs font-semibold text-brand-600">{showPriceHistory ? 'Hide' : 'Show'}</span>
            </button>
            {showPriceHistory && (
              <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                {(property.priceHistory || []).map((entry, idx) => (
                  <div key={idx} className="flex items-center justify-between py-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{formatCurrency(entry.price)} / mo</p>
                      <p className="text-slate-500">{entry.note}</p>
                    </div>
                    <span className="text-slate-400">{formatDateTime(entry.updatedAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reviews & Social Discussion */}
          <div className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Reviews &amp; Community Discussion</h2>
                <p className="text-xs text-slate-500">Verified stay reviews are clearly distinguished from public comments.</p>
              </div>
              <RatingPill rating={property.rating} count={propertyReviews.length} />
            </div>

            {/* Post review form */}
            <form onSubmit={handleReviewSubmit} className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <p className="text-xs font-bold text-slate-800">Rate your experience or ask a question</p>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {RATING_CATEGORIES.map((cat) => (
                  <div key={cat.key}>
                    <label className="text-[11px] font-medium text-slate-600">{cat.label}</label>
                    <select
                      value={reviewScores[cat.key]}
                      onChange={(e) => setReviewScores((s) => ({ ...s, [cat.key]: Number(e.target.value) }))}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share honest feedback about cleanliness, safety, or location..."
                  className="input-field flex-1 bg-white"
                />
                <button type="submit" className="btn-primary shrink-0">
                  <Send className="h-4 w-4" />
                  Post
                </button>
              </div>
            </form>

            {/* Review list */}
            <div className="mt-6 space-y-5">
              {propertyReviews.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">No reviews yet. Be the first to share feedback!</p>
              ) : (
                propertyReviews.map((rev) => {
                  const liked = currentUser && rev.likes?.includes(currentUser.id);
                  return (
                    <div key={rev.id} className="border-b border-slate-100 pb-5 last:border-b-0 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                            {rev.userName?.charAt(0) || 'U'}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-slate-900">{rev.userName}</span>
                              {rev.verifiedStay ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  <CheckCircle2 className="h-3 w-3" /> Verified Stay
                                </span>
                              ) : (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                  Unverified comment
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400">{formatDateTime(rev.createdAt)}</p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {rev.rating}
                        </span>
                      </div>

                      <p className="mt-3 text-sm text-slate-700">{rev.comment}</p>

                      {/* Actions */}
                      <div className="mt-3 flex items-center gap-4 text-xs font-semibold text-slate-500">
                        <button
                          type="button"
                          onClick={() => toggleReviewLike(rev.id)}
                          className={`inline-flex items-center gap-1 hover:text-brand-600 ${liked ? 'text-brand-600' : ''}`}
                        >
                          <ThumbsUp className={`h-3.5 w-3.5 ${liked ? 'fill-brand-600' : ''}`} />
                          Helpful ({rev.likes?.length || 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => setReplyTarget(replyTarget === rev.id ? null : rev.id)}
                          className="inline-flex items-center gap-1 hover:text-brand-600"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Reply
                        </button>
                        <button
                          type="button"
                          onClick={() => flagReview(rev.id)}
                          className="inline-flex items-center gap-1 hover:text-rose-600"
                        >
                          <Flag className="h-3.5 w-3.5" />
                          Flag
                        </button>
                      </div>

                      {/* Replies */}
                      {rev.replies?.length > 0 && (
                        <div className="mt-3 space-y-2 border-l-2 border-slate-100 pl-4">
                          {rev.replies.map((rep) => (
                            <div key={rep.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                              <span className={`font-bold ${rep.isOwner ? 'text-brand-700' : 'text-slate-800'}`}>
                                {rep.userName}
                              </span>
                              <p className="mt-0.5 text-slate-600">{rep.text}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {replyTarget === rev.id && (
                        <div className="mt-3 flex gap-2 pl-4">
                          <input
                            type="text"
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Write a reply..."
                            className="input-field py-2 text-xs"
                          />
                          <button type="button" onClick={() => handleReplySubmit(rev.id)} className="btn-primary py-2 text-xs">
                            Send
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Sticky Booking & Contact Panel */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 space-y-5">
            <div className="card p-6">
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-extrabold text-slate-900">
                    {formatCurrency(selectedRoom?.price || property.monthlyPrice)}
                  </span>
                  <span className="text-sm text-slate-500"> / mo</span>
                </div>
                {property.dailyPrice > 0 && (
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                    {formatCurrency(property.dailyPrice)} / day
                  </span>
                )}
              </div>

              {property.depositAmount > 0 && (
                <p className="mt-1 text-xs text-slate-500">
                  Refundable deposit: {formatCurrency(property.depositAmount)}
                </p>
              )}

              <div className="mt-5 space-y-3">
                {property.availability === 'available' ? (
                  <button
                    type="button"
                    onClick={() => (currentUser ? setBookingModalOpen(true) : openAuthModal('login'))}
                    className="btn-primary w-full py-3"
                  >
                    {property.instantBooking ? 'Reserve with Instant Hold' : 'Send Booking Request'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleFollowProperty(property.id)}
                    className={`w-full ${isFollowed ? 'btn-secondary' : 'btn-primary'} py-3`}
                  >
                    <Bell className="h-4 w-4" />
                    {isFollowed ? 'Following Availability Alerts' : 'Notify Me When Available'}
                  </button>
                )}

                <button type="button" onClick={handleChat} className="btn-secondary w-full py-2.5">
                  <MessageSquare className="h-4 w-4 text-brand-600" />
                  {currentUser ? 'Chat Free with Owner' : 'Sign In to Chat with Owner'}
                </button>

                {currentUser || guestUnlockedPropertyId === property.id ? (
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={`tel:${property.contactPhone}`}
                      className="btn-secondary py-2.5 text-xs"
                    >
                      <Phone className="h-4 w-4 text-slate-600" />
                      Call Owner
                    </a>
                    <a
                      href={`https://wa.me/${property.whatsapp || '94712245510'}?text=${encodeURIComponent(`Hi! I found ${property.name} on Findplace.`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp
                    </a>
                  </div>
                ) : !guestUnlockedPropertyId ? (
                  <button
                    type="button"
                    onClick={() => {
                      unlockGuestContact(property.id);
                      showToast('First contact unlocked free! Register free to unlock unlimited contacts.');
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    View 1st Owner Contact Free
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-brand-300 bg-brand-50/70 px-3 py-2.5 text-xs font-semibold text-brand-700 hover:bg-brand-100/70"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Register free to unlock more contacts
                  </button>
                )}
              </div>

              <p className="mt-4 text-center text-[11px] text-slate-400">
                Hold expires automatically after {state.settings.holdExpiryHours || 24}h if unpaid. No double bookings.
              </p>
            </div>

            {/* Owner profile card */}
            <div className="card p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-base font-bold text-white">
                  {property.ownerName?.charAt(0) || 'O'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-bold text-slate-900">{property.ownerName}</p>
                    {property.ownerVerified && <BadgeCheck className="h-4 w-4 text-brand-600 shrink-0" />}
                  </div>
                  <p className="text-xs text-slate-500">
                    {property.ownerVerified ? 'Verified Service Provider' : 'Verification pending'} · {getFollowerCount(property.ownerId)} followers
                  </p>
                </div>
              </div>
              {currentUser?.id !== property.ownerId && (
                <button
                  type="button"
                  onClick={() => toggleFollowUser(property.ownerId)}
                  className={`mt-4 w-full py-2 text-xs ${userFollowing.includes(property.ownerId) ? 'btn-secondary' : 'btn-primary'}`}
                >
                  {userFollowing.includes(property.ownerId) ? (
                    <>
                      <UserCheck className="h-3.5 w-3.5" /> Following Provider
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-3.5 w-3.5" /> Follow Provider
                    </>
                  )}
                </button>
              )}
              {owner?.trustScore && (
                <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-slate-600">Owner Trust Score</span>
                  <span className="font-extrabold text-brand-700">{owner.trustScore} / 100</span>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Similar Boardings */}
      {similarProperties.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xl font-bold text-slate-900">Similar boarding places</h2>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {similarProperties.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        </section>
      )}

      {/* Booking Modal */}
      <Modal
        open={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        title={property.instantBooking ? 'Confirm Reservation Hold' : 'Send Booking Request'}
        subtitle={`${property.name} · ${selectedRoom?.label}`}
      >
        <form onSubmit={handleBookSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Stay Type</label>
              <select
                value={stayType}
                onChange={(e) => setStayType(e.target.value)}
                className="input-field py-2 text-xs"
              >
                <option value="monthly">Monthly stay</option>
                {property.dailyPrice > 0 && <option value="daily">Daily short stay</option>}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Move-in Date</label>
              <input
                type="date"
                required
                value={moveInDate}
                onChange={(e) => setMoveInDate(e.target.value)}
                className="input-field py-2 text-xs"
              />
            </div>
          </div>

          {stayType === 'monthly' && (
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Expected Duration (months)</label>
              <input
                type="number"
                min="1"
                max="24"
                value={durationMonths}
                onChange={(e) => setDurationMonths(e.target.value)}
                className="input-field py-2 text-xs"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">Note to Owner (optional)</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Mention your university/workplace, arrival time, or questions..."
              className="input-field text-xs"
            />
          </div>

          <div className="space-y-1.5 rounded-2xl bg-slate-50 p-4 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>{stayType === 'daily' ? 'Daily rate' : 'First month rent'}</span>
              <span className="font-semibold text-slate-900">{formatCurrency(rateDisplay)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Platform service fee ({state.settings.commissionPercent}%)</span>
              <span className="font-semibold text-slate-900">{formatCurrency(serviceFee)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-slate-900">
              <span>Total due upon approval</span>
              <span className="text-brand-700">{formatCurrency(rateDisplay + serviceFee)}</span>
            </div>
          </div>

          <button type="submit" className="btn-primary w-full py-3">
            {property.instantBooking ? 'Create Reservation Hold' : 'Submit Booking Request'}
          </button>
        </form>
      </Modal>

      {/* Report Modal */}
      <Modal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        title="Report suspicious listing"
        subtitle={property.name}
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reportReason.trim()) return;
            submitReport({
              targetType: 'property',
              targetId: property.id,
              targetName: property.name,
              reason: reportReason,
            });
            setReportReason('');
            setReportModalOpen(false);
          }}
          className="space-y-4"
        >
          <textarea
            required
            rows={4}
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Describe misleading pricing, fake images, safety concern, or contact issue..."
            className="input-field"
          />
          <button type="submit" className="btn-primary w-full">Submit Report</button>
        </form>
      </Modal>

      <LocationPromptModal
        open={directionsOpen}
        onClose={() => setDirectionsOpen(false)}
        mode="directions"
        destination={property}
      />

      <UnlockDetailsModal
        open={unlockModalOpen}
        onClose={() => setUnlockModalOpen(false)}
        property={property}
        onUnlocked={() => setUnlockModalOpen(false)}
      />
    </div>
  );
}
