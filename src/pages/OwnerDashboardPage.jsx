import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Plus,
  CalendarCheck,
  Wallet,
  Sparkles,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Trash2,
  Edit3,
  Upload,
  Eye,
  BadgeCheck,
  CreditCard,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FACILITIES, PROPERTY_TYPES, AVAILABILITY_STATUSES, WATER_STATUSES } from '../data/facilities';
import { COLOMBO_CITIES, SRI_LANKA_DISTRICTS } from '../data/locations';
import { formatCurrency, formatDate } from '../services/geo';
import { uploadPropertyMedia } from '../services/store';
import { initiatePayHereCheckout } from '../services/payhere';
import { BRAND } from '../config/brand';
import {
  GenderBadge,
  AvailabilityBadge,
  WaterStatusBadge,
  BookingStatusBadge,
  VerifiedBadge,
} from '../components/common/Badges';
import Modal from '../components/common/Modal';
import EmptyState from '../components/common/EmptyState';
import CoordinatePickerMap from '../components/property/CoordinatePickerMap';
import { buildPropertyPlaceholder, handleImageError } from '../utils/imageFallback';

const DEFAULT_FORM = {
  name: '',
  gender: 'female',
  propertyType: 'single',
  occupancy: 'single',
  district: 'Colombo',
  city: 'Colombo 07 (Cinnamon Gardens)',
  addressLabel: '',
  lat: 6.9061,
  lng: 79.8608,
  monthlyPrice: 20000,
  dailyPrice: 0,
  depositAmount: 20000,
  availableRooms: 2,
  availableBeds: 2,
  availablePersons: 2,
  totalRooms: 2,
  availability: 'available',
  waterStatus: 'available',
  electricityStatus: 'included',
  instantBooking: false,
  facilities: ['wifi', 'study_desk', 'cctv'],
  description: '',
  rulesText: 'No smoking inside rooms.\nKeep common areas clean.',
  contactPhone: '+94 77 123 4567',
  whatsapp: '94771234567',
  videoUrl: '',
  images: [],
};

