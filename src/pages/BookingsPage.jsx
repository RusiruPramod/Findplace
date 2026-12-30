import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Receipt, CreditCard, XCircle, Star, ExternalLink } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatDate } from '../services/geo';
import { BookingStatusBadge } from '../components/common/Badges';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import { buildPropertyPlaceholder, handleImageError } from '../utils/imageFallback';

const TABS = [
  { id: 'all', label: 'All History' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'pending', label: 'Pending' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'past', label: 'Past Bookings' },
];

export default function BookingsPage() {
  const { state, currentUser, updateBookingStatus, openAuthModal } = useApp();
  const [activeTab, setActiveTab] = useState('all');
  const [receiptBooking, setReceiptBooking] = useState(null);

  const myBookings = useMemo(() => {
    if (!currentUser) return [];
    return state.bookings
      .filter((b) => b.customerId === currentUser.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [state.bookings, currentUser]);

  const todayStr = new Date().toISOString().split('T')[0];

  const filterByTab = (list, tabId) => {
    switch (tabId) {
      case 'upcoming':
        return list.filter(
          (b) => ['pending', 'accepted', 'awaiting_payment', 'confirmed'].includes(b.status) && (b.moveInDate || '') >= todayStr
        );
      case 'pending':
        return list.filter((b) => ['pending', 'accepted', 'awaiting_payment'].includes(b.status));
      case 'confirmed':
        return list.filter((b) => b.status === 'confirmed');
      case 'cancelled':
        return list.filter((b) => ['cancelled', 'rejected', 'expired'].includes(b.status));
      case 'past':
        return list.filter((b) => b.status === 'completed' || ((b.moveInDate || '') < todayStr && b.status !== 'pending'));
      default:
        return list;
    }
  };

  const filteredBookings = filterByTab(myBookings, activeTab);

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={CalendarCheck}
          title="Sign in to view your bookings"
          description="Track upcoming, pending, confirmed, cancelled, and past bookings with receipts in one place."
          action={<button onClick={() => openAuthModal('login')} className="btn-primary">Sign In</button>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-24 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">My Bookings</h1>
        <p className="mt-1 text-sm text-slate-500">
          View upcoming, pending, confirmed, cancelled, and past bookings — plus your complete booking history.
        </p>
      </div>

      {/* Status Filter Tabs */}
      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto border-b border-slate-200 pb-3">
        {TABS.map((tab) => {
          const count = filterByTab(myBookings, tab.id).length;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 space-y-4">
        {filteredBookings.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title={activeTab === 'all' ? 'No bookings yet' : `No ${activeTab} bookings`}
            description={
              activeTab === 'all'
                ? 'Find a boarding place you like and send a booking request to get started.'
                : 'Switch tabs or explore boarding places to create a new reservation.'
            }
            action={
              activeTab === 'all' ? (
                <Link to="/explore" className="btn-primary">Explore boardings</Link>
              ) : (
                <button onClick={() => setActiveTab('all')} className="btn-secondary">Show all history</button>
              )
            }
          />
        ) : (
          filteredBookings.map((bk) => {
            const prop = state.properties.find((p) => p.id === bk.propertyId);
            return (
              <div key={bk.id} className="card overflow-hidden p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row">
                  <img
                    src={bk.propertyImage || buildPropertyPlaceholder(bk.propertyName)}
                    alt={bk.propertyName}
                    onError={(e) => handleImageError(e, bk.propertyName)}
                    className="h-28 w-full shrink-0 rounded-2xl object-cover sm:w-40"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Ref: {bk.reference}</p>
                        <h3 className="text-base font-bold text-slate-900">{bk.propertyName}</h3>
                        <p className="text-xs text-slate-500">{bk.roomLabel} · {bk.propertyCity}</p>
                      </div>
                      <BookingStatusBadge status={bk.status} />
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                      <div>
                        <span className="text-slate-400">Move-in</span>
                        <p className="font-semibold text-slate-800">{formatDate(bk.moveInDate)}</p>
                      </div>
                      <div>
                        <span className="text-slate-400">Stay</span>
                        <p className="font-semibold capitalize text-slate-800">{bk.stayType} ({bk.durationMonths})</p>
                      </div>
                      <div>
                        <span className="text-slate-400">Total Due</span>
                        <p className="font-extrabold text-brand-700">{formatCurrency(bk.totalDue)}</p>
                      </div>
                      <div>
                        <span className="text-slate-400">Owner</span>
                        <p className="font-semibold text-slate-800">{bk.ownerName}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      {['accepted', 'awaiting_payment'].includes(bk.status) && (
                        <button
                          onClick={() => updateBookingStatus(bk.id, 'confirmed', { paymentStatus: 'paid' })}
                          className="btn-primary py-1.5 px-3 text-xs"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Pay &amp; Confirm ({formatCurrency(bk.totalDue)})
                        </button>
                      )}
                      {['pending', 'accepted', 'awaiting_payment', 'confirmed'].includes(bk.status) && (
                        <button
                          onClick={() => updateBookingStatus(bk.id, 'cancelled')}
                          className="btn-secondary py-1.5 px-3 text-xs text-rose-600 hover:bg-rose-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      )}
                      <button
                        onClick={() => setReceiptBooking(bk)}
                        className="btn-secondary py-1.5 px-3 text-xs"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        Receipt
                      </button>
                      {prop && (
                        <Link to={`/property/${prop.slug}`} className="btn-ghost py-1.5 px-3 text-xs">
                          {bk.status === 'completed' ? (
                            <>
                              <Star className="h-3.5 w-3.5 text-amber-500" /> Leave Review
                            </>
                          ) : (
                            <>
                              <ExternalLink className="h-3.5 w-3.5" /> View Listing
                            </>
                          )}
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Payment Receipt Modal */}
      <Modal
        open={Boolean(receiptBooking)}
        onClose={() => setReceiptBooking(null)}
        title="Booking Payment Receipt"
        subtitle={receiptBooking?.reference}
        size="sm"
      >
        {receiptBooking && (
          <div className="space-y-4 text-sm">
            <div className="space-y-2 rounded-2xl bg-slate-50 p-4 text-xs">
              <div className="flex justify-between"><span className="text-slate-500">Property</span><span className="font-bold text-slate-900">{receiptBooking.propertyName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Room</span><span className="font-semibold text-slate-800">{receiptBooking.roomLabel}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Customer</span><span className="font-semibold text-slate-800">{receiptBooking.customerName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Move-in Date</span><span className="font-semibold text-slate-800">{formatDate(receiptBooking.moveInDate)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Payment Status</span><span className="font-bold uppercase text-emerald-700">{receiptBooking.paymentStatus}</span></div>
            </div>
            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs">
              <div className="flex justify-between text-slate-600"><span>Room rate</span><span>{formatCurrency(receiptBooking.monthlyRate)}</span></div>
              <div className="flex justify-between text-slate-600"><span>Findplace service commission</span><span>{formatCurrency(receiptBooking.commissionAmount)}</span></div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-slate-900">
                <span>Total</span>
                <span className="text-brand-700">{formatCurrency(receiptBooking.totalDue)}</span>
              </div>
            </div>
            <button onClick={() => window.print()} className="btn-secondary w-full text-xs">
              Print / Save PDF
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
