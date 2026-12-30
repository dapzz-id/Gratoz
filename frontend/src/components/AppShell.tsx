import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChevronDown,
  Grid2x2,
  Heart,
  Home,
  LayoutGrid,
  LogOut,
  Megaphone,
  Monitor,
  QrCode,
  Search,
  ShieldCheck,
  Smartphone,
  Ticket,
  User as UserIcon,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';
import { CityDropdown } from './CustomSelect';
import { CommandPaletteModal, openCommandPalette } from './CommandPaletteModal';
import { GratozLogo } from './GratozLogo';
import { LegalConsentModal } from './LegalConsentModal';
import { useUserGuide } from './UserGuideModal';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { openGuide } = useUserGuide();
  const {
    user,
    unreadNotifications,
    mobilePreviewMode,
    setMobilePreviewMode,
    isMobileView,
    refreshUser,
    logout,
  } = useAuth();
  const [savingConsent, setSavingConsent] = useState(false);

  const handleMandatoryConsent = async () => {
    setSavingConsent(true);
    try {
      await apiRequest('/auth/consent', {
        method: 'POST',
        body: JSON.stringify({ privacy_consent: true }),
      });
      await refreshUser();
    } finally {
      setSavingConsent(false);
    }
  };
  const location = useLocation();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const isPortalRoute =
    location.pathname.startsWith('/business') ||
    location.pathname.startsWith('/admin');

  const isPartnerAuthorized =
    Boolean(user) &&
    (user?.role === 'partner_owner' ||
      user?.role === 'partner_staff' ||
      user?.role === 'admin');
  const isAdminAuthorized = user?.role === 'admin';
  const isStaffLoginRoute = location.pathname === '/business/staff-login';
  const isDarkPortalGate =
    isMobileView &&
    ((location.pathname.startsWith('/business') && !isStaffLoginRoute && !isPartnerAuthorized) ||
      (location.pathname.startsWith('/admin') && !isAdminAuthorized));
  const isFullBleedMobileAuth =
    isMobileView &&
    (location.pathname === '/login' ||
      location.pathname === '/register' ||
      isStaffLoginRoute ||
      isDarkPortalGate);
  const hideMobileGlobalHeader =
    isFullBleedMobileAuth ||
    (isMobileView &&
      (location.pathname === '/categories' ||
        location.pathname === '/category/food' ||
        location.pathname === '/category/fun' ||
        location.pathname === '/favorites' ||
        location.pathname === '/notifications' ||
        location.pathname === '/account' ||
        location.pathname === '/help' ||
        location.pathname.startsWith('/mitra/') ||
        location.pathname.startsWith('/marketing') ||
        (location.pathname.startsWith('/management') &&
          Boolean(user) &&
          (user?.role === 'management' || user?.role === 'admin')) ||
        location.pathname.startsWith('/business') ||
        (location.pathname.startsWith('/admin') && isAdminAuthorized) ||
        location.pathname.startsWith('/vouchers/') ||
        (location.pathname === '/' && Boolean(user))));

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/category/food?q=${encodeURIComponent(q)}` : '/categories');
  };

  const isActivePath = (path: string) => {
    if (path === '/') return location.pathname === '/';
    if (path === '/categories') return location.pathname.startsWith('/categor');
    return location.pathname.startsWith(path);
  };

  // Portal routes (/business, /admin) render clean portal header on Desktop Web
  if (isPortalRoute && !isMobileView && !mobilePreviewMode) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F5F7F6]">
        <header className="sticky top-0 z-40 bg-white border-b border-slate-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Link to="/" className="shrink-0">
                <GratozLogo
                  compact
                  subtitle={
                    location.pathname.startsWith('/admin')
                      ? 'Admin Operasional'
                      : 'GRATOZ Business'
                  }
                />
              </Link>
              <nav className="hidden md:flex items-center gap-1 ml-2">
                <Link
                  to="/"
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Katalog Publik
                </Link>
                <Link
                  to="/business"
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    location.pathname.startsWith('/business')
                      ? 'bg-[#E8F5EE] text-[#0B7A4B]'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  GRATOZ Business
                </Link>
                <Link
                  to="/admin"
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    location.pathname.startsWith('/admin')
                      ? 'bg-[#044B2F] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Admin GRATOZ
                </Link>
              </nav>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobilePreviewMode(true)}
                title="Pratinjau Tampilan Mobile"
                className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#0B7A4B]" />
                <span>Mobile</span>
              </button>
              <Link
                to="/account"
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 text-xs font-bold text-slate-800"
              >
                <span className="w-6 h-6 rounded-full bg-[#0B7A4B] text-white flex items-center justify-center text-[11px] overflow-hidden shrink-0">
                  {user?.avatar_url ? (
                    <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    user?.name?.charAt(0).toUpperCase() || 'G'
                  )}
                </span>
                <span className="hidden sm:inline max-w-[130px] truncate">
                  {user ? user.name : 'Masuk'}
                </span>
              </Link>
            </div>
          </div>
        </header>
        <main className="flex-1 flex flex-col">
          <div key={location.pathname} className="gratoz-page-enter flex-1 flex flex-col w-full">
            {children}
          </div>
        </main>
        <CommandPaletteModal />
      </div>
    );
  }

  // Mobile App Shell (for <1024px screens OR desktop Mobile Preview Mode)
  if (isMobileView) {
    const mobileContent = (
      <div
        id="gratoz-mobile-frame"
        className={`relative flex flex-col overflow-x-clip ${
          isDarkPortalGate ? 'bg-slate-950' : isFullBleedMobileAuth ? 'bg-white' : 'bg-[#F5F7F6]'
        } ${
          mobilePreviewMode
            ? 'h-[min(740px,calc(100vh-120px))] min-h-[540px] overflow-hidden'
            : 'min-h-screen'
        }`}
      >
        {!hideMobileGlobalHeader && (
          <header
            className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 px-3.5 h-15 flex items-center justify-between gap-2 shrink-0"
            style={{
              paddingTop: mobilePreviewMode ? undefined : 'env(safe-area-inset-top, 0px)',
              height: mobilePreviewMode ? undefined : 'calc(3.75rem + env(safe-area-inset-top, 0px))',
            }}
          >
            <Link to="/" className="leading-none shrink-0 flex items-center">
              <GratozLogo mini subtitle="Gratis untuk Semua" />
            </Link>

            <div className="flex items-center justify-end gap-1.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => openCommandPalette()}
                aria-label="Cari penawaran, mitra, atau perintah"
                className="w-9 h-9 rounded-full bg-white hover:bg-emerald-50 border border-slate-200/80 shadow-2xs text-slate-700 hover:text-[#0B7A4B] flex items-center justify-center transition shrink-0 cursor-pointer"
              >
                <Search className="w-[17px] h-[17px] stroke-[2.1]" />
              </button>

              <CityDropdown compact />

              <Link
                to="/notifications"
                aria-label="Notifikasi"
                className="relative w-9 h-9 rounded-full bg-white hover:bg-slate-50 border border-slate-200/80 shadow-2xs text-slate-800 flex items-center justify-center transition shrink-0"
              >
                <Bell className="w-[18px] h-[18px] stroke-[2]" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </Link>
            </div>
          </header>
        )}

        <main
          className={`flex-1 flex flex-col overflow-x-clip ${
            mobilePreviewMode ? 'min-h-0 overflow-y-auto no-scrollbar' : ''
          } ${isFullBleedMobileAuth ? '' : 'pb-24'}`}
          style={{
            paddingTop:
              !mobilePreviewMode && hideMobileGlobalHeader
                ? 'env(safe-area-inset-top, 0px)'
                : undefined,
            paddingBottom:
              !mobilePreviewMode && !isFullBleedMobileAuth
                ? 'calc(6rem + env(safe-area-inset-bottom, 0px))'
                : undefined,
          }}
        >
          <div
            key={location.pathname}
            className="gratoz-page-enter flex-1 flex flex-col w-full"
          >
            {children}
          </div>
        </main>

        {!isFullBleedMobileAuth && (() => {
          const navItems = [
            { to: '/', label: 'Beranda', icon: Home },
            { to: '/categories', label: 'Kategori', icon: Grid2x2 },
            { to: '/vouchers', label: 'Voucher', icon: Ticket },
            { to: '/favorites', label: 'Favorit', icon: Heart },
            { to: '/account', label: 'Akun', icon: UserIcon },
          ];
          const matchedIdx = navItems.findIndex((item) => isActivePath(item.to));
          const activeIndex = matchedIdx >= 0 ? matchedIdx : 0;
          const ActiveIcon = navItems[activeIndex].icon;

          return (
            <nav
              aria-label="Navigasi Utama Mobile"
              className={`${
                mobilePreviewMode ? 'absolute' : 'fixed'
              } inset-x-0 bottom-0 z-40 px-3 pb-3 pt-6 bg-gradient-to-t from-[#F5F7F6]/90 via-[#F5F7F6]/40 to-transparent pointer-events-none`}
              style={{
                paddingBottom: mobilePreviewMode
                  ? undefined
                  : 'calc(0.75rem + env(safe-area-inset-bottom, 0px))',
              }}
            >
              <div
                className="relative max-w-md mx-auto w-full h-[62px] pointer-events-auto select-none"
                style={{ filter: 'drop-shadow(0 10px 24px rgba(15, 23, 42, 0.14))' }}
              >
                {/* Layer 1: Symmetrical SVG Notch Inside Rounded Pill */}
                <div className="absolute inset-0 rounded-[22px] overflow-hidden pointer-events-none">
                  <div className="relative h-full mx-3.5">
                    <div
                      className="absolute inset-y-0 left-0 w-1/5"
                      style={{ transform: `translateX(${activeIndex * 100}%)` }}
                    >
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 flex items-stretch h-[62px]">
                        <div className="w-[520px] shrink-0 bg-white border-y border-slate-200/80" />
                        <svg
                          width="84"
                          height="62"
                          viewBox="0 0 84 62"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="w-[84px] h-[62px] -mx-[1px] shrink-0"
                          aria-hidden="true"
                        >
                          <path
                            d="M 0 0 C 11 0, 12 31, 42 31 C 72 31, 73 0, 84 0 L 84 62 L 0 62 Z"
                            fill="#FFFFFF"
                          />
                          <path
                            d="M 0 0.5 C 11 0.5, 12 31.5, 42 31.5 C 72 31.5, 73 0.5, 84 0.5"
                            stroke="#E2E8F0"
                            strokeOpacity="0.85"
                            strokeWidth="1"
                          />
                          <path
                            d="M 0 61.5 L 84 61.5"
                            stroke="#E2E8F0"
                            strokeOpacity="0.85"
                            strokeWidth="1"
                          />
                        </svg>
                        <div className="w-[520px] shrink-0 bg-white border-y border-slate-200/80" />
                      </div>

                      {/* Cap recedes downward so the notch opens as the orb rises */}
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[84px] h-[32px] overflow-hidden">
                        <div
                          key={navItems[activeIndex].to}
                          className="w-full h-full bg-white gratoz-notch-reveal"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Layer 2: Floating Orb Rising From Bottom Into Active Slot */}
                <div className="absolute inset-y-0 left-3.5 right-3.5 pointer-events-none z-10">
                  <div
                    className="absolute inset-y-0 left-0 w-1/5"
                    style={{ transform: `translateX(${activeIndex * 100}%)` }}
                  >
                    <div className="absolute left-1/2 -translate-x-1/2 -top-[24px]">
                      <div
                        key={navItems[activeIndex].to}
                        className="gratoz-nav-orb-rise w-[46px] h-[46px] rounded-full bg-gradient-to-br from-[#10B981] via-[#0B7A4B] to-[#065F3B] text-white flex items-center justify-center shadow-[0_10px_22px_-3px_rgba(11,122,75,0.55)] ring-4 ring-white"
                      >
                        <ActiveIcon className="w-5 h-5 gratoz-nav-pop stroke-[2.25]" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Layer 3: 5 Evenly Spaced, Vertically Centered Tab Links */}
                <div className="relative z-20 px-3.5 grid grid-cols-5 h-full items-stretch">
                  {navItems.map((item, idx) => {
                    const Icon = item.icon;
                    const active = idx === activeIndex;

                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        className="gratoz-press h-full flex flex-col items-center justify-center gap-1 group"
                      >
                        <span
                          className={`w-5 h-5 flex items-center justify-center transition-all duration-200 ${
                            active
                              ? 'opacity-0 scale-50 pointer-events-none'
                              : 'opacity-100 scale-100 text-slate-400 group-hover:text-slate-700'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <span
                          key={active ? `${item.to}-active` : item.to}
                          className={`text-[10px] leading-[11px] transition-colors duration-200 ${
                            active
                              ? 'font-extrabold text-[#0B7A4B] gratoz-nav-label-rise'
                              : 'font-semibold text-slate-400 group-hover:text-slate-700'
                          }`}
                        >
                          {item.label}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </nav>
          );
        })()}
        <CommandPaletteModal />
      </div>
    );

    if (mobilePreviewMode) {
      return (
        <div className="min-h-screen bg-slate-900 py-5 px-4 flex flex-col items-center">
          <div className="mb-3.5 flex items-center gap-3 bg-white/10 backdrop-blur-md px-4 py-2 rounded-full border border-white/15 text-white text-xs">
            <Smartphone className="w-4 h-4 text-emerald-400" />
            <span className="font-semibold">Mode Pratinjau Mobile GRATOZ</span>
            <button
              type="button"
              onClick={() => setMobilePreviewMode(false)}
              className="ml-1 px-3 py-1 rounded-full bg-white text-slate-900 font-bold hover:bg-emerald-50 cursor-pointer flex items-center gap-1.5"
            >
              <Monitor className="w-3.5 h-3.5" />
              Buka Versi Web Desktop
            </button>
          </div>
          <div
            className={`w-[412px] max-w-full rounded-[42px] border-[10px] border-slate-800 shadow-2xl overflow-hidden ring-1 ring-white/20 ${
              isDarkPortalGate ? 'bg-slate-950' : 'bg-white'
            }`}
          >
            <div className="bg-slate-950 text-white text-[11px] font-semibold px-6 py-1.5 flex items-center justify-between">
              <span>9:41</span>
              <span className="w-20 h-3.5 rounded-full bg-slate-800 inline-block" />
              <span>5G • 100%</span>
            </div>
            {mobileContent}
          </div>
        </div>
      );
    }

    return mobileContent;
  }

  // Clean, Reference-Aligned Desktop Web Header
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7F6]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/75 shadow-[0_2px_10px_-6px_rgba(15,23,42,0.08)]">
        <div className="max-w-7xl mx-auto px-6 h-[72px] flex items-center justify-between gap-4">
          {/* Left: Official GRATOZ Logo */}
          <Link to="/" className="shrink-0">
            <GratozLogo compact subtitle="Gratis untuk Semua" />
          </Link>

          {/* Center: Clean 4-item Primary Navigation matching Desktop Reference */}
          <nav aria-label="Navigasi Utama Desktop" className="flex items-center gap-1.5 shrink-0">
            <Link
              to="/"
              className={`px-4 py-2 rounded-full text-[13.5px] font-bold inline-flex items-center gap-2 transition ${
                isActivePath('/')
                  ? 'bg-gradient-to-b from-[#0E8352] to-[#065F3B] text-white shadow-sm'
                  : 'text-slate-700 hover:text-[#044B2F] hover:bg-emerald-50/70'
              }`}
            >
              <Home className="w-4 h-4 stroke-[2.2]" />
              <span>Beranda</span>
            </Link>

            <div className="relative" ref={searchRef}>
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                className={`px-4 py-2 rounded-full text-[13.5px] inline-flex items-center gap-2 transition cursor-pointer ${
                  isActivePath('/categories') || isActivePath('/category/')
                    ? 'bg-gradient-to-b from-[#0C7D4C] to-[#044B2F] text-white font-bold shadow-sm'
                    : searchOpen
                    ? 'bg-emerald-50 text-[#0B7A4B] font-bold'
                    : 'font-semibold text-slate-700 hover:text-[#044B2F] hover:bg-emerald-50/70'
                }`}
              >
                <Search className="w-4 h-4 stroke-[2.2]" />
                <span>Jelajahi</span>
              </button>

              {searchOpen && (
                <div className="gratoz-dropdown-left absolute left-0 mt-2.5 w-80 bg-white rounded-2xl border border-slate-200/90 shadow-[0_18px_42px_-12px_rgba(15,23,42,0.22)] p-3 z-50 space-y-2.5">
                  <form
                    onSubmit={(e) => {
                      handleSearchSubmit(e);
                      setSearchOpen(false);
                    }}
                    className="relative"
                  >
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      autoFocus
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Cari makanan, hiburan, atau mitra..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-100/90 border border-transparent focus:border-[#0B7A4B] focus:bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none transition"
                    />
                  </form>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    <Link
                      to="/category/food"
                      onClick={() => setSearchOpen(false)}
                      className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#0B7A4B] font-bold flex items-center gap-2"
                    >
                      <FoodGlyph className="w-3.5 h-3.5 shrink-0" />
                      FOOD Gratis
                    </Link>
                    <Link
                      to="/category/fun"
                      onClick={() => setSearchOpen(false)}
                      className="px-3 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 font-bold flex items-center gap-2"
                    >
                      <FunTicketsGlyph className="w-3.5 h-3.5 shrink-0" cutoutColor="#F5F3FF" />
                      FUN Gratis
                    </Link>
                  </div>
                  <Link
                    to="/categories"
                    onClick={() => setSearchOpen(false)}
                    className="block text-center py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-[11.5px] font-bold text-slate-700"
                  >
                    Lihat Semua Kategori →
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      openCommandPalette(searchTerm);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#0B7A4B] text-[11.5px] font-extrabold flex items-center justify-between transition cursor-pointer"
                  >
                    <span>Pencarian Cerdas &amp; Aksi Cepat</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-white border border-emerald-200 text-[10px]">
                      Ctrl+K
                    </kbd>
                  </button>
                </div>
              )}
            </div>

            <Link
              to="/vouchers"
              className={`px-4 py-2 rounded-full text-[13.5px] font-semibold inline-flex items-center gap-2 transition ${
                isActivePath('/vouchers')
                  ? 'bg-gradient-to-b from-[#0E8352] to-[#065F3B] text-white font-bold shadow-sm'
                  : 'text-slate-700 hover:text-[#044B2F] hover:bg-emerald-50/70'
              }`}
            >
              <QrCode className="w-4 h-4 stroke-[2.1]" />
              <span>Voucher</span>
            </Link>

            <Link
              to="/favorites"
              className={`px-4 py-2 rounded-full text-[13.5px] font-semibold inline-flex items-center gap-2 transition ${
                isActivePath('/favorites')
                  ? 'bg-gradient-to-b from-[#0E8352] to-[#065F3B] text-white font-bold shadow-sm'
                  : 'text-slate-700 hover:text-[#044B2F] hover:bg-emerald-50/70'
              }`}
            >
              <Heart className="w-4 h-4 stroke-[2.1]" />
              <span>Favorit</span>
            </Link>
          </nav>

          {/* Right: Quick Search Trigger (Ctrl+K), Location Pill, Notification Bell, Account Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openCommandPalette()}
              title="Pencarian Cerdas & Command Palette (Ctrl+K / Cmd+K)"
              className="hidden xl:inline-flex items-center gap-2 px-3 py-2 rounded-full border border-slate-200/90 hover:border-emerald-300 bg-slate-50/90 hover:bg-white text-xs text-slate-500 hover:text-slate-800 transition cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#0B7A4B]" />
              <span className="font-semibold">Cari cepat...</span>
              <kbd className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-extrabold text-slate-600">
                Ctrl+K
              </kbd>
            </button>

            <CityDropdown />

            <Link
              to="/notifications"
              className="relative w-10 h-10 rounded-full text-slate-700 hover:text-[#044B2F] hover:bg-slate-100 flex items-center justify-center transition"
              title="Notifikasi"
              aria-label="Notifikasi"
            >
              <Bell className="w-5 h-5 stroke-[2]" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
              )}
            </Link>

            {/* Clean Account & Ecosystem Dropdown */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full border border-slate-200/90 hover:border-emerald-300 bg-white shadow-2xs text-[13px] font-bold text-slate-800 transition cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#10935B] to-[#065F3B] text-white flex items-center justify-center text-xs overflow-hidden shrink-0">
                  {user?.avatar_url ? (
                    <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon className="w-4 h-4" />
                  )}
                </span>
                <span className="max-w-[96px] truncate">
                  {user ? user.name.split(' ')[0] : 'Akun'}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${menuOpen ? 'rotate-180' : ''}`} />
              </button>

              {menuOpen && (
                <div className="gratoz-dropdown absolute right-0 mt-2 w-60 bg-white/95 backdrop-blur-xl rounded-2xl border border-slate-200/90 shadow-[0_18px_42px_-12px_rgba(15,23,42,0.22)] py-2 z-50 text-xs">
                  {user ? (
                    <div className="px-4 py-2 border-b border-slate-100 mb-1">
                      <p className="font-extrabold text-slate-900 truncate">{user.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">{user.email || user.phone}</p>
                    </div>
                  ) : (
                    <Link
                      to="/login"
                      onClick={() => setMenuOpen(false)}
                      className="mx-2 mb-1.5 py-2 px-3 rounded-xl bg-[#0B7A4B] text-white font-bold text-center block hover:bg-[#065F3B]"
                    >
                      Masuk / Daftar Member
                    </Link>
                  )}

                  <Link
                    to="/account"
                    onClick={() => setMenuOpen(false)}
                    className="px-4 py-2 hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 font-semibold"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                    Profil & Pusat Bantuan
                  </Link>
                  {user && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        openGuide(user.role);
                      }}
                      className="w-full px-4 py-2 hover:bg-emerald-50 flex items-center gap-2.5 text-[#0B7A4B] font-bold cursor-pointer text-left"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Panduan Pengguna (PDF)
                    </button>
                  )}
                  <Link
                    to="/favorites"
                    onClick={() => setMenuOpen(false)}
                    className="px-4 py-2 hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 font-semibold"
                  >
                    <Heart className="w-3.5 h-3.5 text-slate-400" />
                    Penawaran Favorit
                  </Link>
                  <Link
                    to="/help?topic=about"
                    onClick={() => setMenuOpen(false)}
                    className="px-4 py-2 hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 font-semibold"
                  >
                    <LayoutGrid className="w-3.5 h-3.5 text-slate-400" />
                    Tentang GRATOZ
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setMobilePreviewMode(true);
                    }}
                    className="w-full px-4 py-2 hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 font-semibold cursor-pointer text-left"
                  >
                    <Smartphone className="w-3.5 h-3.5 text-[#0B7A4B]" />
                    Pratinjau Tampilan Mobile
                  </button>

                  <div className="my-1.5 border-t border-slate-100" />
                  <p className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Portal Mitra & Operasional
                  </p>
                  <Link
                    to="/business"
                    onClick={() => setMenuOpen(false)}
                    className="px-4 py-2 hover:bg-emerald-50 flex items-center gap-2.5 text-[#0B7A4B] font-bold"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    GRATOZ Business
                  </Link>
                  <Link
                    to="/marketing"
                    onClick={() => setMenuOpen(false)}
                    className="px-4 py-2 hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 font-semibold"
                  >
                    <Megaphone className="w-3.5 h-3.5 text-slate-400" />
                    Marketing Ops
                  </Link>
                  <Link
                    to="/management"
                    onClick={() => setMenuOpen(false)}
                    className="px-4 py-2 hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 font-semibold"
                  >
                    <BarChart3 className="w-3.5 h-3.5 text-slate-400" />
                    Management
                  </Link>
                  <Link
                    to="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="px-4 py-2 hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 font-semibold"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                    Admin GRATOZ
                  </Link>

                  {user && (
                    <>
                      <div className="my-1.5 border-t border-slate-100" />
                      <button
                        type="button"
                        onClick={async () => {
                          setMenuOpen(false);
                          await logout();
                          navigate('/');
                        }}
                        className="w-full px-4 py-2 hover:bg-rose-50 flex items-center gap-2.5 text-rose-600 font-bold cursor-pointer text-left"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Keluar
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        <div key={location.pathname} className="gratoz-page-enter flex-1 flex flex-col w-full">
          {children}
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 mt-14">
        <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
          <div className="md:col-span-2 space-y-2.5">
            <GratozLogo subtitle="Manfaat Nyata. Peluang Bersama." />
            <p className="text-xs text-slate-500 max-w-md leading-relaxed">
              Platform manfaat konsumen dan peluang mitra lintas gerai makanan (<strong>GRATOZ FOOD</strong>) dan hiburan (<strong>GRATOZ FUN</strong>). Transparan, ringan tanpa wajib unggah KTP, serta gratis tanpa kewajiban pembelian tersembunyi.
            </p>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Kategori Aktif</h4>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li><Link to="/category/food" className="hover:text-[#0B7A4B]">GRATOZ FOOD (Makanan & Minuman)</Link></li>
              <li><Link to="/category/fun" className="hover:text-violet-700">GRATOZ FUN (Karaoke, Biliar, Wahana)</Link></li>
              <li><Link to="/categories" className="hover:text-slate-900">Kategori Segera Hadir (5)</Link></li>
            </ul>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Ekosistem</h4>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li><Link to="/business" className="hover:text-[#0B7A4B]">GRATOZ Business (Portal Mitra & Kasir)</Link></li>
              <li><Link to="/marketing" className="hover:text-[#0B7A4B]">Marketing & Partnership Operations</Link></li>
              <li><Link to="/management" className="hover:text-[#0B7A4B]">Executive Management Analytics</Link></li>
              <li><Link to="/admin" className="hover:text-[#0B7A4B]">Admin Operasional & Moderasi</Link></li>
              <li><Link to="/vouchers" className="hover:text-[#0B7A4B]">Voucher Saya & QR Dinamis</Link></li>
              <li><Link to="/terms" className="hover:text-[#0B7A4B]">Syarat &amp; Ketentuan (Terms)</Link></li>
              <li><Link to="/privacy" className="hover:text-[#0B7A4B]">Kebijakan Privasi &amp; UU PDP</Link></li>
              <li><Link to="/account" className="hover:text-[#0B7A4B]">Pusat Bantuan &amp; Hak Data</Link></li>
            </ul>
          </div>
        </div>
      </footer>

      <LegalConsentModal
        open={Boolean(user && !user.privacy_consent_at)}
        mandatory
        submitting={savingConsent}
        onAgreed={handleMandatoryConsent}
      />
      <CommandPaletteModal />
    </div>
  );
}
