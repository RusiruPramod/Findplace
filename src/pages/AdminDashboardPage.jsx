import React, { useMemo, useState } from 'react';
import {
  Shield,
  Users,
  Building2,
  CheckCircle2,
  XCircle,
  Flag,
  BarChart3,
  Settings,
  FileText,
  BadgeCheck,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatDateTime } from '../services/geo';
import { isFirebaseConfigured } from '../config/firebase';
import { categorizeListing, detectDuplicateCandidates, ACCOMMODATION_CATEGORIES } from '../services/categorizer';
import { SRI_LANKA_DISTRICTS } from '../data/locations';
import { GenderBadge, BookingStatusBadge } from '../components/common/Badges';
import EmptyState from '../components/common/EmptyState';

export default function AdminDashboardPage() {
  const {
    state,
    currentUser,
    approveProperty,
    rejectProperty,
    deleteProperty,
    verifyOwner,
    resolveReport,
    updatePlatformSettings,
    importApifyDataset,
    syncAllPropertiesToFirestore,
    updateSubscriptionPlan,
    updatePremiumService,
    verifyOwnerPayment,
    switchDemoRole,
    openAuthModal,
  } = useApp();

  const [tab, setTab] = useState('overview');
  const [commission, setCommission] = useState(state.settings.commissionPercent);
  const [detailUnlockFee, setDetailUnlockFee] = useState(state.settings.detailUnlockFeeLkr ?? 20);
  const [unlockDurationHours, setUnlockDurationHours] = useState(state.settings.unlockAccessDurationHours ?? 24);
  const [unlockMaxListings, setUnlockMaxListings] = useState(state.settings.unlockAccessMaxListings ?? 0);
  const [ownerListingFee, setOwnerListingFee] = useState(state.settings.ownerListingFeeLkr ?? 500);
  const [registrationFee, setRegistrationFee] = useState(state.settings.registrationFeeLkr || 0);
  const [featuredPrice, setFeaturedPrice] = useState(state.settings.featuredAdPriceLkr);
  const [guestLimit, setGuestLimit] = useState(state.settings.guestPreviewLimit || 4);
  const [chatNumbersBlocked, setChatNumbersBlocked] = useState(state.settings.chatNumbersBlocked !== false);
  const [requireApproval, setRequireApproval] = useState(state.settings.requireApprovalForNewListings);
  const [apifyUrl, setApifyUrl] = useState('');
  const [importingApify, setImportingApify] = useState(false);
  const [apifyErr, setApifyErr] = useState('');
  const [catFilterProvince, setCatFilterProvince] = useState('all');
  const [catFilterSource, setCatFilterSource] = useState('all');
  const [catFilterStatus, setCatFilterStatus] = useState('all');

  const categorizedListings = useMemo(
    () => state.properties.map((p) => categorizeListing(p)),
    [state.properties]
  );

  const duplicateCandidates = useMemo(
    () => detectDuplicateCandidates(state.properties),
    [state.properties]
  );

  const provinces = useMemo(
    () => Array.from(new Set(SRI_LANKA_DISTRICTS.map((d) => `${d.province} Province`))),
    []
  );

  const pendingProps = useMemo(
    () => state.properties.filter((p) => p.approvalStatus === 'pending'),
    [state.properties]
  );
  const openReports = useMemo(
    () => state.reports.filter((r) => r.status === 'open'),
    [state.reports]
  );
  const owners = useMemo(
    () => state.users.filter((u) => u.role === 'owner'),
    [state.users]
  );

  const totalCommissionRevenue = state.bookings
    .filter((b) => ['confirmed', 'completed'].includes(b.status))
    .reduce((s, b) => s + (b.commissionAmount || 0), 0);

  const mrr = owners.reduce((sum, o) => {
    const plan = state.subscriptionPlans.find((pl) => pl.id === (o.subscriptionPlan || 'free'));
    return sum + (plan?.monthlyPrice || 0);
  }, 0);

  const genderBreakdown = ['female', 'male', 'both'].map((g) => ({
    label: g,
    count: state.properties.filter((p) => p.gender === g).length,
  }));

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={Shield}
          title="Admin authentication required"
          description="Sign in with an administrator account to manage the Findplace platform."
          action={<button onClick={() => openAuthModal('login')} className="btn-primary">Sign In</button>}
        />
      </div>
    );
  }

  if (currentUser.role !== 'admin') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={Shield}
          title="Administrator Access Required"
          description="This section is restricted to authorized administrators."
          action={
            <button onClick={() => openAuthModal('login')} className="btn-primary">
              Sign In
            </button>
          }
        />
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview & Analytics', icon: BarChart3 },
    { id: 'approvals', label: `Properties (${pendingProps.length} pending)`, icon: Building2 },
    { id: 'pipeline', label: `Categorizer & Sources (${duplicateCandidates.length} dup)`, icon: CheckCircle2 },
    { id: 'owners', label: `Owners & Users (${state.users.length})`, icon: Users },
    { id: 'reports', label: `Reports (${openReports.length})`, icon: Flag },
    { id: 'settings', label: 'Revenue & Settings', icon: Settings },
    { id: 'logs', label: 'Audit Logs', icon: FileText },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Admin Console</h1>
          <p className="text-sm text-slate-500">Platform-wide governance, approvals, analytics, and revenue controls.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
          <Shield className="h-3.5 w-3.5 text-brand-400" />
          Admin Access
        </span>
      </div>

      {/* KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Total Users', value: state.users.length, sub: `${owners.length} owners` },
          { label: 'Total Properties', value: state.properties.length, sub: `${pendingProps.length} awaiting approval` },
          { label: 'Commission Earned', value: formatCurrency(totalCommissionRevenue), sub: `${state.settings.commissionPercent}% rate` },
          { label: 'Subscription MRR', value: formatCurrency(mrr), sub: 'Recurring monthly revenue' },
        ].map((k) => (
          <div key={k.label} className="card p-5">
            <p className="text-xs font-semibold text-slate-500">{k.label}</p>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{k.value}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{k.sub}</p>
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
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                tab === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {tab === 'overview' && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="card p-6">
              <h3 className="text-base font-bold text-slate-900">Supply by Boarding Gender</h3>
              <div className="mt-5 space-y-4">
                {genderBreakdown.map((g) => {
                  const pct = state.properties.length ? Math.round((g.count / state.properties.length) * 100) : 0;
                  return (
                    <div key={g.label}>
                      <div className="flex justify-between text-xs font-semibold capitalize">
                        <span>{g.label}</span>
                        <span>{g.count} listings ({pct}%)</span>
                      </div>
                      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card p-6">
              <h3 className="text-base font-bold text-slate-900">Recent Bookings</h3>
              <div className="mt-4 divide-y divide-slate-100">
                {state.bookings.slice(0, 5).map((bk) => (
                  <div key={bk.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{bk.propertyName}</p>
                      <p className="text-slate-500">{bk.customerName} · {bk.reference}</p>
                    </div>
                    <BookingStatusBadge status={bk.status} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'approvals' && (
          <div className="space-y-4">
            <div className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-900">Import from Apify Google Maps Dataset URL</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Paste any Apify dataset JSON URL to import real Sri Lanka boarding places with coordinates directly into Findplace.
                  </p>
                </div>
                {isFirebaseConfigured && (
                  <button
                    type="button"
                    onClick={() => syncAllPropertiesToFirestore()}
                    className="btn-secondary py-1.5 px-3 text-xs"
                  >
                    Sync All to Firestore
                  </button>
                )}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setApifyErr('');
                  setImportingApify(true);
                  try {
                    await importApifyDataset(apifyUrl);
                    setApifyUrl('');
                  } catch (err) {
                    setApifyErr(err.message);
                  } finally {
                    setImportingApify(false);
                  }
                }}
                className="mt-3 flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type="url"
                  value={apifyUrl}
                  onChange={(e) => setApifyUrl(e.target.value)}
                  placeholder="https://api.apify.com/v2/datasets/.../items?format=json&clean=true"
                  className="input-field flex-1 py-2 text-xs"
                />
                <button type="submit" disabled={importingApify} className="btn-primary py-2 px-4 text-xs shrink-0">
                  {importingApify ? 'Importing...' : 'Import Dataset'}
                </button>
              </form>
              {apifyErr && <p className="mt-2 text-xs font-semibold text-rose-600">{apifyErr}</p>}
            </div>

            <div className="space-y-3">
            {state.properties.map((p) => (
              <div key={p.id} className="card flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{p.name}</h3>
                    <GenderBadge gender={p.gender} />
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        p.approvalStatus === 'approved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : p.approvalStatus === 'pending'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {p.approvalStatus}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {p.city} · Owner: {p.ownerName} · {formatCurrency(p.monthlyPrice)}/mo
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {p.approvalStatus !== 'approved' && (
                    <button onClick={() => approveProperty(p.id)} className="btn-primary py-1.5 px-3 text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                  )}
                  {p.approvalStatus !== 'rejected' && (
                    <button onClick={() => rejectProperty(p.id)} className="btn-secondary py-1.5 px-3 text-xs text-rose-600">
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  )}
                  <button onClick={() => deleteProperty(p.id)} className="btn-ghost py-1.5 px-2.5 text-xs text-rose-600">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            </div>
          </div>
        )}

        {tab === 'pipeline' && (
          <div className="space-y-6">
            {/* Summary cards */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="card p-4">
                <p className="text-xs font-semibold text-slate-500">Auto-Collected (Apify/Google)</p>
                <p className="mt-1 text-xl font-extrabold text-slate-900">
                  {categorizedListings.filter((l) => l.dataSource.type !== 'owner').length}
                </p>
              </div>
              <div className="card p-4">
                <p className="text-xs font-semibold text-slate-500">Manual Owner Listings</p>
                <p className="mt-1 text-xl font-extrabold text-slate-900">
                  {categorizedListings.filter((l) => l.dataSource.type === 'owner').length}
                </p>
              </div>
              <div className="card p-4">
                <p className="text-xs font-semibold text-slate-500">Unclassified / Review</p>
                <p className="mt-1 text-xl font-extrabold text-amber-600">
                  {categorizedListings.filter((l) => l.classification.needsAdminReview).length}
                </p>
              </div>
              <div className="card p-4">
                <p className="text-xs font-semibold text-slate-500">Duplicate Candidates</p>
                <p className="mt-1 text-xl font-extrabold text-rose-600">{duplicateCandidates.length}</p>
              </div>
            </div>

            {/* Filters */}
            <div className="card flex flex-wrap items-center gap-3 p-4">
              <select
                value={catFilterProvince}
                onChange={(e) => setCatFilterProvince(e.target.value)}
                className="input-field w-auto py-1.5 text-xs"
              >
                <option value="all">All Provinces (9)</option>
                {provinces.map((pr) => (
                  <option key={pr} value={pr}>{pr}</option>
                ))}
                <option value="Unclassified">Unclassified</option>
              </select>

              <select
                value={catFilterSource}
                onChange={(e) => setCatFilterSource(e.target.value)}
                className="input-field w-auto py-1.5 text-xs"
              >
                <option value="all">All Sources</option>
                <option value="apify_google_maps">Apify / Google Maps</option>
                <option value="owner">Manual Owner</option>
                <option value="gemini_google">Gemini AI</option>
                <option value="osm_places">OpenStreetMap</option>
              </select>

              <select
                value={catFilterStatus}
                onChange={(e) => setCatFilterStatus(e.target.value)}
                className="input-field w-auto py-1.5 text-xs"
              >
                <option value="all">All Classification Status</option>
                <option value="classified">Classified</option>
                <option value="unclassified">Needs Review</option>
              </select>
            </div>

            {/* Categorized table */}
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Listing</th>
                      <th className="px-4 py-3">Province / District</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Gender</th>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {categorizedListings
                      .filter(
                        (l) =>
                          (catFilterProvince === 'all' || l.province === catFilterProvince) &&
                          (catFilterSource === 'all' || l.dataSource.type === catFilterSource) &&
                          (catFilterStatus === 'all' || l.classification.status === catFilterStatus)
                      )
                      .map((l) => {
                        const catLabel =
                          ACCOMMODATION_CATEGORIES.find((c) => c.value === l.category.accommodationType)?.label ||
                          l.category.accommodationType;
                        return (
                          <tr key={l.id}>
                            <td className="px-4 py-3">
                              <p className="font-bold text-slate-900">{l.name}</p>
                              <p className="text-[11px] text-slate-400">{l.location.city}</p>
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {l.province} · <span className="font-semibold">{l.district}</span>
                            </td>
                            <td className="px-4 py-3 text-slate-700">{catLabel}</td>
                            <td className="px-4 py-3 capitalize">{l.category.genderPreference.replace('_', ' ')}</td>
                            <td className="px-4 py-3 text-[11px] font-semibold text-brand-700">{l.dataSource.type}</td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  l.classification.needsAdminReview
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {l.classification.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Duplicate Candidates */}
            {duplicateCandidates.length > 0 && (
              <div className="card p-5">
                <h3 className="text-sm font-bold text-slate-900">Duplicate Candidates for Review</h3>
                <div className="mt-3 space-y-2">
                  {duplicateCandidates.map((dup) => (
                    <div key={dup.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50/60 px-4 py-2.5 text-xs">
                      <div>
                        <span className="font-bold text-slate-900">{dup.aName}</span> ↔{' '}
                        <span className="font-bold text-slate-900">{dup.bName}</span>{' '}
                        <span className="text-slate-500">({dup.city})</span>
                      </div>
                      <span className="font-semibold text-rose-700">{dup.signals.join(' · ')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'owners' && (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Plan / NIC</th>
                    <th className="px-4 py-3">Verification</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{u.name}</p>
                        <p className="text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 capitalize font-semibold">{u.role}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {u.role === 'owner' ? `${(u.subscriptionPlan || 'free').toUpperCase()} · ${u.nic || 'No NIC'}` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {u.role === 'owner' ? (
                          u.ownerVerified ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-brand-700">
                              <BadgeCheck className="h-4 w-4" /> Verified
                            </span>
                          ) : (
                            <span className="font-semibold text-amber-600">Unverified</span>
                          )
                        ) : (
                          <span className="text-slate-400">Active</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {u.role === 'owner' && (
                          <button
                            onClick={() => verifyOwner(u.id, !u.ownerVerified)}
                            className="btn-secondary py-1 px-2.5 text-xs"
                          >
                            {u.ownerVerified ? 'Revoke' : 'Verify Owner'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'reports' && (
          <div className="space-y-3">
            {state.reports.length === 0 ? (
              <EmptyState icon={Flag} title="No reports" description="Flagged listings and reviews will appear here." />
            ) : (
              state.reports.map((r) => (
                <div key={r.id} className="card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">{r.targetType}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${r.status === 'open' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {r.status}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900">{r.targetName}</p>
                    <p className="text-xs text-slate-600">{r.reason}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">Reported by {r.reporterName} · {formatDateTime(r.createdAt)}</p>
                  </div>
                  {r.status === 'open' && (
                    <div className="flex gap-2">
                      <button onClick={() => resolveReport(r.id, 'resolved')} className="btn-primary py-1.5 px-3 text-xs">
                        Resolve
                      </button>
                      <button onClick={() => resolveReport(r.id, 'dismissed')} className="btn-secondary py-1.5 px-3 text-xs">
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'settings' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Revenue &amp; Approval Config</h3>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  User Detail-Unlock Fee (LKR)
                </label>
                <input
                  type="number"
                  min="0"
                  value={detailUnlockFee}
                  onChange={(e) => setDetailUnlockFee(Number(e.target.value))}
                  className="input-field"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Charged via PayHere when seekers unlock full boarding details. Updates automatically across the site.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Access Pass Duration (Hours)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={unlockDurationHours}
                    onChange={(e) => setUnlockDurationHours(Number(e.target.value))}
                    className="input-field"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    0 = Unlimited. e.g. 24 = 1 day, 168 = 7 days.
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Max Listings per Pass
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={unlockMaxListings}
                    onChange={(e) => setUnlockMaxListings(Number(e.target.value))}
                    className="input-field"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    0 = Unlimited (user can view ANY result).
                  </p>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Owner Listing Fee (LKR)
                </label>
                <input
                  type="number"
                  min="0"
                  value={ownerListingFee}
                  onChange={(e) => setOwnerListingFee(Number(e.target.value))}
                  className="input-field"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Charged per owner boarding advertisement (PayHere or bank deposit).
                </p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Booking Commission (%)</label>
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={commission}
                  onChange={(e) => setCommission(Number(e.target.value))}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Property Registration Fee (LKR)</label>
                <input
                  type="number"
                  min="0"
                  value={registrationFee}
                  onChange={(e) => setRegistrationFee(Number(e.target.value))}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Featured Advertisement Fee (LKR)</label>
                <input
                  type="number"
                  min="0"
                  value={featuredPrice}
                  onChange={(e) => setFeaturedPrice(Number(e.target.value))}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Guest Preview Listing Limit</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={guestLimit}
                  onChange={(e) => setGuestLimit(Number(e.target.value))}
                  className="input-field"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={chatNumbersBlocked}
                  onChange={(e) => setChatNumbersBlocked(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600"
                />
                Block digits / phone numbers inside Chat (Text &amp; photos only)
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={requireApproval}
                  onChange={(e) => setRequireApproval(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600"
                />
                Require admin approval before new listings go live
              </label>
              <button
                onClick={() =>
                  updatePlatformSettings({
                    commissionPercent: commission,
                    detailUnlockFeeLkr: detailUnlockFee,
                    unlockAccessDurationHours: unlockDurationHours,
                    unlockAccessMaxListings: unlockMaxListings,
                    ownerListingFeeLkr: ownerListingFee,
                    registrationFeeLkr: ownerListingFee,
                    featuredAdPriceLkr: featuredPrice,
                    guestPreviewLimit: guestLimit,
                    chatNumbersBlocked,
                    requireApprovalForNewListings: requireApproval,
                  })
                }
                className="btn-primary"
              >
                Save Platform Settings
              </button>

              {/* PayHere & Bank Deposit Receipt Verification */}
              <div className="border-t border-slate-100 pt-5">
                <h4 className="mb-2 text-sm font-bold text-slate-900">Payments &amp; Bank Receipts</h4>
                {(state.payments || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No PayHere or bank deposit transactions recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {(state.payments || []).map((pay) => (
                      <div
                        key={pay.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-900">
                            {pay.purpose === 'owner_listing' ? 'Owner Listing Fee' : 'Detail Unlock'} ·{' '}
                            {formatCurrency(pay.amountLkr)}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {pay.userName} · {pay.method?.toUpperCase()} · Status: {pay.status}
                          </p>
                          {pay.receiptUrl && (
                            <a
                              href={pay.receiptUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] font-semibold text-brand-600 hover:underline"
                            >
                              View uploaded receipt
                            </a>
                          )}
                        </div>
                        {pay.status === 'pending_verification' && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => verifyOwnerPayment(pay.id, true)}
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => verifyOwnerPayment(pay.id, false)}
                              className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-6">
              <div className="card p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">Membership Package Pricing (LKR/mo)</h3>
                {state.subscriptionPlans.map((pl) => (
                  <div key={pl.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{pl.name}</p>
                      <p className="text-[11px] text-slate-500">{pl.maxListings} listings · {pl.maxImages} images</p>
                    </div>
                    <input
                      type="number"
                      min="0"
                      value={pl.monthlyPrice}
                      onChange={(e) => updateSubscriptionPlan(pl.id, { monthlyPrice: Number(e.target.value) })}
                      className="input-field w-28 py-1.5 text-right text-xs font-bold"
                    />
                  </div>
                ))}
              </div>

              <div className="card p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">Premium Services Pricing (LKR)</h3>
                {(state.premiumServices || []).map((srv) => (
                  <div key={srv.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{srv.name}</p>
                      <p className="text-[11px] text-slate-500">{srv.period}</p>
                    </div>
                    <input
                      type="number"
                      min="0"
                      value={srv.priceLkr}
                      onChange={(e) => updatePremiumService(srv.id, { priceLkr: Number(e.target.value) })}
                      className="input-field w-28 py-1.5 text-right text-xs font-bold"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'logs' && (
          <div className="card divide-y divide-slate-100">
            {state.auditLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                <div>
                  <span className="font-bold text-slate-900">{log.actor}</span>{' '}
                  <span className="text-slate-600">{log.action}:</span>{' '}
                  <span className="font-semibold text-brand-700">{log.target}</span>
                </div>
                <span className="text-slate-400">{formatDateTime(log.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
