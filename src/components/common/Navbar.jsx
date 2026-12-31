import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Compass,
  Map as MapIcon,
  Heart,
  CalendarCheck,
  MessageSquare,
  Bell,
  Building2,
  Shield,
  User,
  Globe,
  Home,
  ChevronDown,
  LogOut,
  CheckCheck,
  Users,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { isFirebaseConfigured } from '../../config/firebase';
import { useApp } from '../../context/AppContext';
import { formatDateTime } from '../../services/geo';

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    state,
    currentUser,
    t,
    language,
    setLanguage,
    userNotifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    switchDemoRole,
    openAuthModal,
    logout,
    isFollowingPlatform,
    toggleFollowPlatform,
    platformFollowerCount,
  } = useApp();

  const liveUserCount = state.users?.length || 0;
  const liveProviderCount = (state.users || []).filter((u) => u.role === 'owner').length;

  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const notifRef = useRef(null);
  const menuRef = useRef(null);
  const langRef = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
      if (langRef.current && !langRef.current.contains(e.target)) setLangOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const navItems = [
    { to: '/', label: t.nav.home, icon: Home },
    { to: '/explore', label: t.nav.explore, icon: Compass },
    { to: '/map', label: t.nav.map, icon: MapIcon },
    { to: '/community', label: t.nav.feed, icon: Users },
    { to: '/saved', label: t.nav.saved, icon: Heart },
    { to: '/bookings', label: t.nav.bookings, icon: CalendarCheck },
    { to: '/messages', label: t.nav.messages, icon: MessageSquare },
  ];

  const isActive = (path) => (path === '/' ? location.pathname === '/' : location.pathname.startsWith(path));

  const langLabels = { en: 'EN', si: 'සිං', ta: 'தமி' };

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="text-lg font-extrabold tracking-tight text-slate-900">{BRAND.name}</span>
              <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-brand-600 sm:block">
                Sri Lanka
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                  isActive(item.to)
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {/* Live counts & Follow FindPlace */}
            <div className="hidden items-center gap-1.5 rounded-xl bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 xl:flex">
              <span>{liveUserCount} Users</span>
              <span className="text-slate-300">·</span>
              <span>{liveProviderCount} Providers</span>
            </div>
            <button
              type="button"
              onClick={toggleFollowPlatform}
              className={`hidden items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors sm:inline-flex ${
                isFollowingPlatform
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-sky-50 text-sky-700 ring-1 ring-sky-200 hover:bg-sky-100'
              }`}
            >
              <span>{isFollowingPlatform ? 'Following' : 'Follow'}</span>
              <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] tabular-nums">
                {platformFollowerCount}
              </span>
            </button>
            {/* Portal quick links */}
            {currentUser?.role === 'owner' && (
              <Link
                to="/owner"
                className={`hidden items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors sm:inline-flex ${
                  isActive('/owner') ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700 hover:bg-brand-100'
                }`}
              >
                <Building2 className="h-4 w-4" />
                {t.nav.owner}
              </Link>
            )}
            {currentUser?.role === 'admin' && (
              <Link
                to="/admin"
                className={`hidden items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors sm:inline-flex ${
                  isActive('/admin') ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                <Shield className="h-4 w-4" />
                {t.nav.admin}
              </Link>
            )}

            {/* Language Selector */}
            <div className="relative" ref={langRef}>
              <button
                onClick={() => setLangOpen((o) => !o)}
                className="flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                title="Change language"
              >
                <Globe className="h-3.5 w-3.5 text-slate-500" />
                {langLabels[language]}
              </button>
              {langOpen && (
                <div className="absolute right-0 mt-2 w-32 rounded-2xl border border-slate-100 bg-white p-1.5 shadow-card-hover">
                  {[
                    { code: 'en', name: 'English' },
                    { code: 'si', name: 'සිංහල' },
                    { code: 'ta', name: 'தமிழ்' },
                  ].map((l) => (
                    <button
                      key={l.code}
                      onClick={() => {
                        setLanguage(l.code);
                        setLangOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium ${
                        language === l.code ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {l.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notifications */}
            {currentUser && (
              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                  aria-label="Notifications"
                >
                  <Bell className="h-[18px] w-[18px]" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card-hover">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <span className="text-sm font-bold text-slate-900">Notifications</span>
                      {unreadNotificationsCount > 0 && (
                        <button
                          onClick={markAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-50">
                      {userNotifications.length === 0 ? (
                        <p className="px-4 py-8 text-center text-xs text-slate-400">No notifications yet.</p>
                      ) : (
                        userNotifications.slice(0, 8).map((n) => (
                          <button
                            key={n.id}
                            onClick={() => {
                              markNotificationRead(n.id);
                              setNotifOpen(false);
                              if (n.link) navigate(n.link);
                            }}
                            className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                              !n.read ? 'bg-brand-50/40' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900">{n.title}</span>
                              {!n.read && <span className="h-2 w-2 rounded-full bg-brand-600 shrink-0" />}
                            </div>
                            <span className="text-xs text-slate-600">{n.body}</span>
                            <span className="text-[10px] text-slate-400">{formatDateTime(n.createdAt)}</span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* User menu or Sign in */}
            {currentUser ? (
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                    {currentUser.name?.charAt(0) || 'U'}
                  </div>
                  <span className="hidden max-w-[100px] truncate text-xs font-semibold sm:inline">
                    {currentUser.name?.split(' ')[0]}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-100 bg-white p-1.5 shadow-card-hover">
                    <div className="border-b border-slate-100 px-3 py-2.5">
                      <p className="text-sm font-bold text-slate-900">{currentUser.name}</p>
                      <p className="text-xs text-slate-500">{currentUser.email}</p>
                      <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                        {currentUser.role}
                      </span>
                    </div>

                    <div className="py-1">
                      <Link
                        to="/profile"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <User className="h-4 w-4 text-slate-400" />
                        {t.nav.profile}
                      </Link>
                      <Link
                        to="/owner"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Building2 className="h-4 w-4 text-slate-400" />
                        {t.nav.owner}
                      </Link>
                      <Link
                        to="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Shield className="h-4 w-4 text-slate-400" />
                        {t.nav.admin}
                      </Link>
                    </div>

                    {!isFirebaseConfigured && (
                      <div className="border-t border-slate-100 px-2 py-2">
                        <p className="px-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Demo Role Switch
                        </p>
                        <div className="grid grid-cols-3 gap-1">
                          {['customer', 'owner', 'admin'].map((role) => (
                            <button
                              key={role}
                              onClick={() => {
                                switchDemoRole(role);
                                setMenuOpen(false);
                                if (role === 'owner') navigate('/owner');
                                if (role === 'admin') navigate('/admin');
                              }}
                              className={`rounded-lg py-1.5 text-[11px] font-semibold capitalize ${
                                currentUser.role === role
                                  ? 'bg-brand-600 text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {role}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        logout();
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button onClick={() => openAuthModal('login')} className="btn-primary py-2 text-xs sm:text-sm">
                {t.nav.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-5 px-1 py-1.5">
          {[
            { to: '/', label: t.nav.home, icon: Home },
            { to: '/explore', label: t.nav.explore, icon: Compass },
            { to: '/community', label: t.nav.feed, icon: Users },
            { to: '/saved', label: t.nav.saved, icon: Heart },
            { to: '/bookings', label: t.nav.bookings.split(' ')[0], icon: CalendarCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold ${
                  active ? 'text-brand-600' : 'text-slate-500'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