export default function OwnerDashboardPage() {
  const {
    state,
    currentUser,
    createProperty,
    updateProperty,
    deleteProperty,
    updateBookingStatus,
    addReviewReply,
    updateSubscription,
    purchasePremiumService,
    recordOwnerPayment,
    openAuthModal,
    switchDemoRole,
    showToast,
  } = useApp();

  const listingFeeLkr = Number(state.settings?.ownerListingFeeLkr ?? 500);
  const [paymentModalProp, setPaymentModalProp] = useState(null);
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [payingOnline, setPayingOnline] = useState(false);

  const [tab, setTab] = useState('properties');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [uploading, setUploading] = useState(false);
  const [replyTexts, setReplyTexts] = useState({});

  const isOwnerOrAdmin = currentUser && (currentUser.role === 'owner' || currentUser.role === 'admin');

  const ownerProps = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return state.properties;
    return state.properties.filter((p) => p.ownerId === currentUser.id);
  }, [state.properties, currentUser]);

  const ownerPropIds = useMemo(() => ownerProps.map((p) => p.id), [ownerProps]);

  const ownerBookings = useMemo(
    () =>
      state.bookings
        .filter((b) => ownerPropIds.includes(b.propertyId))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [state.bookings, ownerPropIds]
  );

  const ownerReviews = useMemo(
    () => state.reviews.filter((r) => ownerPropIds.includes(r.propertyId)),
    [state.reviews, ownerPropIds]
  );

  const totalViews = ownerProps.reduce((s, p) => s + (p.views || 0), 0);
  const confirmedRevenue = ownerBookings
    .filter((b) => ['confirmed', 'completed'].includes(b.status))
    .reduce((s, b) => s + (b.monthlyRate || 0), 0);
  const pendingCount = ownerBookings.filter((b) => b.status === 'pending').length;

  const activePlan =
    state.subscriptionPlans.find((pl) => pl.id === (currentUser?.subscriptionPlan || 'free')) ||
    state.subscriptionPlans[0];

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={Building2}
          title="Sign in to open the Owner Portal"
          description="List boarding places, update availability and prices, and manage booking requests."
          action={<button onClick={() => openAuthModal('login')} className="btn-primary">Sign In</button>}
        />
      </div>
    );
  }

  if (!isOwnerOrAdmin) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={Building2}
          title="Switch to Owner account to manage listings"
          description="You are currently viewing as a Customer. Switch to the demo Owner account to explore the full owner dashboard."
          action={
            <button onClick={() => switchDemoRole('owner')} className="btn-primary">
              Switch to Demo Owner (Nimal)
            </button>
          }
        />
      </div>
    );
  }

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...DEFAULT_FORM,
      contactPhone: currentUser.phone || '+94 77 123 4567',
      whatsapp: (currentUser.phone || '94771234567').replace(/[^0-9]/g, ''),
    });
    setModalOpen(true);
  };

  const openEditModal = (prop) => {
    setEditingId(prop.id);
    setForm({
      name: prop.name,
      gender: prop.gender,
      propertyType: prop.propertyType,
      occupancy: prop.occupancy || 'single',
      district: prop.district,
      city: prop.city,
      addressLabel: prop.addressLabel || '',
      lat: prop.lat,
      lng: prop.lng,
      monthlyPrice: prop.monthlyPrice,
      dailyPrice: prop.dailyPrice || 0,
      depositAmount: prop.depositAmount || prop.monthlyPrice,
      availableRooms: prop.availableRooms,
      availableBeds: prop.availableBeds,
      availablePersons: prop.availablePersons ?? prop.availableBeds ?? 1,
      totalRooms: prop.totalRooms || prop.availableRooms,
      availability: prop.availability || 'available',
      waterStatus: prop.waterStatus || 'available',
      electricityStatus: prop.electricityStatus || 'included',
      instantBooking: Boolean(prop.instantBooking),
      facilities: prop.facilities || [],
      description: prop.description || '',
      rulesText: (prop.rules || []).join('\n'),
      contactPhone: prop.contactPhone || '',
      whatsapp: prop.whatsapp || '',
      videoUrl: prop.videoUrl || '',
      images: prop.images || [],
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    try {
      const urls = [];
      for (const file of files.slice(0, 4)) {
        const url = await uploadPropertyMedia(currentUser.id, editingId || 'new', file);
        urls.push(url);
      }
      setForm((prev) => ({ ...prev, images: [...prev.images, ...urls] }));
      showToast(`${urls.length} photo(s) added`);
    } catch {
      showToast('Failed to process image', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleCityChange = (cityName) => {
    const cityObj = COLOMBO_CITIES.find((c) => c.name === cityName);
    setForm((prev) => ({
      ...prev,
      city: cityName,
      ...(cityObj ? { lat: cityObj.lat, lng: cityObj.lng } : {}),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      name: form.name.trim(),
      gender: form.gender,
      propertyType: form.propertyType,
      occupancy: form.occupancy,
      district: form.district,
      city: form.city,
      addressLabel: form.addressLabel || form.city,
      lat: Number(form.lat),
      lng: Number(form.lng),
      monthlyPrice: Number(form.monthlyPrice),
      dailyPrice: Number(form.dailyPrice || 0),
      depositAmount: Number(form.depositAmount || 0),
      availableRooms: Number(form.availableRooms),
      availableBeds: Number(form.availablePersons || form.availableBeds),
      availablePersons: Number(form.availablePersons || form.availableBeds),
      totalRooms: Number(form.totalRooms || form.availableRooms),
      availability:
        form.availability === 'occupied' || Number(form.availablePersons) <= 0
          ? 'occupied'
          : form.availability,
      waterStatus: form.waterStatus || 'available',
      electricityStatus: form.electricityStatus || 'included',
      instantBooking: Boolean(form.instantBooking),
      facilities: form.facilities,
      description: form.description.trim(),
      rules: form.rulesText.split('\n').map((s) => s.trim()).filter(Boolean),
      contactPhone: form.contactPhone,
      whatsapp: form.whatsapp,
      videoUrl: form.videoUrl,
      images: form.images.length
        ? form.images
        : [buildPropertyPlaceholder(form.name || 'Findplace Property')],
      rooms: [
        {
          id: `r-${Date.now()}`,
          label: `${form.propertyType === 'annex' ? 'Full Annex' : 'Standard Room'} (${form.occupancy})`,
          beds: Math.max(1, Number(form.availableBeds)),
          availableBeds: Number(form.availableBeds),
          price: Number(form.monthlyPrice),
          occupancy: form.occupancy,
        },
      ],
    };

    if (editingId) {
      updateProperty(editingId, payload);
    } else {
      const created = createProperty({ ...payload, paymentStatus: 'pending_payment' });
      setPaymentModalProp(created || { id: `pending-${Date.now()}`, name: payload.name });
      showToast('Your advertisement has been received. Complete the payment and verification process to publish your listing.');
    }
    setModalOpen(false);
  };

  const handleOwnerPayHere = async (prop) => {
    if (!prop?.id) return;
    setPayingOnline(true);
    try {
      const orderId = `FP-LIST-${prop.id}-${Date.now()}`;
      const result = await initiatePayHereCheckout({
        orderId,
        amountLkr: listingFeeLkr,
        itemTitle: `Listing Fee: ${prop.name}`,
        customer: currentUser,
        purpose: 'owner_listing',
        propertyId: prop.id,
      });
      if (result.verified) {
        await recordOwnerPayment({
          propertyId: prop.id,
          amountLkr: listingFeeLkr,
          method: 'payhere',
          orderId: result.orderId || orderId,
          status: 'success',
        });
        showToast('Online payment verified! Listing sent for admin publication approval.');
        setPaymentModalProp(null);
      } else if (result.requiresBackendWebhook) {
        showToast('PayHere checkout opened. Status updates after backend verification.', 'info');
      }
    } catch (err) {
      showToast(err.message || 'PayHere payment failed', 'error');
    } finally {
      setPayingOnline(false);
    }
  };

  const handleReceiptUpload = async (e, prop) => {
    const file = e.target.files?.[0];
    if (!file || !prop?.id) return;
    setReceiptUploading(true);
    try {
      const url = await uploadPropertyMedia(currentUser.id, `receipt-${prop.id}`, file);
      await recordOwnerPayment({
        propertyId: prop.id,
        amountLkr: listingFeeLkr,
        method: 'bank_deposit',
        receiptUrl: url,
        status: 'pending_verification',
      });
      showToast('Receipt uploaded! Status set to Pending Verification.');
      setPaymentModalProp(null);
    } catch {
      showToast('Failed to upload receipt', 'error');
    } finally {
      setReceiptUploading(false);
    }
  };

  const tabs = [
    { id: 'properties', label: `My Properties (${ownerProps.length})`, icon: Building2 },
    { id: 'bookings', label: `Bookings (${pendingCount} pending)`, icon: CalendarCheck },
    { id: 'reviews', label: `Reviews (${ownerReviews.length})`, icon: MessageSquare },
    { id: 'earnings', label: 'Earnings', icon: Wallet },
    { id: 'subscription', label: 'Subscription', icon: CreditCard },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-24 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900">Owner Dashboard</h1>
            {currentUser.ownerVerified && <VerifiedBadge label="Verified Owner" />}
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold uppercase text-slate-700">
              {activePlan.name} Plan
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">Manage properties, live availability, booking requests, and earnings.</p>
        </div>
        <button onClick={openAddModal} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Boarding Property
        </button>
      </div>

      {/* Owner Listing Fee & WhatsApp Support Banner */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/80 px-4 py-3 text-xs">
        <div className="text-slate-700">
          <span className="font-bold text-slate-900">Listing Fee: {formatCurrency(listingFeeLkr)}</span> per advertisement.
          Pay online via PayHere or upload a bank deposit receipt for admin verification.
        </div>
        <a
          href={`https://wa.me/${BRAND.supportWhatsapp}?text=${encodeURIComponent('Hi FindPlace, I need assistance with payment for my boarding advertisement.')}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
        >
          WhatsApp Payment Support
        </a>
      </div>

      {/* KPI Row */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Active Listings', value: ownerProps.length, sub: `Limit: ${activePlan.maxListings}`, icon: Building2 },
          { label: 'Pending Requests', value: pendingCount, sub: 'Awaiting your decision', icon: CalendarCheck },
          { label: 'Total Views', value: totalViews.toLocaleString(), sub: 'Across your properties', icon: Eye },
          { label: 'Confirmed Revenue', value: formatCurrency(confirmedRevenue), sub: 'Gross booking value', icon: Wallet },
        ].map((kpi) => (
          <div key={kpi.label} className="card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{kpi.label}</span>
              <kpi.icon className="h-4 w-4 text-brand-600" />
            </div>
            <p className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">{kpi.value}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="no-scrollbar mt-7 flex gap-2 overflow-x-auto border-b border-slate-200 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === t.id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {tab === 'properties' && (
          <div className="space-y-4">
            {ownerProps.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No listings yet"
                description="Add your first boarding house, room, or annex to start receiving inquiries."
                action={<button onClick={openAddModal} className="btn-primary">Add first property</button>}
              />
            ) : (
              ownerProps.map((prop) => (
                <div key={prop.id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <img
                    src={prop.images?.[0] || buildPropertyPlaceholder(prop.name)}
                    alt={prop.name}
                    onError={(e) => handleImageError(e, prop.name)}
                    className="h-28 w-full rounded-2xl object-cover sm:h-24 sm:w-36 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/property/${prop.slug}`} className="text-base font-bold text-slate-900 hover:text-brand-600">
                        {prop.name}
                      </Link>
                      <GenderBadge gender={prop.gender} />
                      <AvailabilityBadge status={prop.availability} />
                      <WaterStatusBadge status={prop.waterStatus || 'available'} />
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          prop.approvalStatus === 'approved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : prop.approvalStatus === 'pending'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {prop.approvalStatus}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {prop.city} · <span className="font-bold text-slate-800">{formatCurrency(prop.monthlyPrice)}/mo</span> · {prop.availableRooms} rooms / {prop.availableBeds} beds open
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={() =>
                        updateProperty(prop.id, {
                          availability: prop.availability === 'available' ? 'occupied' : 'available',
                        })
                      }
                      className="btn-secondary py-1.5 px-3 text-xs"
                    >
                      Mark {prop.availability === 'available' ? 'Full' : 'Available'}
                    </button>
                    <button
                      onClick={() => {
                        updateProperty(prop.id, { featured: !prop.featured });
                        showToast(prop.featured ? 'Removed from featured ads' : 'Promoted as Featured Ad!');
                      }}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                        prop.featured ? 'bg-slate-900 text-white' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {prop.featured ? 'Featured' : 'Promote'}
                    </button>
                    <button onClick={() => openEditModal(prop)} className="btn-secondary py-1.5 px-2.5 text-xs" title="Edit">
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => deleteProperty(prop.id)} className="btn-ghost py-1.5 px-2.5 text-xs text-rose-600 hover:bg-rose-50" title="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'bookings' && (
          <div className="space-y-3">
            {ownerBookings.length === 0 ? (
              <EmptyState icon={CalendarCheck} title="No booking requests yet" description="Requests submitted by customers will appear here." />
            ) : (
              ownerBookings.map((bk) => (
                <div key={bk.id} className="card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-400">{bk.reference}</span>
                      <BookingStatusBadge status={bk.status} />
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900">{bk.propertyName}</h3>
                    <p className="text-xs text-slate-600">
                      {bk.customerName} ({bk.customerPhone}) · {bk.roomLabel}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Move-in: {formatDate(bk.moveInDate)} · Rate: <span className="font-bold text-brand-700">{formatCurrency(bk.monthlyRate)}</span>
                    </p>
                    {bk.notes && <p className="mt-1.5 rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600">“{bk.notes}”</p>}
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {bk.status === 'pending' && (
                      <>
                        <button
                          onClick={() => updateBookingStatus(bk.id, 'awaiting_payment')}
                          className="btn-primary py-1.5 px-3 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                        </button>
                        <button
                          onClick={() => updateBookingStatus(bk.id, 'rejected')}
                          className="btn-secondary py-1.5 px-3 text-xs text-rose-600"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </>
                    )}
                    {bk.status === 'confirmed' && (
                      <button
                        onClick={() => updateBookingStatus(bk.id, 'completed')}
                        className="btn-secondary py-1.5 px-3 text-xs text-emerald-700"
                      >
                        Mark Stay Completed
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'reviews' && (
          <div className="space-y-4">
            {ownerReviews.length === 0 ? (
              <EmptyState icon={MessageSquare} title="No reviews yet" description="Guest reviews and ratings for your properties will appear here." />
            ) : (
              ownerReviews.map((rev) => {
                const prop = state.properties.find((p) => p.id === rev.propertyId);
                return (
                  <div key={rev.id} className="card p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-brand-600">{prop?.name}</p>
                        <p className="text-sm font-bold text-slate-900">{rev.userName} — {rev.rating}★</p>
                      </div>
                      <span className="text-xs text-slate-400">{formatDate(rev.createdAt)}</span>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">{rev.comment}</p>
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={replyTexts[rev.id] || ''}
                        onChange={(e) => setReplyTexts((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                        placeholder="Respond publicly as owner..."
                        className="input-field py-2 text-xs"
                      />
                      <button
                        onClick={() => {
                          if (!replyTexts[rev.id]?.trim()) return;
                          addReviewReply(rev.id, replyTexts[rev.id], true);
                          setReplyTexts((prev) => ({ ...prev, [rev.id]: '' }));
                        }}
                        className="btn-primary py-2 text-xs shrink-0"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'earnings' && (
          <div className="card p-6">
            <h3 className="text-base font-bold text-slate-900">Earnings &amp; Commission Summary</h3>
            <p className="text-xs text-slate-500">Current platform commission rate: {state.settings.commissionPercent}% per successful booking.</p>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-slate-400">
                  <tr>
                    <th className="py-2 pr-4">Ref</th>
                    <th className="py-2 pr-4">Property</th>
                    <th className="py-2 pr-4">Gross Rate</th>
                    <th className="py-2 pr-4">Commission</th>
                    <th className="py-2 pr-4">Net Payout</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {ownerBookings.map((bk) => (
                    <tr key={bk.id}>
                      <td className="py-3 pr-4 font-semibold text-slate-700">{bk.reference}</td>
                      <td className="py-3 pr-4 text-slate-700">{bk.propertyName}</td>
                      <td className="py-3 pr-4 font-semibold">{formatCurrency(bk.monthlyRate)}</td>
                      <td className="py-3 pr-4 text-slate-500">-{formatCurrency(bk.commissionAmount)}</td>
                      <td className="py-3 pr-4 font-bold text-emerald-700">{formatCurrency(bk.monthlyRate - bk.commissionAmount)}</td>
                      <td className="py-3"><BookingStatusBadge status={bk.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'subscription' && (
          <div className="space-y-8">
            <div className="grid gap-5 md:grid-cols-3">
              {state.subscriptionPlans.map((plan) => {
                const current = activePlan.id === plan.id;
                return (
                  <div
                    key={plan.id}
                    className={`card flex flex-col p-6 ${plan.popular ? 'ring-2 ring-brand-600' : ''}`}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-extrabold text-slate-900">{plan.name}</h3>
                      {plan.popular && (
                        <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          Popular
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{plan.description}</p>
                    <p className="mt-4 text-3xl font-extrabold text-slate-900">
                      {plan.monthlyPrice === 0 ? 'Free' : formatCurrency(plan.monthlyPrice)}
                      {plan.monthlyPrice > 0 && <span className="text-xs font-medium text-slate-400"> / mo</span>}
                    </p>
                    <ul className="mt-5 space-y-2 text-xs text-slate-600">
                      <li className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-brand-600" /> Up to {plan.maxListings} listing(s)</li>
                      <li className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-brand-600" /> {plan.maxImages} photos per listing</li>
                      <li className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-brand-600" /> {plan.analytics} analytics</li>
                      <li className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-brand-600" /> {plan.featuredListings} featured slot(s)</li>
                      <li className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-brand-600" /> {plan.prioritySupport ? 'Priority support' : 'Standard support'}</li>
                    </ul>
                    <button
                      disabled={current}
                      onClick={() => updateSubscription(currentUser.id, plan.id)}
                      className={`mt-6 w-full ${current ? 'btn-secondary' : 'btn-primary'}`}
                    >
                      {current ? 'Current Plan' : `Switch to ${plan.name}`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Premium Services & Listing Fees */}
            <div className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Premium Services &amp; Listing Fees</h3>
                  <p className="text-xs text-slate-500">
                    Optional add-ons to promote and verify your properties faster.
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  Registration fee: {state.settings.registrationFeeLkr > 0 ? formatCurrency(state.settings.registrationFeeLkr) : 'Free'}
                </span>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {(state.premiumServices || []).map((srv) => {
                  const ordered = (state.purchasedServices || []).some(
                    (o) => o.ownerId === currentUser.id && o.serviceId === srv.id
                  );
                  return (
                    <div key={srv.id} className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{srv.name}</p>
                        <p className="mt-1 text-xs text-slate-500">{srv.description}</p>
                        <p className="mt-3 text-lg font-extrabold text-brand-700">
                          {formatCurrency(srv.priceLkr)}{' '}
                          <span className="text-[11px] font-medium text-slate-400">/ {srv.period}</span>
                        </p>
                      </div>
                      <button
                        disabled={ordered}
                        onClick={() => purchasePremiumService(srv.id)}
                        className={`mt-4 w-full py-2 text-xs ${ordered ? 'btn-secondary' : 'btn-primary'}`}
                      >
                        {ordered ? 'Active on Account' : 'Activate Service'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Property Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Boarding Property' : 'Add New Boarding Property'}
        subtitle="Changes to monthly pricing are automatically recorded in price history."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-600">Property Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Sunset Ladies Residence"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Boarding Type (Gender) *</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="input-field"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="both">Both (Mixed)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Property Type *</label>
              <select
                value={form.propertyType}
                onChange={(e) => setForm({ ...form, propertyType: e.target.value })}
                className="input-field"
              >
                {PROPERTY_TYPES.map((pt) => (
                  <option key={pt.value} value={pt.value}>{pt.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">District</label>
              <select
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="input-field"
              >
                {SRI_LANKA_DISTRICTS.map((d) => (
                  <option key={d.name} value={d.name}>{d.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">City / Area</label>
              <select
                value={form.city}
                onChange={(e) => handleCityChange(e.target.value)}
                className="input-field"
              >
                {COLOMBO_CITIES.map((c) => (
                  <option key={c.name} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <CoordinatePickerMap
                lat={form.lat}
                lng={form.lng}
                onChange={({ lat, lng }) => setForm((prev) => ({ ...prev, lat, lng }))}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Monthly Price (LKR) *</label>
              <input
                type="number"
                required
                min="1000"
                value={form.monthlyPrice}
                onChange={(e) => setForm({ ...form, monthlyPrice: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Daily Price (LKR, optional)</label>
              <input
                type="number"
                min="0"
                value={form.dailyPrice}
                onChange={(e) => setForm({ ...form, dailyPrice: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Availability *</label>
              <select
                value={form.availability}
                onChange={(e) => setForm({ ...form, availability: e.target.value })}
                className="input-field"
              >
                {AVAILABILITY_STATUSES.map((a) => (
                  <option key={a.value} value={a.value}>{a.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Water Current Status *</label>
              <select
                value={form.waterStatus}
                onChange={(e) => setForm({ ...form, waterStatus: e.target.value })}
                className="input-field"
              >
                {WATER_STATUSES.map((w) => (
                  <option key={w.value} value={w.value}>{w.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Electricity Status *</label>
              <select
                value={form.electricityStatus || 'included'}
                onChange={(e) => setForm({ ...form, electricityStatus: e.target.value })}
                className="input-field"
              >
                <option value="included">Included in Rent</option>
                <option value="separate_meter">Separate Meter (Pay per use)</option>
                <option value="backup_generator">Backup / Solar Available</option>
                <option value="limited">Limited / Scheduled</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Number of Available Persons *</label>
              <input
                type="number"
                required
                min="0"
                value={form.availablePersons}
                onChange={(e) =>
                  setForm({
                    ...form,
                    availablePersons: e.target.value,
                    availableBeds: e.target.value,
                  })
                }
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Available Rooms</label>
              <input
                type="number"
                min="0"
                value={form.availableRooms}
                onChange={(e) => setForm({ ...form, availableRooms: e.target.value })}
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-600">Formatted Street Address</label>
              <input
                value={form.addressLabel}
                onChange={(e) => setForm({ ...form, addressLabel: e.target.value })}
                placeholder="e.g., 42 Reid Avenue, Colombo 07"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Contact Phone</label>
              <input
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">WhatsApp Number</label>
              <input
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-600">Video Tour URL (YouTube / Drive, optional)</label>
              <input
                type="url"
                value={form.videoUrl}
                onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                placeholder="https://youtube.com/watch?v=..."
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-600">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Highlight walking distance to campus/bus routes, room atmosphere, utilities..."
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-600">Facilities</label>
              <div className="flex flex-wrap gap-1.5">
                {FACILITIES.map((f) => {
                  const active = form.facilities.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          facilities: active ? prev.facilities.filter((id) => id !== f.id) : [...prev.facilities, f.id],
                        }))
                      }
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-600">Photos (Firebase Storage / Preview)</label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-xs font-semibold text-slate-600 hover:border-brand-400 hover:bg-brand-50/40">
                <Upload className="h-4 w-4 text-brand-600" />
                {uploading ? 'Uploading...' : 'Click to upload property photos'}
                <input type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" />
              </label>
              {form.images.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {form.images.map((url, idx) => (
                    <div key={idx} className="relative h-16 w-20 overflow-hidden rounded-xl border border-slate-200">
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, images: p.images.filter((_, i) => i !== idx) }))}
                        className="absolute right-0.5 top-0.5 rounded-full bg-slate-900/75 px-1.5 text-[10px] text-white"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.instantBooking}
                  onChange={(e) => setForm({ ...form, instantBooking: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600"
                />
                Enable Instant Booking (customers can immediately hold a bed before payment)
              </label>
            </div>
          </div>

          <button type="submit" className="btn-primary w-full py-3">
            {editingId ? 'Save Changes' : 'Submit Boarding Property'}
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(paymentModalProp)}
        onClose={() => setPaymentModalProp(null)}
        title="Complete Listing Payment"
        subtitle={paymentModalProp?.name || 'Boarding Advertisement'}
        size="sm"
      >
        <div className="space-y-4">
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
            Your advertisement has been received. Complete the payment and verification process to publish your listing.
          </p>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">Owner Listing Fee</span>
              <span className="text-xl font-black text-slate-900">{formatCurrency(listingFeeLkr)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={payingOnline}
            onClick={() => handleOwnerPayHere(paymentModalProp)}
            className="btn-primary w-full py-3"
          >
            <CreditCard className="h-4 w-4" />
            {payingOnline ? 'Opening PayHere...' : `Pay ${formatCurrency(listingFeeLkr)} with PayHere`}
          </button>

          <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center">
            <p className="text-xs font-bold text-slate-800">Option 2: Bank Deposit</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Upload your payment receipt for admin verification.
            </p>
            <label className="btn-secondary mt-3 cursor-pointer text-xs">
              <Upload className="h-4 w-4" />
              {receiptUploading ? 'Uploading receipt...' : 'Upload Payment Receipt'}
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => handleReceiptUpload(e, paymentModalProp)}
              />
            </label>
          </div>

          <a
            href={`https://wa.me/${BRAND.supportWhatsapp}?text=${encodeURIComponent(`Hi FindPlace, I need payment help for my listing: ${paymentModalProp?.name || ''}`)}`}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            WhatsApp Payment Assistance
          </a>

          <button
            type="button"
            onClick={() => setPaymentModalProp(null)}
            className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-700"
          >
            Save as Draft / Pay Later
          </button>
        </div>
      </Modal>
    </div>
  );
}
