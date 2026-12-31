import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  CreditCard,
  User,
  Mail,
  Phone,
  ShieldCheck,
  ArrowRight,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import Modal from '../common/Modal';
import { useApp } from '../../context/AppContext';
import { formatCurrency } from '../../services/geo';
import { isFirebaseConfigured } from '../../config/firebase';
import { initiatePayHereCheckout } from '../../services/payhere';

export default function UnlockDetailsModal({ open, onClose, property, onUnlocked }) {
  const {
    state,
    currentUser,
    register,
    hasUnlockedProperty,
    verifyAndRecordUnlockPayment,
    showToast,
  } = useApp();

  const unlockFeeLkr = Number(state.settings?.detailUnlockFeeLkr ?? 20);
  const accessDurationHours = Number(state.settings?.unlockAccessDurationHours ?? 24);
  const accessMaxListings = Number(state.settings?.unlockAccessMaxListings ?? 0);
  const durationLabel =
    accessDurationHours > 0
      ? accessDurationHours % 24 === 0
        ? `${accessDurationHours / 24} day(s)`
        : `${accessDurationHours} hour(s)`
      : 'unlimited time';
  const limitLabel = accessMaxListings > 0 ? `up to ${accessMaxListings} listings` : 'ALL listings';
  const alreadyUnlocked = property ? hasUnlockedProperty(property.id) : false;

  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+94 77 ');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !property) return;
    setError('');
    if (alreadyUnlocked) {
      setStep(3);
    } else if (currentUser) {
      setStep(2);
      setName(currentUser.name || '');
      setEmail(currentUser.email || '');
      setPhone(currentUser.phone || '+94 77 ');
    } else {
      setStep(1);
    }
  }, [open, property, currentUser, alreadyUnlocked]);

  if (!property) return null;

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !email.trim() || !phone.trim()) {
      setError('Please enter your full name, email address, and phone number.');
      return;
    }
    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password: `fp_${Math.random().toString(36).slice(2, 10)}`,
        role: 'customer',
      });
      setStep(2);
    } catch (err) {
      setError(err.message || 'Could not complete registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayHere = async () => {
    setError('');
    setSubmitting(true);
    try {
      const orderId = `FP-UNLOCK-${property.id}-${Date.now()}`;
      const payer = currentUser || { id: 'pending', name, email, phone };

      const result = await initiatePayHereCheckout({
        orderId,
        amountLkr: unlockFeeLkr,
        itemTitle: `Unlock Details: ${property.name}`,
        customer: payer,
        purpose: 'detail_unlock',
        propertyId: property.id,
      });

      if (result.requiresBackendWebhook) {
        showToast(
          'PayHere checkout opened. Access unlocks automatically after backend webhook verification.',
          'info'
        );
        return;
      }

      if (result.verified) {
        await verifyAndRecordUnlockPayment({
          propertyId: property.id,
          orderId: result.orderId || orderId,
          amountLkr: unlockFeeLkr,
          method: 'payhere',
          paymentId: result.paymentId || `PH-DEV-${Date.now()}`,
          status: 'success',
        });
        setStep(3);
        onUnlocked?.(property);
      } else {
        setError(result.error || 'Payment was not verified by the backend.');
      }
    } catch (err) {
      setError(err.message || 'Payment failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Unlock Full Boarding Details"
      subtitle={property.name}
      size="sm"
    >
      {/* 3-Step Indicator */}
      <div className="mb-5 flex items-center justify-between gap-2 rounded-2xl bg-slate-50 p-3">
        {[
          { num: 1, label: 'Registration' },
          { num: 2, label: 'Payment' },
          { num: 3, label: 'Access' },
        ].map((item, idx) => {
          const active = step === item.num;
          const done = step > item.num;
          return (
            <React.Fragment key={item.num}>
              <div className="flex items-center gap-1.5">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    done
                      ? 'bg-emerald-600 text-white'
                      : active
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : item.num}
                </span>
                <span className={`text-[11px] font-bold ${active || done ? 'text-slate-900' : 'text-slate-400'}`}>
                  {item.label}
                </span>
              </div>
              {idx < 2 && <div className={`h-0.5 flex-1 ${step > item.num ? 'bg-emerald-500' : 'bg-slate-200'}`} />}
            </React.Fragment>
          );
        })}
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {step === 1 && (
        <form onSubmit={handleRegister} className="space-y-3.5">
          <p className="text-xs text-slate-600">
            Create a quick account to continue to payment and unlock exact location, owner contact, chat, and booking requests.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kasun Perera"
                className="input-field pl-9"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-field pl-9"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Phone Number</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+94 77 123 4567"
                className="input-field pl-9"
              />
            </div>
          </div>
          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Continue to Payment ({formatCurrency(unlockFeeLkr)})
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50/70 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-brand-800">Detail Unlock Fee</span>
              <span className="text-xl font-black text-brand-700">{formatCurrency(unlockFeeLkr)}</span>
            </div>
            <p className="mt-1.5 text-[11px] text-brand-900/80">
              One-time PayHere payment unlocks <strong>{limitLabel}</strong> for <strong>{durationLabel}</strong> (exact address, owner phone/WhatsApp, direct chat, and bookings).
            </p>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] text-slate-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              {isFirebaseConfigured
                ? 'Access is unlocked only after PayHere backend webhook verification completes.'
                : 'Development sandbox mode: simulates backend PayHere webhook verification.'}
            </span>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handlePayHere}
            className="btn-primary w-full py-3"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
            Pay {formatCurrency(unlockFeeLkr)} with PayHere
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">Access Granted</h3>
            <p className="mt-1 text-xs text-slate-500">
              Full details, owner contact, direct chat, and booking requests are now unlocked for this boarding place.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onUnlocked?.(property);
              onClose?.();
            }}
            className="btn-primary w-full py-3"
          >
            View Full Details <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </Modal>
  );
}
